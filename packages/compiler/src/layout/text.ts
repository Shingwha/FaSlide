import { diagnostic, layoutTextBlock, LIST_BULLET_CHARS, normalizeInsets, opticalHorizontalShift, originLocator, powerPointBaseline, powerPointKerningEnabled, quantizePoints, wrapPowerPointLines, type Diagnostic, type Insets, type NodeOrigin, type PowerPointBreakKind, type Rect, type TextBlockLineOpticalBounds } from "@faslide/contracts";
import { type FontStackDef, type HexColor, type MarkStyleDef, type ParagraphDef, type ResolvedGlyph, type ResolvedLine, type ResolvedParagraph, type ResolvedTextBody, type ResolvedTextSpan, type RunDef, type TextAlign, type TextBodyDef, type Theme, type TypeStyleDef } from "@faslide/ir";

import { getColorRole } from "@faslide/ir";

import type { FontFaceRuntime, FontRegistry, ShapedRun } from "@faslide/fonts";
import { shapeText } from "@faslide/fonts";
import { compileInlineFormula } from "../formula/index";

export interface TextLayoutContext {
  theme: Theme;
  schemeName: string;
  fonts: FontRegistry;
  diagnostics: Diagnostic[];
  pageId?: string;
  nodeId?: string;
  origin?: NodeOrigin;
}

export interface TextLayoutResult {
  body: ResolvedTextBody;
  /** inset + contentHeight: the height the outer box needs to avoid clipping. */
  requiredHeight: number;
  innerWidth: number;
  maxLineWidth: number;
  horizontalOverflow: boolean;
}

interface ResolvedStyle {
  fontStack: string;
  fontFaceId: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  color: HexColor;
  tracking: number;
  role: string;
  typeStyle: TypeStyleDef;
}

type TextTokenKind = "word" | "cjk" | "space" | "punctOpen" | "punctClose";

interface TextToken {
  text: string;
  kind: TextTokenKind;
  style: ResolvedStyle;
  width: number;
  /** Whether PowerPoint would apply kerning to this run (legacy kern table and ≥12pt). */
  kerning: boolean;
  shaped: ShapedRun;
  glyphs: Array<{ glyphId: number; x: number; y: number; advance: number }>;
}

interface FormulaToken {
  kind: "formula";
  latex: string;
  mathml: string;
  style: ResolvedStyle;
  width: number;
  ascent: number;
  descent: number;
  height: number;
}

interface BreakToken {
  kind: "break";
  style: ResolvedStyle;
  width: 0;
}

type Token = TextToken | FormulaToken | BreakToken;

