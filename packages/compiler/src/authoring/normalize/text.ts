import type { MarkStyleDef, ParagraphDef, ParagraphListDef, RunDef, TextBodyDef } from "@faslide/ir";
import { shortHash } from "../../hash";
import {
  applyRolePatch,
  completeRole,
  normalizeFontSize,
  normalizeFontWeight,
  normalizeLetterSpacing,
  type AuthorThemeContext,
  type CompleteTypeStyle,
} from "../theme";
import {
  ALIGN_VALUES,
  FIT_VALUES,
  VERTICAL_VALUES,
  enumValue,
  isFiniteNumber,
  isRecord,
  kindOf,
  reportUnknown,
  resolveBodyBase,
} from "./common";

function normalizeList(ctx: AuthorThemeContext, input: unknown, where: string, at?: { pageId?: string; nodeId?: string }): ParagraphListDef | undefined {
  if (input === undefined) return undefined;
  if (!isRecord(input)) {
    ctx.diag("LIST_INVALID_KIND", `${where}.list must be an object with type "bullet" or "number".`, at);
    return undefined;
  }
  reportUnknown(ctx, input, ["type", "level", "start"], where, at);
  if (input.type !== "bullet" && input.type !== "number") {
    ctx.diag("LIST_INVALID_KIND", `${where}.list.type must be "bullet" or "number".`, at);
    return undefined;
  }
  let level = 0;
  if (input.level !== undefined) {
    if (!Number.isInteger(input.level) || input.level < 0 || input.level > 8) {
      ctx.diag("LIST_INVALID_LEVEL", `${where}.list.level must be an integer from 0 through 8.`, at);
      return undefined;
    }
    level = input.level;
  }
  if (input.type === "bullet") {
    if (input.start !== undefined) {
      ctx.diag("LIST_INVALID_START", `${where}.list.start is only valid for numbered lists.`, at);
      return undefined;
    }
    return { kind: "bullet", level };
  }
  if (input.start !== undefined) {
    if (!Number.isInteger(input.start) || input.start < 1) {
      ctx.diag("LIST_INVALID_START", `${where}.list.start must be a positive integer.`, at);
      return undefined;
    }
    return { kind: "number", level, start: input.start };
  }
  return { kind: "number", level };
}

function registerMark(ctx: AuthorThemeContext, patch: Record<string, unknown>, where: string, at?: { pageId?: string; nodeId?: string }): string | undefined {
  const mark: MarkStyleDef = {};
  if (patch.fontFamily !== undefined) {
    const font = ctx.resolveFontStack(patch.fontFamily, `${where}.fontFamily`, "local", at);
    if (font !== undefined) mark.font = font;
  }
  if (patch.fontSize !== undefined) {
    const size = normalizeFontSize(ctx, patch.fontSize, `${where}.fontSize`, at);
    if (size !== undefined) mark.size = size;
  }
  if (patch.fontWeight !== undefined) {
    const fontWeight = normalizeFontWeight(ctx, patch.fontWeight, `${where}.fontWeight`, at);
    if (fontWeight !== undefined) mark.fontWeight = fontWeight;
  }
  if (patch.letterSpacing !== undefined) {
    const tracking = normalizeLetterSpacing(ctx, patch.letterSpacing, `${where}.letterSpacing`, at);
    if (tracking !== undefined) mark.tracking = tracking;
  }
  if (patch.color !== undefined) {
    const color = ctx.resolveColor(patch.color, `${where}.color`, "local", at);
    if (color !== undefined) mark.color = color;
  }
  if (patch.fontStyle === "italic") mark.italic = true;
  else if (patch.fontStyle === "normal") mark.italic = false;
  if (patch.textDecoration === "underline") mark.underline = true;
  else if (patch.textDecoration === "none") mark.underline = false;
  if (patch.textDecoration === "line-through") mark.strike = true;
  else if (patch.textDecoration === "none") mark.strike = false;
  if (!Object.keys(mark).length) return undefined;
  const key = `__mark_${shortHash(JSON.stringify(mark))}`;
  ctx.theme.marks[key] = mark;
  return key;
}

