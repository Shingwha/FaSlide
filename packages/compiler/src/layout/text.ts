import {
  diagnostic,
  normalizeInsets,
  type Diagnostic,
  type FontStackDef,
  type HexColor,
  type Insets,
  type MarkStyleDef,
  type ParagraphDef,
  type Rect,
  type ResolvedGlyph,
  type ResolvedLine,
  type ResolvedParagraph,
  type ResolvedTextBody,
  type ResolvedTextSpan,
  type RunDef,
  type TextAlign,
  type TextBodyDef,
  type Theme,
  type TypeStyleDef,
} from "@faslide/core";
import { getColorRole } from "@faslide/core";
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

type Token = TextToken | FormulaToken;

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
): void {
  ctx.diagnostics.push(diagnostic("error", code, message, { pageId: ctx.pageId, nodeId: ctx.nodeId, details }));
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

type RawToken = RawTextToken | RawFormulaToken;

function shapeTextToken(ctx: TextLayoutContext, raw: RawTextToken): TextToken | null {
  const font: FontFaceRuntime | undefined = ctx.fonts.has(raw.style.fontFaceId) ? ctx.fonts.get(raw.style.fontFaceId) : undefined;
  if (!font) return null;
  const shaped = shapeText(font, raw.text, raw.style.fontSize, 0);
  const glyphs: TextToken["glyphs"] = [];
  let advance = 0;
  for (let i = 0; i < shaped.glyphs.length; i++) {
    const g = shaped.glyphs[i]!;
    glyphs.push({
      glyphId: g.glyphId,
      x: advance + g.xOffset + i * raw.style.tracking,
      y: g.yOffset,
      advance: g.xAdvance,
    });
    advance += g.xAdvance + raw.style.tracking;
    if (g.glyphId === 0 && raw.tokenKind !== "space" && raw.text.trim() !== "") {
      failStyle(ctx, "FONT_MISSING_GLYPH", `Font ${font.familyName} lacks glyphs for ${JSON.stringify(raw.text)}.`, {
        fontFaceId: raw.style.fontFaceId,
        text: raw.text,
      });
    }
  }
  return { text: raw.text, kind: raw.tokenKind, style: raw.style, width: advance, shaped, glyphs };
}

/**
 * 行内公式无法解析时：按块级公式一致的 FORMULA_INVALID 错误上报，并把
 * `\(原始 LaTeX\)` 作为普通文字保留在正文流中，避免整段文字丢失。
 */
function formulaFallbackTokens(ctx: TextLayoutContext, raw: RawFormulaToken, message: string): TextToken[] {
  ctx.diagnostics.push(
    diagnostic("error", "FORMULA_INVALID", `Inline formula could not be parsed: ${message}`, {
      pageId: ctx.pageId,
      nodeId: ctx.nodeId,
      details: { latex: raw.latex },
    }),
  );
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

function lineFromTokens(tokens: Token[], lineWidth: number): { spans: ResolvedTextSpan[] } {
  const spans: ResolvedTextSpan[] = [];
  const spanKeys: string[] = [];
  let x = 0;
  for (const token of tokens) {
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

function wrapTokens(tokens: Token[], maxWidth: number): Token[][] {
  const lines: Token[][] = [];
  let current: Token[] = [];
  let width = 0;
  const realWidth = (tokensLine: Token[]) => {
    let w = 0;
    for (const t of tokensLine) w += t.width;
    return w;
  };
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i]!;
    if (token.kind === "space") {
      if (!current.length) {
        i++;
        continue;
      }
      // Hold spaces until we know the next visible token fits.
      let j = i;
      let spacesW = 0;
      const spaces: Token[] = [];
      while (j < tokens.length && tokens[j]!.kind === "space") {
        spaces.push(tokens[j]!);
        spacesW += tokens[j]!.width;
        j++;
      }
      const next = tokens[j];
      if (!next) {
        i = j;
        continue;
      }
      if (width + spacesW + next.width <= maxWidth + 0.01) {
        current.push(...spaces);
        width += spacesW;
        i = j;
        continue;
      }
      // Break at whitespace; do not carry trailing spaces to the next line.
      lines.push(current);
      current = [];
      width = 0;
      i = j;
      continue;
    }
    if (current.length && width + token.width > maxWidth + 0.01) {
      // Kinsoku: closing punctuation must not start a line; pull the previous token down with it.
      const nonSpaceIdx: number[] = [];
      for (let k = 0; k < current.length; k++) if (current[k]!.kind !== "space") nonSpaceIdx.push(k);
      if (token.kind === "punctClose" && nonSpaceIdx.length > 1) {
        const lastVisible = nonSpaceIdx[nonSpaceIdx.length - 1]!;
        let carryFrom = lastVisible;
        while (carryFrom > 0 && current[carryFrom - 1]!.kind === "space") carryFrom--;
        const carry = current.splice(carryFrom);
        while (current.length && current[current.length - 1]!.kind === "space") current.pop();
        lines.push(current);
        current = carry;
        width = realWidth(current);
        continue;
      }
      // Opening punctuation must not end a line; carry it to the next line.
      const lastVisible = current[nonSpaceIdx[nonSpaceIdx.length - 1]!];
      if (lastVisible?.kind === "punctOpen") {
        const carry = current.pop()!;
        while (current.length && current[current.length - 1]!.kind === "space") current.pop();
        lines.push(current);
        current = [carry];
        width = carry.width;
        continue;
      }
      lines.push(current);
      current = [];
      width = 0;
      continue;
    }
    // A single visible token wider than the line: keep it, overflow will be diagnosed.
    current.push(token);
    width += token.width;
    i++;
  }
  if (current.length || lines.length === 0) {
    while (current.length && current[current.length - 1]!.kind === "space") current.pop();
    lines.push(current);
  }
  return lines;
}

/**
 * Shape, wrap and position a TextBody inside a concrete outer box.
 * Lines in the result use coordinates relative to the outer box's top-left corner.
 */
export function layoutTextBody(body: TextBodyDef, frame: Rect, ctx: TextLayoutContext): TextLayoutResult {
  const inset: Insets = normalizeInsets(body.inset);
  const innerWidth = Math.max(0, frame.width - inset.left - inset.right);
  const innerHeight = Math.max(0, frame.height - inset.top - inset.bottom);
  const baseRole = body.role ?? "body";
  const baseAlign: TextAlign = body.align ?? "start";
  const verticalAlign = body.verticalAlign ?? "top";
  const fit = body.fit ?? "fixed";
  const resolvedParagraphs: ResolvedParagraph[] = [];
  let cursorY = 0;
  let maxLineWidth = 0;
  let first = true;
  let previousList: { kind: "bullet" | "number"; level: number } | undefined;
  let activeNumberStart = 1;
  let activeNativeLevel = 0;
  let previousEmittedNumber: { nativeLevel: number; startAt?: number } | undefined;

  for (const paragraphDef of body.paragraphs) {
    const role = paragraphDef.role ?? baseRole;
    const typeStyle: TypeStyleDef | undefined = ctx.theme.type[role];
    if (!typeStyle) {
      failStyle(ctx, "THEME_UNKNOWN_TYPE", `Unknown text style role: ${role}.`);
      continue;
    }
    const align = paragraphDef.align ?? baseAlign;
    const spaceBefore = Math.max(0, paragraphDef.spaceBefore ?? 0);
    const spaceAfter = Math.max(0, paragraphDef.spaceAfter ?? 0);
    const rawTokens = splitIntoRawTokens(paragraphDef, body.color, baseRole, ctx);
    const tokens: Token[] = [];
    for (const raw of rawTokens) {
      if (raw.kind === "formula") {
        tokens.push(...shapeFormulaToken(ctx, raw));
      } else {
        const token = shapeTextToken(ctx, raw);
        if (token) tokens.push(token);
      }
    }
    // Break slightly before the hard edge: Office's native text layout and CJK punctuation
    // spacing need a little breathing room. Lines authored at 100% width otherwise wrap one
    // orphan character in PowerPoint even when the measured advance fits exactly.
    const wrapWidth = Math.max(1, innerWidth * 0.97);
    const wrapped = wrapTokens(tokens, wrapWidth);
    // Logical content keeps every authored run and whitespace character. PowerPoint performs the
    // native wrapping; measured lines below are only used for overflow diagnostics and geometry.
    const logicalWidth = tokens.reduce((sum, token) => sum + token.width, 0);
    const logicalRuns = tokens.length ? lineFromTokens(tokens, logicalWidth).spans : [];
    const style = ctx.theme.type[role]!;
    const stack = ctx.theme.fontStacks[style.font] ?? ctx.theme.fontStacks[ctx.theme.type[baseRole]?.font ?? "sans"];
    const baseFaceId = stack?.cjk ?? stack?.latin ?? ctx.fonts.faceIds()[0];
    let font: FontFaceRuntime | undefined = baseFaceId && ctx.fonts.has(baseFaceId) ? ctx.fonts.get(baseFaceId) : undefined;
    if (!font) {
      failStyle(ctx, "FONT_MISSING", `No font face is available for text role ${role}.`);
      font = ctx.fonts.has(ctx.theme.fontStacks[Object.keys(ctx.theme.fontStacks)[0]!]!.latin)
        ? ctx.fonts.get(ctx.theme.fontStacks[Object.keys(ctx.theme.fontStacks)[0]!]!.latin)
        : undefined;
    }
    const fontSize = style.size;
    const baseLineHeightPx = Math.max(1, fontSize * style.lineHeight);
    const lines: ResolvedLine[] = [];
    if (!first) cursorY += spaceBefore;
    else if (spaceBefore > 0) cursorY += spaceBefore;
    for (const lineTokens of wrapped) {
      const lineWidth = lineTokens.reduce((sum, token) => sum + token.width, 0);
      maxLineWidth = Math.max(maxLineWidth, lineWidth);
      const { spans } = lineFromTokens(lineTokens, lineWidth);
      const lineFontSize = lineTokens.reduce(
        (max, token) => token.kind === "formula" ? max : Math.max(max, token.style.fontSize),
        fontSize,
      );
      const lineAscent = font ? (font.ascent / font.unitsPerEm) * lineFontSize : lineFontSize * 0.8;
      const lineDescent = font ? (-font.descent / font.unitsPerEm) * lineFontSize : lineFontSize * 0.2;
      const lineNaturalHeight = lineAscent + lineDescent;
      // 含分式/根号/矩阵/大型运算符的行内公式比正文基线上下更高：按公式估算的
      // ascent/descent 对称扩展该行行盒，并同步下移基线，避免固定行距裁切公式或压住相邻行。
      let lineHeightPx = Math.max(baseLineHeightPx, lineFontSize * style.lineHeight);
      let baselineFromLineTop = (lineHeightPx - lineNaturalHeight) / 2 + lineAscent;
      const formulas = lineTokens.filter((token) => token.kind === "formula");
      if (formulas.length) {
        const formulaAscent = Math.max(...formulas.map((token) => token.ascent));
        const formulaDescent = Math.max(...formulas.map((token) => token.descent));
        const pad = Math.max(1, fontSize * 0.06);
        const topRequirement = 2 * (formulaAscent + pad - lineAscent) + lineNaturalHeight;
        const bottomRequirement = 2 * (formulaDescent + pad + lineAscent) - lineNaturalHeight;
        const needed = Math.max(lineHeightPx, topRequirement, bottomRequirement);
        if (needed > lineHeightPx) {
          lineHeightPx = Math.round(needed * 100) / 100;
          baselineFromLineTop = (lineHeightPx - lineNaturalHeight) / 2 + lineAscent;
        }
      }
      const offset = align === "center" ? (innerWidth - lineWidth) / 2 : align === "end" ? innerWidth - lineWidth : 0;
      lines.push({
        x: inset.left + offset,
        top: cursorY,
        width: lineWidth,
        height: lineHeightPx,
        baseline: baselineFromLineTop,
        spans,
      });
      cursorY += lineHeightPx;
    }
    cursorY += spaceAfter;
    first = false;
    let resolvedList: ResolvedParagraph["list"];
    if (paragraphDef.list) {
      const level = paragraphDef.list.level;
      const hanging = Math.round(fontSize * 1.5 * 100) / 100;
      const indent = Math.round(hanging * (level + 1) * 100) / 100;
      if (paragraphDef.list.kind === "bullet") {
        resolvedList = { kind: "bullet", level, start: 1, hanging, indent };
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
        } else {
          startsRun = true;
          activeNumberStart = explicit ?? 1;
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
        previousEmittedNumber = { nativeLevel, ...(emittedStartAt !== undefined ? { startAt: emittedStartAt } : {}) };
        previousList = { kind: "number", level };
      }
    } else {
      previousList = undefined;
      previousEmittedNumber = undefined;
    }
    resolvedParagraphs.push({ role, align, spaceBefore, spaceAfter, lines, logicalRuns, ...(resolvedList ? { list: resolvedList } : {}) });
  }

  const contentHeight = cursorY;
  const extra = Math.max(0, innerHeight - contentHeight);
  const dy = verticalAlign === "middle" ? extra / 2 : verticalAlign === "bottom" ? extra : 0;
  for (const paragraph of resolvedParagraphs) {
    for (const line of paragraph.lines) {
      line.top += inset.top + dy;
      line.x = line.x; // x already includes horizontal inset + alignment
    }
  }
  const resolvedBody: ResolvedTextBody = {
    role: baseRole,
    align: baseAlign,
    verticalAlign,
    inset,
    fit,
    contentHeight,
    paragraphs: resolvedParagraphs,
  };
  return {
    body: resolvedBody,
    requiredHeight: contentHeight + inset.top + inset.bottom,
    innerWidth,
    maxLineWidth,
    horizontalOverflow: maxLineWidth > innerWidth + 0.5,
  };
}