const CJK_RE = /[\u1100-\u11ff\u2e80-\u303f\u3040-\u30ff\u3100-\u312f\u3130-\u318f\u31a0-\u31bf\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
const OPEN_PUNCT = new Set(Array.from("（【《「『〔〖〈“‘"));
const CLOSE_PUNCT = new Set(Array.from("，。、；：？！）】》」』〕〗〉”’…"));

function isCJK(ch: string): boolean {
  return CJK_RE.test(ch);
}

function isSpace(ch: string): boolean {
  return /\s/.test(ch);
}

function failStyle(
  ctx: TextLayoutContext,
  code: string,
  message: string,
  details?: Record<string, unknown>,
  hint?: string,
): void {
  const locator = ctx.origin
    ? originLocator(ctx.origin)
    : ctx.pageId !== undefined || ctx.nodeId !== undefined
      ? { ...(ctx.pageId !== undefined ? { slideId: ctx.pageId } : {}), ...(ctx.nodeId !== undefined ? { nodeId: ctx.nodeId } : {}) }
      : undefined;
  ctx.diagnostics.push(diagnostic("error", code, message, {
    phase: "compile",
    ...(locator ? { locator } : {}),
    ...(details ? { details } : {}),
    ...(hint ? { hint } : {}),
  }));
}

/** Distance from the baseline to the font's visual centre in em units. */
function opticalCenterOf(ctx: TextLayoutContext, fontFaceId: string): number {
  if (ctx.fonts.has(fontFaceId)) {
    const font = ctx.fonts.get(fontFaceId);
    if (typeof font.opticalCenterRatio === "number" && Number.isFinite(font.opticalCenterRatio)) return font.opticalCenterRatio;
    const fallback = (font.ascent + font.descent) / 2 / font.unitsPerEm;
    if (Number.isFinite(fallback)) return fallback;
  }
  return 0.35;
}

/** Visual extent of a line around its baseline, used for optical vertical anchoring. */
function lineOpticalBounds(
  ctx: TextLayoutContext,
  tokens: Token[],
  lineFontSize: number,
  fallbackCenter: number,
): TextBlockLineOpticalBounds {
  let ascent = 0;
  let descent = 0;
  let hasBounds = false;
  for (const token of tokens) {
    if (token.kind === "break") continue;
    if (token.kind === "formula") {
      ascent = Math.max(ascent, token.ascent);
      descent = Math.max(descent, token.descent);
      hasBounds = true;
      continue;
    }
    const center = opticalCenterOf(ctx, token.style.fontFaceId);
    const size = token.style.fontSize;
    ascent = Math.max(ascent, (center + 0.5) * size);
    descent = Math.max(descent, (0.5 - center) * size);
    hasBounds = true;
  }
  if (!hasBounds) {
    ascent = (fallbackCenter + 0.5) * lineFontSize;
    descent = (0.5 - fallbackCenter) * lineFontSize;
  }
  return { ascent, descent };
}

function resolveRoleStyle(
  ctx: TextLayoutContext,
  role: string,
  marks: string[] | undefined,
  paragraphColor?: string,
  runColor?: string,
): ResolvedStyle | null {
  const base = ctx.theme.type[role];
  if (!base) {
    failStyle(ctx, "THEME_UNKNOWN_TYPE", `Unknown text style role: ${role}.`);
    return null;
  }
  let fontStack = base.font;
  let fontSize = base.size;
  let tracking = base.tracking ?? 0;
  let fontWeight = base.fontWeight;
  let colorRole = base.color;
  let italic = base.italic ?? false;
  let underline = base.underline ?? false;
  let strike = base.strike ?? false;
  if (paragraphColor !== undefined) colorRole = paragraphColor;
  for (const mark of marks ?? []) {
    const markDef: MarkStyleDef | undefined = ctx.theme.marks[mark];
    if (!markDef) {
      failStyle(ctx, "THEME_UNKNOWN_MARK", `Unknown inline text mark: ${mark}.`);
      continue;
    }
    if (markDef.font) fontStack = markDef.font;
    if (markDef.size !== undefined) fontSize = markDef.size;
    if (markDef.tracking !== undefined) tracking = markDef.tracking;
    if (markDef.fontWeight !== undefined) fontWeight = markDef.fontWeight;
    if (markDef.color) colorRole = markDef.color;
    if (markDef.italic !== undefined) italic = markDef.italic;
    if (markDef.underline !== undefined) underline = markDef.underline;
    if (markDef.strike !== undefined) strike = markDef.strike;
  }
  if (runColor !== undefined) {
    const override = getColorRole(ctx.theme, ctx.schemeName, runColor);
    if (!override) {
      failStyle(ctx, "THEME_UNKNOWN_ROLE", `Unknown text color: ${JSON.stringify(runColor)}.`);
      return null;
    }
    colorRole = runColor;
  }
  const rawColor = getColorRole(ctx.theme, ctx.schemeName, colorRole);
  if (!rawColor) {
    failStyle(ctx, "THEME_UNKNOWN_ROLE", `Text role ${role} references an unknown color: ${colorRole}.`);
    return null;
  }
  const color = rawColor;
  const stack = ctx.theme.fontStacks[fontStack];
  if (!stack) {
    failStyle(ctx, "THEME_UNKNOWN_FONT", `Unknown font stack: ${fontStack}.`);
    return null;
  }
  const faceId = stack.latin;
  if (!ctx.fonts.has(faceId)) {
    failStyle(ctx, "FONT_MISSING", `Font face was not loaded: ${faceId}.`);
    return null;
  }
  const font = ctx.fonts.get(faceId);
  return {
    fontStack,
    fontFaceId: faceId,
    fontFamily: font.familyName,
    fontSize,
    fontWeight: fontWeight ?? font.def.weight,
    italic,
    underline,
    strike,
    color,
    tracking,
    role,
    typeStyle: base,
  };
}

function faceForChar(ch: string, stack: FontStackDef): string {
  if (isCJK(ch) && stack.cjk) return stack.cjk;
  return stack.latin;
}

function withFace(ctx: TextLayoutContext, style: ResolvedStyle, faceId: string): ResolvedStyle | null {
  if (!ctx.fonts.has(faceId)) {
    failStyle(ctx, "FONT_MISSING", `Font face was not loaded: ${faceId}.`);
    return null;
  }
  const font = ctx.fonts.get(faceId);
  return { ...style, fontFaceId: faceId, fontFamily: font.familyName };
}

function pushTokens(
  out: RawToken[],
  text: string,
  style: ResolvedStyle,
  stack: FontStackDef,
  ctx: TextLayoutContext,
): void {
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === "\n") {
      out.push({ kind: "break", style });
      i++;
      continue;
    }
    let j = i + 1;
    let kind: TextTokenKind;
    if (isSpace(ch)) {
      kind = "space";
      while (j < text.length && isSpace(text[j]!)) j++;
    } else if (OPEN_PUNCT.has(ch)) {
      kind = "punctOpen";
    } else if (CLOSE_PUNCT.has(ch)) {
      kind = "punctClose";
    } else if (isCJK(ch)) {
      kind = "cjk";
    } else {
      kind = "word";
      while (j < text.length) {
        const next = text[j]!;
        if (isSpace(next) || isCJK(next) || OPEN_PUNCT.has(next) || CLOSE_PUNCT.has(next)) break;
        j++;
      }
      if (j === i) j = i + 1;
    }
    const part = text.slice(i, j);
    const faceId = faceForChar(part[0]!, stack);
    const faceStyle = faceId === style.fontFaceId ? style : withFace(ctx, style, faceId);
    if (!faceStyle) {
      i = j;
      continue;
    }
    out.push({ kind: "text", text: part, tokenKind: kind, style: faceStyle });
    i = j;
  }
}