function normalizeParagraph(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: { pageId?: string; nodeId?: string } | undefined, inherited: CompleteTypeStyle): ParagraphDef {
  reportUnknown(ctx, input, ["kind", "parts", "style", "align", "list", "spaceBefore", "spaceAfter"], where, at);
  let role = completeRole(inherited);
  if (input.style !== undefined) {
    const patch = ctx.resolveTextStyle(input.style, `${where}.style`, at);
    if (patch) role = applyRolePatch(role, patch);
  }
  const out: ParagraphDef = { runs: [], role: ctx.registerRole(role) };
  const align = enumValue(ctx, input.align, ALIGN_VALUES, `${where}.align`, at);
  if (align) out.align = align as ParagraphDef["align"];
  const list = normalizeList(ctx, input.list, where, at);
  if (list) out.list = list;
  for (const key of ["spaceBefore", "spaceAfter"] as const) {
    if (input[key] === undefined) continue;
    if (!isFiniteNumber(input[key]) || input[key] < 0) ctx.diag("VALUE_INVALID", `${where}.${key} must be a non-negative finite number.`, at);
    else out[key] = input[key];
  }
  const runs: RunDef[] = [];
  if (input.parts !== undefined && !Array.isArray(input.parts)) {
    ctx.diag("VALUE_INVALID", `${where}.parts must be an array.`, at);
  } else if (Array.isArray(input.parts)) {
    for (let index = 0; index < input.parts.length; index++) {
      const part = input.parts[index];
      const partWhere = `${where}.parts[${index}]`;
      if (typeof part === "string") {
        runs.push({ text: part });
        continue;
      }
      const kind = kindOf(part);
      if (kind === "inlineMath" && isRecord(part)) {
        reportUnknown(ctx, part, ["kind", "latex"], partWhere, at);
        if (typeof part.latex !== "string") ctx.diag("VALUE_INVALID", `${partWhere}.latex must be a string.`, at);
        else runs.push({ kind: "formula", latex: part.latex, text: "" });
        continue;
      }
      if (kind === "span" && isRecord(part)) {
        reportUnknown(ctx, part, ["kind", "text", "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "color", "textDecoration"], partWhere, at);
        if (typeof part.text !== "string") {
          ctx.diag("VALUE_INVALID", `${partWhere}.text must be a string.`, at);
          continue;
        }
        const mark = registerMark(ctx, part, partWhere, at);
        runs.push({ text: part.text, ...(mark ? { marks: [mark] } : {}) });
        continue;
      }
      ctx.diag("DOC_INVALID", `${partWhere} is not a supported inline part.`, at);
    }
  }
  if (!runs.length) runs.push({ text: "" });
  out.runs = runs;
  return out;
}

export function normalizeTextBody(ctx: AuthorThemeContext, content: unknown, baseDef: CompleteTypeStyle, baseKey: string, options: Record<string, unknown>, where: string, at?: { pageId?: string; nodeId?: string }): TextBodyDef {
  const body: TextBodyDef = { role: baseKey, paragraphs: [] };
  const align = enumValue(ctx, options.textAlign, ALIGN_VALUES, `${where}.textAlign`, at);
  if (align) body.align = align as TextBodyDef["align"];
  const vertical = enumValue(ctx, options.verticalAnchor, VERTICAL_VALUES, `${where}.verticalAnchor`, at);
  if (vertical) body.verticalAlign = vertical as TextBodyDef["verticalAlign"];
  const autoSize = enumValue(ctx, options.autoSize, FIT_VALUES, `${where}.autoSize`, at);
  if (autoSize === "none") body.fit = "fixed";
  else if (autoSize === "shapeToFitText") body.fit = "growShape";
  else if (autoSize === "textToFitShape") ctx.diag("CAPABILITY_UNSUPPORTED", `${where}.autoSize "textToFitShape" is not supported.`, at);
  if (options.padding !== undefined) {
    const inset = ctx.resolveInsets(options.padding, `${where}.padding`, "local", at);
    if (inset) body.inset = inset;
  }
  const paragraphs: ParagraphDef[] = [];
  const addString = (text: string) => {
    for (const line of text.split("\n")) paragraphs.push({ runs: [{ text: line }] });
  };
  if (typeof content === "string") addString(content);
  else if (kindOf(content) === "paragraph" && isRecord(content)) paragraphs.push(normalizeParagraph(ctx, content, `${where}.paragraph[${paragraphs.length}]`, at, baseDef));
  else if (Array.isArray(content)) {
    for (let index = 0; index < content.length; index++) {
      const item = content[index];
      if (typeof item === "string") addString(item);
      else if (kindOf(item) === "paragraph" && isRecord(item)) paragraphs.push(normalizeParagraph(ctx, item, `${where}.paragraph[${paragraphs.length}]`, at, baseDef));
      else ctx.diag("DOC_INVALID", `${where}[${index}] must be a string or paragraph(...) value.`, at);
    }
  } else if (content !== undefined) {
    ctx.diag("DOC_INVALID", `${where} must be a string, paragraph, or array of strings and paragraphs.`, at);
  }
  if (!paragraphs.length) paragraphs.push({ runs: [{ text: "" }] });
  body.paragraphs = paragraphs;
  return body;
}

export function normalizeTextFrame(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: { pageId?: string; nodeId?: string } | undefined, defaultPadding?: unknown): TextBodyDef {
  reportUnknown(ctx, input, ["text", "style", "padding", "textAlign", "verticalAnchor", "autoSize"], where, at);
  const base = resolveBodyBase(ctx, input.style, where, at);
  return normalizeTextBody(ctx, input.text, base.def, base.key, {
    textAlign: input.textAlign,
    verticalAnchor: input.verticalAnchor,
    autoSize: input.autoSize,
    padding: input.padding ?? defaultPadding,
  }, where, at);
}