interface RawTextToken {
  kind: "text";
  text: string;
  tokenKind: TextTokenKind;
  style: ResolvedStyle;
}

interface RawFormulaToken {
  kind: "formula";
  latex: string;
  style: ResolvedStyle;
}

interface RawBreakToken {
  kind: "break";
  style: ResolvedStyle;
}

type RawToken = RawTextToken | RawFormulaToken | RawBreakToken;

function shapeTextToken(ctx: TextLayoutContext, raw: RawTextToken): TextToken | null {
  const font: FontFaceRuntime | undefined = ctx.fonts.has(raw.style.fontFaceId) ? ctx.fonts.get(raw.style.fontFaceId) : undefined;
  if (!font) return null;
  const kerning = powerPointKerningEnabled(raw.style.fontSize, font.legacyKern);
  const shaped = shapeText(font, raw.text, raw.style.fontSize, 0, { kerning, ligatures: false });
  const glyphs: TextToken["glyphs"] = [];
  let advance = 0;
  const missing = new Map<string, string>();
  for (let i = 0; i < shaped.glyphs.length; i++) {
    const g = shaped.glyphs[i]!;
    glyphs.push({
      glyphId: g.glyphId,
      x: advance + g.xOffset,
      y: g.yOffset,
      advance: g.xAdvance,
    });
    advance += g.xAdvance + raw.style.tracking;
    if (g.glyphId === 0 && raw.tokenKind !== "space" && raw.text.trim() !== "") {
      const next = shaped.glyphs[i + 1];
      const end = next && next.cluster > g.cluster ? next.cluster : Math.min(raw.text.length, g.cluster + 2);
      const segment = raw.text.slice(g.cluster, end) || raw.text.slice(g.cluster, g.cluster + 1);
      for (const ch of Array.from(segment)) {
        if (/\s/.test(ch)) continue;
        const cp = ch.codePointAt(0)!;
        missing.set(ch, `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`);
      }
    }
  }
  if (missing.size > 0) {
    const chars = [...missing.entries()].map(([ch, cp]) => `${JSON.stringify(ch)} (${cp})`).join(", ");
    failStyle(
      ctx,
      "FONT_MISSING_GLYPH",
      `Font ${font.familyName} lacks glyphs for ${chars} in ${JSON.stringify(raw.text)}.`,
      { fontFaceId: raw.style.fontFaceId, text: raw.text, missing: [...missing.entries()].map(([char, codepoint]) => ({ char, codepoint })) },
      "Use inlineMath()/equation() for mathematical symbols, choose a font that covers these characters, or remove the unsupported character.",
    );
  }
  return { text: raw.text, kind: raw.tokenKind, style: raw.style, width: advance, kerning, shaped, glyphs };
}

/**
 * 行内公式无法解析时：按块级公式一致的 FORMULA_INVALID 错误上报，并把
 * `\(原始 LaTeX\)` 作为普通文字保留在正文流中，避免整段文字丢失。
 */
function formulaFallbackTokens(ctx: TextLayoutContext, raw: RawFormulaToken, message: string): TextToken[] {
  failStyle(ctx, "FORMULA_INVALID", `Inline formula could not be parsed: ${message}`, { latex: raw.latex });
  const stack = ctx.theme.fontStacks[raw.style.fontStack] ?? { latin: raw.style.fontFaceId };
  const fallbackRaw: RawToken[] = [];
  pushTokens(fallbackRaw, `\\(${raw.latex}\\)`, raw.style, stack, ctx);
  const tokens: TextToken[] = [];
  for (const item of fallbackRaw) {
    if (item.kind !== "text") continue;
    const shaped = shapeTextToken(ctx, item);
    if (shaped) tokens.push(shaped);
  }
  return tokens;
}

function shapeFormulaToken(ctx: TextLayoutContext, raw: RawFormulaToken): Token[] {
  try {
    const compiled = compileInlineFormula(raw.latex, raw.style.fontSize);
    return [
      {
        kind: "formula",
        latex: raw.latex,
        mathml: compiled.mathml,
        style: raw.style,
        width: compiled.width,
        ascent: compiled.ascent,
        descent: compiled.descent,
        height: compiled.height,
      },
    ];
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return formulaFallbackTokens(ctx, raw, message);
  }
}

function spanStyleKey(style: ResolvedStyle): string {
  return [
    style.fontFaceId,
    style.fontSize,
    style.fontWeight,
    style.italic,
    style.underline,
    style.strike,
    style.color,
    style.tracking,
  ].join("|");
}

function lineFromTokens(tokens: Token[], lineWidth: number, includeBreaks = false): { spans: ResolvedTextSpan[] } {
  const spans: ResolvedTextSpan[] = [];
  const spanKeys: string[] = [];
  let x = 0;
  for (const token of tokens) {
    if (token.kind === "break") {
      if (includeBreaks) {
        const last = spans[spans.length - 1];
        if (last && !last.formula) {
          last.text += "\n";
        } else {
          spans.push({
            text: "\n",
            fontFaceId: token.style.fontFaceId,
            fontFamily: token.style.fontFamily,
            fontSize: token.style.fontSize,
            fontWeight: token.style.fontWeight,
            italic: token.style.italic,
            underline: token.style.underline,
            strike: token.style.strike,
            color: token.style.color,
            tracking: token.style.tracking,
            kerning: false,
            x,
            width: 0,
            glyphs: [],
          });
          spanKeys.push(spanStyleKey(token.style));
        }
      }
      continue;
    }
    if (token.kind === "formula") {
      // 公式永远独占一个 span：不与相邻同色文字合并，也不写入 glyphs（由 MathML/OMML 原生绘制）。
      spans.push({
        text: "",
        fontFaceId: token.style.fontFaceId,
        fontFamily: token.style.fontFamily,
        fontSize: token.style.fontSize,
        fontWeight: 400,
        italic: false,
        underline: false,
        strike: false,
        color: token.style.color,
        tracking: 0,
        kerning: false,
        x,
        width: token.width,
        glyphs: [],
        formula: {
          latex: token.latex,
          mathml: token.mathml,
          width: token.width,
          height: token.height,
          ascent: token.ascent,
          descent: token.descent,
        },
      });
      spanKeys.push(`__formula_${spans.length}__`);
      x += token.width;
      continue;
    }
    const key = spanStyleKey(token.style);
    const last = spans[spans.length - 1];
    const append = !!last && !last.formula && spanKeys[spanKeys.length - 1] === key;
    const spanX = append ? last.x : x;
    const span: ResolvedTextSpan = append
      ? last
      : {
          text: "",
          fontFaceId: token.style.fontFaceId,
          fontFamily: token.style.fontFamily,
          fontSize: token.style.fontSize,
          fontWeight: token.style.fontWeight,
          italic: token.style.italic,
          underline: token.style.underline,
          strike: token.style.strike,
          color: token.style.color,
          tracking: token.style.tracking,
          kerning: token.kerning,
          x: x,
          width: 0,
          glyphs: [],
        };
    if (!append) {
      spans.push(span);
      spanKeys.push(key);
    }
    span.text += token.text;
    for (const glyph of token.glyphs) {
      const nextGlyph: ResolvedGlyph = {
        glyphId: glyph.glyphId,
        x: x - spanX + glyph.x,
        y: glyph.y,
        advance: glyph.advance,
      };
      span.glyphs.push(nextGlyph);
    }
    x += token.width;
    span.width = x - span.x;
  }
  // lineWidth may be slightly smaller than x only if rounding; widths are preserved exactly.
  void lineWidth;
  return { spans };
}

function splitIntoRawTokens(paragraph: ParagraphDef, bodyColor: string | undefined, baseRole: string, ctx: TextLayoutContext): RawToken[] {
  const out: RawToken[] = [];
  const runs: RunDef[] = paragraph.runs.length ? paragraph.runs : [{ text: "" }];
  const paragraphColor = paragraph.color ?? bodyColor;
  for (const runItem of runs) {
    const runColor = runItem.kind === "formula" ? undefined : runItem.color;
    const style = resolveRoleStyle(ctx, paragraph.role ?? baseRole, runItem.marks, paragraphColor, runColor);
    if (!style) continue;
    const stack = ctx.theme.fontStacks[style.fontStack]!;
    if (runItem.kind === "formula") {
      out.push({ kind: "formula", latex: runItem.latex, style });
    } else {
      if (runItem.text) pushTokens(out, runItem.text, style, stack, ctx);
    }
  }
  return out;
}

function breakKindOf(token: Token): PowerPointBreakKind {
  if (token.kind === "break") return "break";
  if (token.kind === "formula") return "atom";
  return token.kind;
}

function wrapTokens(tokens: Token[], maxWidth: number): Token[][] {
  const wrapped = wrapPowerPointLines(
    tokens.map((token) => ({ token, width: token.width, kind: breakKindOf(token) })),
    maxWidth,
  );
  return wrapped.map((line) => line.map((item) => item.token));
}

/**
 * Shape, wrap and position a TextBody inside a concrete outer box.
 * Lines in the result use coordinates relative to the owning container's outer box;
 * `origin` shifts them into a shape frame (preset text rectangles).
 * Vertical metrics (quantized line heights, PowerPoint baselines, block height, anchors,
 * paragraph spacing and list indents) come from the shared PowerPoint text model in contracts.
 */
export function layoutTextBody(
  body: TextBodyDef,
  frame: Rect,
  ctx: TextLayoutContext,
  origin: { x: number; y: number } = { x: 0, y: 0 },
): TextLayoutResult {
  const inset: Insets = normalizeInsets(body.inset);
  const innerWidth = Math.max(0, frame.width - inset.left - inset.right);
  const innerHeight = Math.max(0, frame.height - inset.top - inset.bottom);
  const baseRole = body.role ?? "body";
  const baseAlign: TextAlign = body.align ?? "left";
  const verticalAlign = body.verticalAlign ?? "top";
  const fit = body.fit ?? "fixed";
  const resolvedParagraphs: ResolvedParagraph[] = [];
  const paragraphOptics: TextBlockLineOpticalBounds[][] = [];
  let maxLineWidth = 0;
  let previousList: { kind: "bullet" | "number"; level: number } | undefined;
  let activeNumberStart = 1;
  let activeNumberValue = 1;
  let activeNativeLevel = 0;
  let previousEmittedNumber: { nativeLevel: number; startAt?: number } | undefined;

  for (const paragraphDef of body.paragraphs) {
    const role = paragraphDef.role ?? baseRole;
    const style: TypeStyleDef | undefined = ctx.theme.type[role];
    if (!style) {
      failStyle(ctx, "THEME_UNKNOWN_TYPE", `Unknown text style role: ${role}.`);
      continue;
    }
    const align = paragraphDef.align ?? baseAlign;
    const fontSize = style.size;
    const rawTokens = splitIntoRawTokens(paragraphDef, body.color, baseRole, ctx);
    const tokens: Token[] = [];
    for (const raw of rawTokens) {
      if (raw.kind === "formula") {
        tokens.push(...shapeFormulaToken(ctx, raw));
      } else if (raw.kind === "break") {
        tokens.push({ kind: "break", style: raw.style, width: 0 });
      } else {
        const token = shapeTextToken(ctx, raw);
        if (token) tokens.push(token);
      }
    }

    let resolvedList: ResolvedParagraph["list"];
    let markerText: string | undefined;
    if (paragraphDef.list) {
      const level = paragraphDef.list.level;
      const hanging = Math.round(fontSize * 1.5 * 100) / 100;
      const indent = Math.round(hanging * (level + 1) * 100) / 100;
      if (paragraphDef.list.kind === "bullet") {
        resolvedList = { kind: "bullet", level, start: 1, hanging, indent };
        markerText = LIST_BULLET_CHARS[level % LIST_BULLET_CHARS.length];
        previousList = { kind: "bullet", level };
        previousEmittedNumber = undefined;
      } else {
        const explicit = paragraphDef.list.start;
        // An explicit start always begins a new semantic run. PowerPoint groups consecutive
        // buAutoNum paragraphs by native outline level and startAt value, repeating startAt on
        // every paragraph of a run whose first number is greater than one.
        const continues = explicit === undefined && previousList?.kind === "number" && previousList.level === level;
        let startsRun = false;
        let nativeLevel: number;
        if (continues) {
          nativeLevel = activeNativeLevel;
          activeNumberValue += 1;
        } else {
          startsRun = true;
          activeNumberStart = explicit ?? 1;
          activeNumberValue = activeNumberStart;
          nativeLevel = level;
          const emittedStartAt = activeNumberStart === 1 ? undefined : activeNumberStart;
          if (previousEmittedNumber && previousEmittedNumber.nativeLevel === nativeLevel && previousEmittedNumber.startAt === emittedStartAt) {
            // Two adjacent restarted runs with the same starting number need a distinct native
            // list identity. Keep authored geometry from `level` and isolate this run's outline level.
            nativeLevel = nativeLevel === 8 ? 7 : 8;
          }
          activeNativeLevel = nativeLevel;
        }
        const emittedStartAt = activeNumberStart === 1 ? undefined : activeNumberStart;
        resolvedList = {
          kind: "number", level, start: activeNumberStart, hanging, indent,
          ...(startsRun ? { startsRun: true } : {}),
          ...(nativeLevel !== level ? { nativeLevel } : {}),
          ...(emittedStartAt !== undefined ? { startAt: emittedStartAt } : {}),
        };
        markerText = `${activeNumberValue}.`;
        previousEmittedNumber = { nativeLevel, ...(emittedStartAt !== undefined ? { startAt: emittedStartAt } : {}) };
        previousList = { kind: "number", level };
      }
    } else {
      previousList = undefined;
      previousEmittedNumber = undefined;
    }

    const listIndent = resolvedList ? resolvedList.indent : 0;
    // PowerPoint wraps at the exact available width; kinsoku and hanging punctuation live in
    // the shared wrap model.
    const wrapWidth = Math.max(1, innerWidth - listIndent);
    const wrapped = wrapTokens(tokens, wrapWidth);
    // Logical content keeps every authored run and whitespace character. PowerPoint performs the
    // native wrapping; measured lines below are only used for overflow diagnostics and geometry.
    const logicalWidth = tokens.reduce((sum, token) => sum + token.width, 0);
    const logicalRuns = tokens.length ? lineFromTokens(tokens, logicalWidth, true).spans : [];
    const paragraphMaxFontSize = tokens.reduce((max, token) => Math.max(max, token.style.fontSize), fontSize);
    const paragraphLineHeight = quantizePoints(Math.max(1, paragraphMaxFontSize * style.lineHeight));
    const roleStack = ctx.theme.fontStacks[style.font];
    const fallbackFaceId = roleStack?.cjk ?? roleStack?.latin;
    const fallbackOpticalCenter = fallbackFaceId ? opticalCenterOf(ctx, fallbackFaceId) : 0.35;
    const lines: ResolvedLine[] = [];
    const lineOptics: TextBlockLineOpticalBounds[] = [];
    for (let lineIndex = 0; lineIndex < wrapped.length; lineIndex++) {
      const lineTokens = wrapped[lineIndex]!;
      const lineWidth = lineTokens.reduce((sum, token) => sum + token.width, 0);
      const available = innerWidth - listIndent;
      const lastToken = lineTokens[lineTokens.length - 1];
      // A single trailing closing punctuation may hang past the right margin by design.
      const hangsPunctuation =
        lastToken?.kind === "punctClose" &&
        lineWidth > available + 0.5 &&
        lineWidth - lastToken.width <= available + 0.5;
      maxLineWidth = Math.max(maxLineWidth, hangsPunctuation ? lineWidth - lastToken!.width : lineWidth);
      const { spans } = lineFromTokens(lineTokens, lineWidth);
      const lineFontSize = lineTokens.length ? lineTokens.reduce((max, token) => Math.max(max, token.style.fontSize), 0) : fontSize;
      // 含分式/根号/矩阵/大型运算符的行内公式比正文基线上下更高：按公式估算的 ascent/descent
      // 扩展该行行盒，保证公式完全落在行盒内（基线固定在 0.75 × 行高）。
      let lineHeightPx = paragraphLineHeight;
      const formulas = lineTokens.filter((token): token is FormulaToken => token.kind === "formula");
      if (formulas.length) {
        const formulaAscent = Math.max(...formulas.map((token) => token.ascent));
        const formulaDescent = Math.max(...formulas.map((token) => token.descent));
        const pad = Math.max(1, fontSize * 0.06);
        const needed = Math.max(paragraphLineHeight, (formulaAscent + pad) / 0.75, (formulaDescent + pad) / 0.25);
        if (needed > paragraphLineHeight) lineHeightPx = Math.round(needed * 100) / 100;
      }
      const offset = align === "center" ? (available - lineWidth) / 2 : align === "right" ? Math.max(0, available - lineWidth) : 0;
      lines.push({
        x: inset.left + listIndent + offset,
        top: 0,
        width: lineWidth,
        height: lineHeightPx,
        baseline: powerPointBaseline(lineHeightPx, lineFontSize),
        fontSize: lineFontSize,
        spans,
      });
      lineOptics.push(lineOpticalBounds(ctx, lineTokens, lineFontSize, fallbackOpticalCenter));
    }

    let marker: ResolvedParagraph["marker"];
    if (resolvedList && markerText && lines.length > 0) {
      const firstSpan = lines[0]!.spans.find((span) => !span.formula) ?? lines[0]!.spans[0];
      let fontFamily = firstSpan?.fontFamily;
      let color = firstSpan?.color;
      if (!fontFamily || !color) {
        const fallback = resolveRoleStyle(ctx, role, undefined, body.color, paragraphDef.color);
        fontFamily ??= fallback?.fontFamily ?? "";
        color ??= fallback?.color ?? "#000000";
      }
      marker = {
        text: markerText,
        x: lines[0]!.x - resolvedList.hanging + origin.x,
        baseline: 0,
        fontFamily,
        fontSize: firstSpan?.fontSize ?? fontSize,
        fontWeight: firstSpan?.fontWeight ?? style.fontWeight ?? 400,
        italic: firstSpan?.italic ?? style.italic ?? false,
        color,
      };
    }

    resolvedParagraphs.push({
      role,
      align,
      spaceBefore: Math.max(0, paragraphDef.spaceBefore ?? 0),
      spaceAfter: Math.max(0, paragraphDef.spaceAfter ?? 0),
      lines,
      logicalRuns,
      ...(resolvedList ? { list: resolvedList } : {}),
      ...(marker ? { marker } : {}),
    });
    paragraphOptics.push(lineOptics);
  }

  const layout = layoutTextBlock(
    resolvedParagraphs.map((paragraph, index) => ({
      lineHeights: paragraph.lines.map((line) => line.height),
      lineFontSizes: paragraph.lines.map((line) => line.fontSize),
      spaceBefore: paragraph.spaceBefore,
      spaceAfter: paragraph.spaceAfter,
      lineOpticalBounds: paragraphOptics[index] ?? [],
    })),
    innerHeight,
    verticalAlign,
  );
  const verticalShift = Math.abs(layout.verticalShift) < 1e-9 ? 0 : layout.verticalShift;
  let horizontalShift = 0;
  if (resolvedParagraphs.length > 0) {
    let expected: number | undefined;
    let eligible = true;
    for (const paragraph of resolvedParagraphs) {
      if (paragraph.align !== "center" && paragraph.align !== "right") {
        eligible = false;
        break;
      }
      const lastLine = paragraph.lines[paragraph.lines.length - 1];
      const lastSpan = lastLine?.spans[lastLine.spans.length - 1];
      const trailingTracking = lastSpan && !lastSpan.formula ? lastSpan.tracking : 0;
      const shift = opticalHorizontalShift(paragraph.align, trailingTracking);
      if (expected === undefined) expected = shift;
      else if (Math.abs(shift - expected) > 1e-9) {
        eligible = false;
        break;
      }
    }
    if (eligible && expected && Math.abs(expected) > 1e-9) horizontalShift = expected;
  }
  for (let paragraphIndex = 0; paragraphIndex < resolvedParagraphs.length; paragraphIndex++) {
    const paragraph = resolvedParagraphs[paragraphIndex]!;
    paragraph.spaceBefore = layout.spaceBefore[paragraphIndex] ?? 0;
    paragraph.spaceAfter = layout.spaceAfter[paragraphIndex] ?? 0;
    const tops = layout.paragraphLineTops[paragraphIndex] ?? [];
    for (let lineIndex = 0; lineIndex < paragraph.lines.length; lineIndex++) {
      const line = paragraph.lines[lineIndex]!;
      line.top = inset.top + (tops[lineIndex] ?? 0) + verticalShift + origin.y;
      line.x += horizontalShift + origin.x;
    }
    if (paragraph.marker) {
      const firstLine = paragraph.lines[0];
      if (firstLine) {
        paragraph.marker.x += horizontalShift;
        paragraph.marker.baseline = firstLine.top + firstLine.baseline;
      } else delete paragraph.marker;
    }
  }
  const resolvedBody: ResolvedTextBody = {
    role: baseRole,
    align: baseAlign,
    verticalAlign,
    inset,
    fit,
    contentHeight: layout.blockHeight,
    ...(verticalShift !== 0 ? { verticalShift } : {}),
    ...(horizontalShift !== 0 ? { horizontalShift } : {}),
    paragraphs: resolvedParagraphs,
  };
  return {
    body: resolvedBody,
    requiredHeight: layout.blockHeight + inset.top + inset.bottom,
    innerWidth,
    maxLineWidth,
    horizontalOverflow: maxLineWidth > innerWidth + 0.5,
  };
}
