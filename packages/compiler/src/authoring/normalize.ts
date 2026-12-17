import {
  diagnostic,
  isPresetShapeName,
  PRESET_SHAPES,
  type BackgroundDef,
  type ChartNodeDef,
  type ChartSpecDef,
  type ChartExSpecDef,
  type ChartYAxisDef,
  type Diagnostic,
  type FormulaNodeDef,
  type GeometryDef,
  type ImageNodeDef,
  type MarkStyleDef,
  type ParagraphDef,
  type ParagraphListDef,
  type PathCommand,
  type Rect,
  type RunDef,
  type SectionDoc,
  type ShapeNodeDef,
  type TableBorderDef,
  type TableCellDef,
  type TableColumnDef,
  type TableNodeDef,
  type TextBodyDef,
  type DeckDoc,
  type SlideTransitionType,
} from "@faslide/core";
import type { DeckSpec } from "@faslide/sdk";
import { AUTHOR_BRAND, ICON_MARK, LINE_ARROWS } from "@faslide/sdk/theme-defaults";
import { shortHash } from "../hash";
import {
  applyRolePatch,
  completeRole,
  isThemeHandle,
  materializeTheme,
  neutralBaseline,
  neutralTableStyle,
  parseLocalTextPatch,
  type AuthorThemeContext,
  type CompleteTypeStyle,
  type NormalizedChartStyle,
  type NormalizedTableStyle,
} from "./theme";

export interface NormalizeResult {
  doc: DeckDoc;
  diagnostics: Diagnostic[];
  themeCtx?: AuthorThemeContext;
}

const NODE_KINDS = new Set(["text", "shape", "image", "formula", "table", "chart", "stack", "row", "grid", "group"]);
const TYPO_KEYS = ["font", "size", "lineHeight", "tracking", "color", "italic", "underline"] as const;
const BOX_KEYS = ["x", "y", "width", "height"] as const;
const ALIGN_VALUES = new Set(["start", "center", "end"]);
const VERTICAL_VALUES = new Set(["top", "middle", "bottom"]);
const STACK_ALIGN_VALUES = new Set(["start", "center", "end", "stretch"]);
const FIT_VALUES = new Set(["fixed", "growShape"]);
const ARROW_VALUES = new Set(["none", "triangle", "stealth", "diamond", "oval"]);
const TRANSITIONS = new Set(["fade", "push", "wipe", "cover", "dissolve", "zoom"]);

function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function brandOf(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined;
  const kind = (value as Record<PropertyKey, unknown>)[AUTHOR_BRAND];
  return typeof kind === "string" ? kind : undefined;
}

function reportUnknown(
  ctx: AuthorThemeContext,
  value: Record<string, unknown>,
  allowed: readonly string[] | ReadonlySet<string>,
  where: string,
  at?: { pageId?: string; nodeId?: string },
): void {
  const allow = allowed instanceof Set ? allowed : new Set(allowed);
  for (const key of Object.keys(value)) {
    if (!allow.has(key)) ctx.diag("UNKNOWN_OPTION", `Unknown option "${key}" in ${where}.`, { ...(at ?? {}) });
  }
}

function pickDefined(input: Record<string, any>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) if (input[key] !== undefined) out[key] = input[key];
  return out;
}

function validateId(ctx: AuthorThemeContext, value: unknown, where: string, at: any): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length === 0) {
    ctx.diag("VALUE_INVALID", `${where}.id must be a non-empty string when provided.`, at);
    return undefined;
  }
  return value;
}

function validateOpacity(ctx: AuthorThemeContext, value: unknown, where: string, at: any): number | undefined {
  if (value === undefined) return undefined;
  if (!isFiniteNumber(value) || value < 0 || value > 1) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be a finite number between 0 and 1.`, at);
    return undefined;
  }
  return value;
}

function enumValue(ctx: AuthorThemeContext, value: unknown, allowed: ReadonlySet<string>, where: string, at: any): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string" && allowed.has(value)) return value;
  ctx.diag("VALUE_INVALID", `${where} must be one of ${[...allowed].map((item) => JSON.stringify(item)).join(", ")}.`, at);
  return undefined;
}

function normalizeBox(ctx: AuthorThemeContext, input: unknown, where: string, at: any): Rect | undefined {
  if (input === undefined) return undefined;
  if (Array.isArray(input)) {
    if (input.length !== 4 || !input.every(isFiniteNumber)) {
      ctx.diag("VALUE_INVALID", `${where}.box must be [x, y, width, height] with finite numeric values.`, at);
      return undefined;
    }
    return { x: input[0] as number, y: input[1] as number, width: input[2] as number, height: input[3] as number };
  }
  if (isRecord(input)) {
    reportUnknown(ctx, input, BOX_KEYS, `${where}.box`, at);
    if (!BOX_KEYS.every((key) => isFiniteNumber(input[key]))) {
      ctx.diag("VALUE_INVALID", `${where}.box must provide finite numeric x, y, width, and height.`, at);
      return undefined;
    }
    return { x: input.x, y: input.y, width: input.width, height: input.height };
  }
  ctx.diag("VALUE_INVALID", `${where}.box must be [x, y, width, height] or an object with x, y, width, and height.`, at);
  return undefined;
}

function normalizeCrop(ctx: AuthorThemeContext, value: unknown, where: string, at: any): { left: number; top: number; right: number; bottom: number } | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where}.crop must be an object with optional left, top, right, and bottom fractions.`, at);
    return undefined;
  }
  reportUnknown(ctx, value, ["left", "top", "right", "bottom"], `${where}.crop`, at);
  const out = { left: 0, top: 0, right: 0, bottom: 0 };
  let ok = true;
  for (const side of ["left", "top", "right", "bottom"] as const) {
    if (value[side] === undefined) continue;
    if (!isFiniteNumber(value[side]) || value[side] < 0) {
      ctx.diag("VALUE_INVALID", `${where}.crop.${side} must be a finite number greater than or equal to 0.`, at);
      ok = false;
    } else out[side] = value[side];
  }
  return ok ? out : undefined;
}

function storeMotion(input: Record<string, any>, out: Record<string, any>): void {
  if (input.motion === undefined) return;
  out.__motion = Array.isArray(input.motion)
    ? input.motion.map((item: unknown) => (isRecord(item) ? { ...item } : item))
    : [isRecord(input.motion) ? { ...input.motion } : input.motion];
}

function stripMotion(node: any): void {
  delete node.__motion;
  if (Array.isArray(node.children)) for (const child of node.children) stripMotion(child);
}

/* -------------------------------------------------------------------------- */
/* Typography                                                                 */
/* -------------------------------------------------------------------------- */

function resolveBodyBase(
  ctx: AuthorThemeContext,
  styleValue: unknown,
  explicitInput: Record<string, unknown>,
  where: string,
  at: any,
): { def: CompleteTypeStyle; key?: string } {
  let def = neutralBaseline();
  if (styleValue !== undefined) {
    const source = ctx.resolveTextStyleSource(styleValue, `${where}.style`, at);
    if (source?.kind === "complete") def = completeRole(source.def);
    else if (source?.kind === "patch") def = applyRolePatch(def, source.patch);
  }
  if (Object.keys(explicitInput).length) {
    const patch = parseLocalTextPatch(ctx, explicitInput, `${where}.typography`, at);
    def = applyRolePatch(def, patch);
  }
  return { def, key: ctx.registerRole(def) };
}

function normalizeList(ctx: AuthorThemeContext, input: unknown, where: string, at: any): ParagraphListDef | undefined {
  if (input === undefined) return undefined;
  if (!isRecord(input)) {
    ctx.diag("LIST_INVALID_KIND", `${where}.list must be an object with kind "bullet" or "number".`, at);
    return undefined;
  }
  reportUnknown(ctx, input, ["kind", "level", "start"], `${where}.list`, at);
  if (input.kind !== "bullet" && input.kind !== "number") {
    ctx.diag("LIST_INVALID_KIND", `${where}.list.kind must be "bullet" or "number", received ${JSON.stringify(input.kind)}.`, at);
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
  if (input.kind === "bullet") {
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

function registerMark(ctx: AuthorThemeContext, patch: Record<string, unknown>, where: string, at: any): string | undefined {
  const mark: MarkStyleDef = {};
  if (patch.font !== undefined) mark.font = String(patch.font);
  if (patch.color !== undefined) mark.color = String(patch.color);
  if (typeof patch.italic === "boolean") mark.italic = patch.italic;
  if (typeof patch.underline === "boolean") mark.underline = patch.underline;
  if (!Object.keys(mark).length) return undefined;
  const key = `__mark_${shortHash(JSON.stringify(mark))}`;
  ctx.theme.marks[key] = { ...mark };
  void where;
  void at;
  return key;
}

function normalizeParagraph(
  ctx: AuthorThemeContext,
  input: Record<string, any>,
  where: string,
  at: any,
  inherited: CompleteTypeStyle,
): ParagraphDef {
  reportUnknown(ctx, input, ["style", "parts", "align", "list", "spaceBefore", "spaceAfter", ...TYPO_KEYS], where, at);
  let role = completeRole(inherited);
  if (input.style !== undefined) {
    const source = ctx.resolveTextStyleSource(input.style, `${where}.style`, at);
    if (source?.kind === "complete") role = completeRole(source.def);
    else if (source?.kind === "patch") role = applyRolePatch(role, source.patch);
  }
  const explicit = pickDefined(input, TYPO_KEYS);
  if (Object.keys(explicit).length) role = applyRolePatch(role, parseLocalTextPatch(ctx, explicit, `${where}.typography`, at));
  const roleKey = ctx.registerRole(role);

  const out: ParagraphDef = { runs: [], role: roleKey };
  const align = enumValue(ctx, input.align, ALIGN_VALUES, `${where}.align`, at);
  if (align) out.align = align as any;
  const list = normalizeList(ctx, input.list, where, at);
  if (list) out.list = list;
  for (const key of ["spaceBefore", "spaceAfter"] as const) {
    if (input[key] === undefined) continue;
    if (!isFiniteNumber(input[key]) || input[key] < 0) ctx.diag("VALUE_INVALID", `${where}.${key} must be a finite number greater than or equal to 0.`, at);
    else out[key] = input[key];
  }

  const runs: RunDef[] = [];
  if (input.parts !== undefined && !Array.isArray(input.parts)) {
    ctx.diag("VALUE_INVALID", `${where}.parts must be an array of strings, span(...), or inlineMath(...) values.`, at);
  } else if (Array.isArray(input.parts)) {
    for (let i = 0; i < input.parts.length; i++) {
      const part: unknown = input.parts[i];
      const partWhere = `${where}.parts[${i}]`;
      if (typeof part === "string") {
        runs.push({ text: part });
        continue;
      }
      const kind = brandOf(part);
      if (kind === "inlineMath" && isRecord(part)) {
        reportUnknown(ctx, part, ["latex"], partWhere, at);
        if (typeof part.latex !== "string") {
          ctx.diag("VALUE_INVALID", `${partWhere}.latex must be a string.`, at);
          continue;
        }
        runs.push({ kind: "formula", latex: part.latex, text: "" });
        continue;
      }
      if (kind === "span" && isRecord(part)) {
        reportUnknown(ctx, part, ["text", "font", "color", "italic", "underline"], partWhere, at);
        if (typeof part.text !== "string") {
          ctx.diag("VALUE_INVALID", `${partWhere}.text must be a string.`, at);
          continue;
        }
        const allowed: Record<string, unknown> = {};
        for (const key of ["font", "color", "italic", "underline"]) if (part[key] !== undefined) allowed[key] = part[key];
        const patch = parseLocalTextPatch(ctx, allowed, `${partWhere}.style`, at) as Record<string, unknown>;
        const mark = registerMark(ctx, patch, `${partWhere}.style`, at);
        runs.push({ text: part.text, ...(mark ? { marks: [mark] } : {}) });
        continue;
      }
      ctx.diag("DOC_INVALID", `${partWhere} is not a supported inline part. Use a string, span(...), or inlineMath(...).`, at);
    }
  }
  if (!runs.length) runs.push({ text: "" });
  out.runs = runs;
  return out;
}

function normalizeTextBody(
  ctx: AuthorThemeContext,
  content: unknown,
  baseDef: CompleteTypeStyle,
  baseKey: string,
  options: { align?: unknown; verticalAlign?: unknown; inset?: unknown; fit?: unknown },
  where: string,
  at: any,
): TextBodyDef {
  const body: TextBodyDef = { role: baseKey, paragraphs: [] };
  const align = enumValue(ctx, options.align, ALIGN_VALUES, `${where}.align`, at);
  if (align) body.align = align as any;
  const vertical = enumValue(ctx, options.verticalAlign, VERTICAL_VALUES, `${where}.verticalAlign`, at);
  if (vertical) body.verticalAlign = vertical as any;
  const fit = enumValue(ctx, options.fit, FIT_VALUES, `${where}.fit`, at);
  if (fit) body.fit = fit as any;
  if (options.inset !== undefined) {
    const inset = ctx.resolveInsets(options.inset, `${where}.inset`, "local", at);
    if (inset) body.inset = inset;
  }

  const paragraphs: ParagraphDef[] = [];
  const addString = (text: string): void => {
    for (const line of text.split("\n")) paragraphs.push({ runs: [{ text: line }] });
  };
  if (typeof content === "string") addString(content);
  else if (brandOf(content) === "paragraph" && isRecord(content)) paragraphs.push(normalizeParagraph(ctx, content, `${where}.paragraph[${paragraphs.length}]`, at, baseDef));
  else if (Array.isArray(content)) {
    for (let i = 0; i < content.length; i++) {
      const item: unknown = content[i];
      if (typeof item === "string") addString(item);
      else if (brandOf(item) === "paragraph" && isRecord(item)) paragraphs.push(normalizeParagraph(ctx, item, `${where}.paragraph[${paragraphs.length}]`, at, baseDef));
      else ctx.diag("DOC_INVALID", `${where}[${i}] must be a string or a paragraph(...) value.`, at);
    }
  } else if (content !== undefined) {
    ctx.diag("DOC_INVALID", `${where} must be a string, paragraph(...), or an array of strings and paragraphs.`, at);
  }
  if (!paragraphs.length) paragraphs.push({ runs: [{ text: "" }] });
  body.paragraphs = paragraphs;
  return body;
}

/* -------------------------------------------------------------------------- */
/* Geometry, shared node fields and paint                                     */
/* -------------------------------------------------------------------------- */

function normalizePathCommand(ctx: AuthorThemeContext, input: unknown, where: string, at: any): PathCommand | undefined {
  if (!isRecord(input)) {
    ctx.diag("VALUE_INVALID", `${where} must be a plain path command object.`, at);
    return undefined;
  }
  const type = input.type;
  if (type === "Z") {
    reportUnknown(ctx, input, ["type"], where, at);
    return { type: "Z" };
  }
  if (type === "M" || type === "L") {
    reportUnknown(ctx, input, ["type", "x", "y"], where, at);
    if (!isFiniteNumber(input.x) || !isFiniteNumber(input.y)) { ctx.diag("VALUE_INVALID", `${where} requires finite x and y.`, at); return undefined; }
    return { type, x: input.x, y: input.y };
  }
  if (type === "Q") {
    reportUnknown(ctx, input, ["type", "cx", "cy", "x", "y"], where, at);
    if (!["cx", "cy", "x", "y"].every((key) => isFiniteNumber(input[key]))) { ctx.diag("VALUE_INVALID", `${where} requires finite cx, cy, x, and y.`, at); return undefined; }
    return { type: "Q", cx: input.cx, cy: input.cy, x: input.x, y: input.y };
  }
  if (type === "C") {
    reportUnknown(ctx, input, ["type", "c1x", "c1y", "c2x", "c2y", "x", "y"], where, at);
    if (!["c1x", "c1y", "c2x", "c2y", "x", "y"].every((key) => isFiniteNumber(input[key]))) { ctx.diag("VALUE_INVALID", `${where} requires finite c1x, c1y, c2x, c2y, x, and y.`, at); return undefined; }
    return { type: "C", c1x: input.c1x, c1y: input.c1y, c2x: input.c2x, c2y: input.c2y, x: input.x, y: input.y };
  }
  ctx.diag("VALUE_INVALID", `${where}.type must be one of "M", "L", "Q", "C", or "Z".`, at);
  return undefined;
}

function normalizeGeometry(ctx: AuthorThemeContext, input: unknown, where: string, at: any): GeometryDef | undefined {
  if (!isRecord(input) || typeof input.kind !== "string") {
    ctx.diag("DOC_INVALID", `${where}.geometry must be a geometry object with a kind.`, at);
    return undefined;
  }
  if (input.kind === "rect" || input.kind === "ellipse") {
    reportUnknown(ctx, input, ["kind"], `${where}.geometry`, at);
    return { kind: input.kind };
  }
  if (input.kind === "roundRect") {
    reportUnknown(ctx, input, ["kind", "radius"], `${where}.geometry`, at);
    if (input.radius === undefined) return { kind: "roundRect", radius: 12 };
    const radius = ctx.resolveNumber(input.radius, "radius", `${where}.geometry.radius`, "local", at);
    return radius === undefined ? undefined : { kind: "roundRect", radius };
  }
  if (input.kind === "preset") {
    reportUnknown(ctx, input, ["kind", "name", "adjustments"], `${where}.geometry`, at);
    if (typeof input.name !== "string" || !isPresetShapeName(input.name)) {
      ctx.diag("DOC_INVALID", `${where}.geometry.name must be an official preset shape name.`, at);
      return undefined;
    }
    const def = PRESET_SHAPES[input.name];
    const adjustments: Record<string, number> = {};
    if (input.adjustments !== undefined) {
      if (!isRecord(input.adjustments)) {
        ctx.diag("VALUE_INVALID", `${where}.geometry.adjustments must be an object.`, at);
      } else {
        for (const [key, value] of Object.entries(input.adjustments)) {
          if (!def.adjustmentNames.includes(key)) {
            ctx.diag("DOC_INVALID", `${where}.geometry.adjustments.${key} is not supported by ${input.name}.`, at);
            continue;
          }
          if (!isFiniteNumber(value)) {
            ctx.diag("VALUE_INVALID", `${where}.geometry.adjustments.${key} must be a finite number.`, at);
            continue;
          }
          adjustments[key] = value;
        }
      }
    }
    const ordered: Record<string, number> = {};
    for (const key of def.adjustmentNames) if (adjustments[key] !== undefined) ordered[key] = adjustments[key]!;
    return { kind: "preset", name: input.name, ...(Object.keys(ordered).length ? { adjustments: ordered } : {}) };
  }
  if (input.kind === "line") {
    reportUnknown(ctx, input, ["kind", "flipH", "flipV"], `${where}.geometry`, at);
    const out: any = { kind: "line" };
    for (const key of ["flipH", "flipV"] as const) {
      if (input[key] === undefined) continue;
      if (typeof input[key] !== "boolean") { ctx.diag("VALUE_INVALID", `${where}.geometry.${key} must be a boolean.`, at); continue; }
      out[key] = input[key];
    }
    return out;
  }
  if (input.kind === "path") {
    reportUnknown(ctx, input, ["kind", "viewBox", "commands"], `${where}.geometry`, at);
    let ok = true;
    if (!isRecord(input.viewBox)) { ctx.diag("VALUE_INVALID", `${where}.geometry.viewBox must be an object with positive finite width and height.`, at); ok = false; }
    else {
      reportUnknown(ctx, input.viewBox, ["width", "height"], `${where}.geometry.viewBox`, at);
      if (!isFiniteNumber(input.viewBox.width) || !isFiniteNumber(input.viewBox.height) || input.viewBox.width <= 0 || input.viewBox.height <= 0) {
        ctx.diag("VALUE_INVALID", `${where}.geometry.viewBox must have positive finite width and height.`, at);
        ok = false;
      }
    }
    const commands: PathCommand[] = [];
    if (!Array.isArray(input.commands)) { ctx.diag("VALUE_INVALID", `${where}.geometry.commands must be an array.`, at); ok = false; }
    else for (let i = 0; i < input.commands.length; i++) {
      const command = normalizePathCommand(ctx, input.commands[i], `${where}.geometry.commands[${i}]`, at);
      if (!command) ok = false; else commands.push(command);
    }
    return ok ? { kind: "path", viewBox: { width: input.viewBox.width, height: input.viewBox.height }, commands } : undefined;
  }
  ctx.diag("DOC_INVALID", `${where}.geometry.kind is not supported: ${JSON.stringify(input.kind)}.`, at);
  return undefined;
}

function normalizeSurfaceAndExplicit(
  ctx: AuthorThemeContext,
  input: Record<string, any>,
  where: string,
  at: any,
  roundRect: boolean,
): { out: Record<string, any>; style?: ReturnType<AuthorThemeContext["resolveSurfaceStyle"]> } {
  const out: Record<string, any> = {};
  const style = input.style === undefined ? undefined : ctx.resolveSurfaceStyle(input.style, `${where}.style`, at);
  if (style) {
    if (style.fill !== undefined) out.fill = style.fill;
    if (style.stroke !== undefined) out.stroke = style.stroke;
    if (style.shadow !== undefined) out.shadow = style.shadow;
  }
  for (const key of ["fill", "stroke", "shadow"] as const) {
    if (input[key] === undefined) continue;
    if (key === "fill") {
      const value = ctx.normalizeFill(input.fill, `${where}.fill`, "local", at);
      if (value !== undefined) out.fill = value;
    } else if (key === "stroke") {
      const value = ctx.normalizeStroke(input.stroke, `${where}.stroke`, "local", at);
      if (value !== undefined) out.stroke = value;
    } else {
      const value = ctx.normalizeShadow(input.shadow, `${where}.shadow`, "local", at);
      if (value !== undefined) out.shadow = value;
    }
  }
  if (roundRect && style?.radius !== undefined) out.__styleRadius = style.radius;
  return { out, style };
}

function applyNodeIdsAndCommon(ctx: AuthorThemeContext, input: Record<string, any>, out: Record<string, any>, where: string, at: any): void {
  const id = validateId(ctx, input.id, where, at);
  if (id !== undefined) out.id = id;
  const frame = normalizeBox(ctx, input.box, where, at);
  if (frame) out.frame = frame;
  const opacity = validateOpacity(ctx, input.opacity, where, at);
  if (opacity !== undefined) out.opacity = opacity;
}

/* -------------------------------------------------------------------------- */
/* Leaf visual nodes                                                          */
/* -------------------------------------------------------------------------- */

function normalizeTextNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: any): ShapeNodeDef {
  reportUnknown(ctx, input, ["id", "motion", "opacity", "box", "text", "style", "align", "verticalAlign", "inset", "fit", ...TYPO_KEYS], where, at);
  const out: Record<string, any> = { kind: "shape", geometry: { kind: "rect" } };
  applyNodeIdsAndCommon(ctx, input, out, where, at);
  if (input.text === undefined) ctx.diag("VALUE_INVALID", `${where}.text is required for a text node.`, at);
  const base = resolveBodyBase(ctx, input.style, pickDefined(input, TYPO_KEYS), where, at);
  out.text = normalizeTextBody(ctx, input.text, base.def, base.key!, { align: input.align, verticalAlign: input.verticalAlign, inset: input.inset, fit: input.fit }, `${where}.text`, at);
  storeMotion(input, out);
  return out as ShapeNodeDef;
}

function normalizeShapeNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: any): ShapeNodeDef | undefined {
  reportUnknown(ctx, input, ["geometry", "box", "id", "motion", "opacity", "style", "fill", "stroke", "shadow", "radius", "text", "textStyle", "textColor", "textAlign", "verticalAlign", "inset", "fit"], where, at);
  const geometry = normalizeGeometry(ctx, input.geometry, where, at);
  if (!geometry) return undefined;
  const out: Record<string, any> = { kind: "shape", geometry };
  applyNodeIdsAndCommon(ctx, input, out, where, at);
  const { out: paint, style } = normalizeSurfaceAndExplicit(ctx, input, where, at, geometry.kind === "roundRect");
  for (const key of ["fill", "stroke", "shadow"]) if (paint[key] !== undefined) out[key] = paint[key];
  if ((input as Record<PropertyKey, unknown>)[ICON_MARK] === true && out.stroke === null) {
    ctx.diag("VALUE_INVALID", `${where}.stroke cannot be null for libraryIcon(...); omit stroke to use the neutral default.`, at);
  }
  if (geometry.kind === "roundRect") {
    let radius = geometry.radius;
    if (paint.__styleRadius !== undefined) radius = paint.__styleRadius;
    if (input.radius !== undefined) {
      const explicit = ctx.resolveNumber(input.radius, "radius", `${where}.radius`, "local", at);
      if (explicit !== undefined) radius = explicit;
    }
    geometry.radius = radius ?? 12;
  }
  const arrows = (input as Record<PropertyKey, unknown>)[LINE_ARROWS];
  if (geometry.kind === "line" && isRecord(arrows)) {
    const normalizedArrows: { startArrow?: string; endArrow?: string } = {};
    for (const key of ["startArrow", "endArrow"] as const) {
      if (arrows[key] === undefined) continue;
      if (typeof arrows[key] !== "string" || !ARROW_VALUES.has(arrows[key] as string)) {
        ctx.diag("VALUE_INVALID", `${where}.${key} must be one of "none", "triangle", "stealth", "diamond", or "oval".`, at);
        continue;
      }
      if (arrows[key] !== "none") normalizedArrows[key] = arrows[key] as string;
    }
    if (out.stroke && typeof out.stroke === "object") Object.assign(out.stroke, normalizedArrows);
  }
  if (input.text !== undefined) {
    const direct: Record<string, unknown> = {};
    if (input.textColor !== undefined) direct.color = input.textColor;
    const base = resolveBodyBase(ctx, input.textStyle, direct, `${where}.text`, at);
    out.text = normalizeTextBody(
      ctx, input.text, base.def, base.key!,
      {
        align: input.textAlign, verticalAlign: input.verticalAlign,
        inset: input.inset !== undefined ? input.inset : style?.padding, fit: input.fit,
      },
      `${where}.text`, at,
    );
  }
  storeMotion(input, out);
  return out as ShapeNodeDef;
}

function normalizeImageNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: any): ImageNodeDef | undefined {
  reportUnknown(ctx, input, ["id", "motion", "opacity", "src", "box", "fit", "crop", "alt", "radius", "stroke", "shadow"], where, at);
  if (typeof input.src !== "string" || !input.src.trim()) {
    ctx.diag("ASSET_MISSING", `${where}.src must be a non-empty project-relative image path.`, at);
    return undefined;
  }
  const out: Record<string, any> = { kind: "image", asset: input.src, fit: "cover" };
  applyNodeIdsAndCommon(ctx, input, out, where, at);
  if (input.fit !== undefined) {
    const fit = enumValue(ctx, input.fit, new Set(["cover", "contain"]), `${where}.fit`, at);
    if (fit) out.fit = fit;
  }
  if (typeof input.alt === "string") out.alt = input.alt;
  else if (input.alt !== undefined) ctx.diag("VALUE_INVALID", `${where}.alt must be a string.`, at);
  const crop = normalizeCrop(ctx, input.crop, where, at);
  if (crop) out.crop = crop;
  if (input.stroke !== undefined) {
    const stroke = ctx.normalizeStroke(input.stroke, `${where}.stroke`, "local", at);
    if (stroke !== undefined) out.border = stroke;
  }
  if (input.shadow !== undefined) {
    const shadow = ctx.normalizeShadow(input.shadow, `${where}.shadow`, "local", at);
    if (shadow !== undefined) out.shadow = shadow;
  }
  if (input.radius !== undefined) {
    const radius = ctx.resolveNumber(input.radius, "radius", `${where}.radius`, "local", at);
    if (radius !== undefined) out.mask = { kind: "roundRect", radius };
  }
  storeMotion(input, out);
  return out as ImageNodeDef;
}

function normalizeFormulaNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: any): FormulaNodeDef | undefined {
  reportUnknown(ctx, input, ["id", "opacity", "latex", "box", "fontSize", "color", "align", "motion"], where, at);
  if (input.motion !== undefined) ctx.diag("MOTION_TARGET_UNSUPPORTED", `${where} is a formula node; motion cannot target formula-bearing nodes.`, at);
  if (typeof input.latex !== "string") ctx.diag("VALUE_INVALID", `${where}.latex must be a string.`, at);
  const out: Record<string, any> = { kind: "formula", latex: typeof input.latex === "string" ? input.latex : "" };
  applyNodeIdsAndCommon(ctx, input, out, where, at);
  // Formula has no whole-object motion; any valid opacity remains supported.
  if (input.fontSize !== undefined) {
    if (!isFiniteNumber(input.fontSize) || input.fontSize < 8 || input.fontSize > 200) ctx.diag("VALUE_INVALID", `${where}.fontSize must be a finite number from 8 through 200.`, at);
    else out.fontSize = input.fontSize;
  }
  if (input.color !== undefined) {
    const color = ctx.resolveColor(input.color, `${where}.color`, "local", at);
    if (color !== undefined) out.color = color;
  }
  if (input.align !== undefined) {
    const align = enumValue(ctx, input.align, ALIGN_VALUES, `${where}.align`, at);
    if (align) out.align = align;
  }
  return out as FormulaNodeDef;
}

/* -------------------------------------------------------------------------- */
/* Tables                                                                     */
/* -------------------------------------------------------------------------- */

function normalizeTableCell(
  ctx: AuthorThemeContext,
  input: unknown,
  where: string,
  at: any,
  baseDef: CompleteTypeStyle,
): TableCellDef {
  if (!isRecord(input) || brandOf(input) !== "cell") {
    ctx.diag("DOC_INVALID", `${where} must be a cell(...) value.`, at);
    return { text: { paragraphs: [{ runs: [{ text: "" }] }] } };
  }
  reportUnknown(ctx, input, ["text", "style", "align", "verticalAlign", "fill", "colSpan", "rowSpan", "borders", "padding"], where, at);
  let role = completeRole(baseDef);
  if (input.style !== undefined) {
    const source = ctx.resolveTextStyleSource(input.style, `${where}.style`, at);
    if (source?.kind === "complete") role = completeRole(source.def);
    else if (source?.kind === "patch") role = applyRolePatch(role, source.patch);
  }
  const roleKey = ctx.registerRole(role);
  if (input.text === undefined) ctx.diag("DOC_INVALID", `${where}.text is required.`, at);
  const out: Record<string, any> = {
    text: normalizeTextBody(ctx, input.text, role, roleKey, { align: input.align, verticalAlign: input.verticalAlign }, `${where}.text`, at),
  };
  if (input.align !== undefined) {
    const align = enumValue(ctx, input.align, ALIGN_VALUES, `${where}.align`, at);
    if (align) { out.align = align; out.text.align = align; }
  }
  if (input.verticalAlign !== undefined) {
    const v = enumValue(ctx, input.verticalAlign, VERTICAL_VALUES, `${where}.verticalAlign`, at);
    if (v) out.text.verticalAlign = v;
  }
  for (const key of ["colSpan", "rowSpan"] as const) {
    if (input[key] === undefined) continue;
    if (!Number.isInteger(input[key]) || input[key] < 1) ctx.diag("VALUE_INVALID", `${where}.${key} must be a positive integer.`, at);
    else out[key] = input[key];
  }
  if (input.fill !== undefined) {
    const fill = ctx.normalizeFill(input.fill, `${where}.fill`, "local", at);
    if (fill !== undefined) out.fill = fill;
  }
  if (input.padding !== undefined) {
    const padding = ctx.resolveInsets(input.padding, `${where}.padding`, "local", at);
    if (padding) out.padding = padding;
  }
  if (input.borders !== undefined) {
    if (input.borders === null) out.borders = null;
    else if (!isRecord(input.borders)) ctx.diag("VALUE_INVALID", `${where}.borders must be an object of side strokes or null.`, at);
    else {
      reportUnknown(ctx, input.borders, ["top", "right", "bottom", "left"], `${where}.borders`, at);
      const borders: Record<string, any> = {};
      for (const side of ["top", "right", "bottom", "left"] as const) {
        if (input.borders[side] === undefined) continue;
        if (input.borders[side] === null) { borders[side] = null; continue; }
        const stroke = ctx.normalizeStroke(input.borders[side], `${where}.borders.${side}`, "local", at);
        if (stroke !== undefined && stroke !== null) borders[side] = stroke;
      }
      out.borders = borders;
    }
  }
  return out as TableCellDef;
}

function normalizeTableNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: any): TableNodeDef | undefined {
  reportUnknown(ctx, input, ["id", "motion", "box", "columns", "rows", "style", "headerRows", "rowHeights", "border", "opacity"], where, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: native tables do not support whole-object opacity.`, at);
  const style: NormalizedTableStyle = input.style === undefined ? neutralTableStyle() : (ctx.resolveTableStyle(input.style, `${where}.style`, at) ?? neutralTableStyle());
  const out: Record<string, any> = {
    kind: "table",
    headerFill: style.headerFill,
    bodyFill: style.bodyFill,
    stripeFill: style.stripeFill,
    stripeRows: style.stripeRows,
    padding: { ...style.cellPadding },
  };
  applyNodeIdsAndCommon(ctx, input, out, where, at);

  let columnsValid = true;
  const columns: TableColumnDef[] = [];
  if (!Array.isArray(input.columns) || input.columns.length === 0) {
    ctx.diag("VALUE_INVALID", `${where}.columns must be a non-empty array.`, at);
    columnsValid = false;
  } else {
    for (let i = 0; i < input.columns.length; i++) {
      const col: unknown = input.columns[i];
      const colWhere = `${where}.columns[${i}]`;
      if (isFiniteNumber(col)) {
        if (col <= 0) { ctx.diag("VALUE_INVALID", `${colWhere} must be a positive finite width.`, at); columnsValid = false; }
        else columns.push({ width: col });
      } else if (isRecord(col)) {
        reportUnknown(ctx, col, ["width", "align"], colWhere, at);
        const item: TableColumnDef = {};
        if (col.width !== undefined) {
          if (!isFiniteNumber(col.width) || col.width <= 0) { ctx.diag("VALUE_INVALID", `${colWhere}.width must be a positive finite number.`, at); columnsValid = false; }
          else item.width = col.width;
        }
        if (col.align !== undefined) {
          const align = enumValue(ctx, col.align, ALIGN_VALUES, `${colWhere}.align`, at);
          if (align) item.align = align as any;
        }
        columns.push(item);
      } else {
        ctx.diag("VALUE_INVALID", `${colWhere} must be a positive width or { width?, align? }.`, at);
        columnsValid = false;
      }
    }
  }
  out.columns = columns;
  void columnsValid;

  let headerRows = 1;
  if (input.headerRows !== undefined) {
    if (!Number.isInteger(input.headerRows) || input.headerRows < 0) ctx.diag("VALUE_INVALID", `${where}.headerRows must be an integer greater than or equal to 0.`, at);
    else { out.headerRows = input.headerRows; headerRows = input.headerRows; }
  }
  if (input.rowHeights !== undefined) {
    if (!Array.isArray(input.rowHeights)) ctx.diag("VALUE_INVALID", `${where}.rowHeights must be an array of non-negative finite numbers.`, at);
    else {
      const heights: number[] = [];
      let ok = true;
      for (let i = 0; i < input.rowHeights.length; i++) {
        if (!isFiniteNumber(input.rowHeights[i]) || input.rowHeights[i] < 0) { ctx.diag("VALUE_INVALID", `${where}.rowHeights[${i}] must be a finite number greater than or equal to 0.`, at); ok = false; }
        else heights.push(input.rowHeights[i]);
      }
      if (ok) out.rowHeights = heights;
    }
  }
  if (input.border !== undefined) {
    const border = ctx.normalizeStroke(input.border, `${where}.border`, "local", at);
    if (border !== undefined) out.border = border as TableBorderDef | null;
  } else out.border = style.border ? { ...style.border } : null;

  const headerDef = completeRole(ctx.theme.type[style.headerRoleKey] ?? neutralBaseline());
  const bodyDef = completeRole(ctx.theme.type[style.bodyRoleKey] ?? neutralBaseline());
  const rowInputs = Array.isArray(input.rows) ? input.rows : [];
  if (!Array.isArray(input.rows)) ctx.diag("VALUE_INVALID", `${where}.rows must be an array of cell rows.`, at);
  const effectiveHeaderRows = Math.min(rowInputs.length, headerRows);
  const rows: TableCellDef[][] = [];
  for (let ri = 0; ri < rowInputs.length; ri++) {
    const rowInput: unknown = rowInputs[ri];
    if (!Array.isArray(rowInput)) {
      ctx.diag("VALUE_INVALID", `${where}.rows[${ri}] must be an array of cell(...) values.`, at);
      rows.push([]);
      continue;
    }
    const cells: TableCellDef[] = [];
    const role = ri < effectiveHeaderRows ? headerDef : bodyDef;
    for (let ci = 0; ci < rowInput.length; ci++) {
      cells.push(normalizeTableCell(ctx, rowInput[ci], `${where}.rows[${ri}][${ci}]`, at, role));
    }
    rows.push(cells);
  }
  out.rows = rows;
  storeMotion(input, out);
  return out as TableNodeDef;
}

/* -------------------------------------------------------------------------- */
/* Charts                                                                     */
/* -------------------------------------------------------------------------- */

const CIRCULAR = new Set(["pie", "doughnut"]);
const HIERARCHY = new Set(["treemap", "sunburst"]);

function normalizeSeriesColor(ctx: AuthorThemeContext, value: unknown, where: string, at: any): string | undefined {
  return ctx.resolveColor(value, where, "local", at);
}

function normalizeClassicChart(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: any, chartStyle: NormalizedChartStyle | undefined): ChartNodeDef {
  const type = input.type;
  const allowed = ["id", "motion", "box", "type", "categories", "title", "showLegend", "legendPosition", "showDataLabels", "style", "yAxis", "series", "opacity"];
  if (type === "radar") allowed.push("radarStyle");
  reportUnknown(ctx, input, allowed, where, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: native charts do not support whole-object opacity.`, at);
  const out: Record<string, any> = { kind: "chart" };
  if (input.id !== undefined) { const id = validateId(ctx, input.id, where, at); if (id !== undefined) out.id = id; }
  const frame = normalizeBox(ctx, input.box, where, at);
  if (frame) out.frame = frame;
  const spec: Record<string, any> = {
    type,
    categories: Array.isArray(input.categories) ? [...input.categories] : (input.categories === undefined ? [] : input.categories),
  };
  if (input.categories !== undefined && !Array.isArray(input.categories)) ctx.diag("VALUE_INVALID", `${where}.categories must be an array of strings.`, at);
  for (const key of ["title", "showLegend", "legendPosition", "showDataLabels"]) if (input[key] !== undefined) spec[key] = input[key];
  if (type === "radar" && input.radarStyle !== undefined) spec.radarStyle = input.radarStyle;
  if (input.yAxis !== undefined) {
    if (!isRecord(input.yAxis)) ctx.diag("VALUE_INVALID", `${where}.yAxis must be a plain object.`, at);
    else {
      reportUnknown(ctx, input.yAxis, ["title", "min", "max", "numberFormat"], `${where}.yAxis`, at);
      spec.yAxis = { ...input.yAxis } as ChartYAxisDef;
    }
  }
  if (input.series !== undefined && !Array.isArray(input.series)) ctx.diag("VALUE_INVALID", `${where}.series must be an array of series objects.`, at);
  const palette = chartStyle?.palette;
  const series = Array.isArray(input.series) ? input.series : [];
  const normalizedSeries: any[] = [];
  for (let i = 0; i < series.length; i++) {
    const source: unknown = series[i];
    const sourceWhere = `${where}.series[${i}]`;
    if (!isRecord(source)) { ctx.diag("VALUE_INVALID", `${sourceWhere} must be a plain series object.`, at); continue; }
    const seriesAllowed = ["name", "values", "color"];
    if (type === "scatter" || type === "bubble") seriesAllowed.push("xValues");
    if (type === "bubble") seriesAllowed.push("sizeValues");
    if (type === "candlestick") seriesAllowed.push("openValues", "highValues", "lowValues");
    if (type === "combo") seriesAllowed.push("type");
    reportUnknown(ctx, source, seriesAllowed, sourceWhere, at);
    const normalized: Record<string, any> = {};
    for (const key of seriesAllowed) {
      if (source[key] === undefined) continue;
      if (key === "color") continue;
      normalized[key] = Array.isArray(source[key]) ? [...source[key]] : source[key];
    }
    if (source.color !== undefined) {
      const color = normalizeSeriesColor(ctx, source.color, `${sourceWhere}.color`, at);
      if (color !== undefined) normalized.color = color;
    }
    if (normalized.color === undefined && !CIRCULAR.has(type) && palette && palette.length) {
      normalized.color = palette[i % palette.length]!;
    }
    normalizedSeries.push(normalized);
  }
  spec.series = normalizedSeries;
  out.spec = spec as ChartSpecDef;
  if (chartStyle) out.__chartStyle = chartStyle;
  storeMotion(input, out);
  return out as ChartNodeDef;
}

function normalizeHierarchyNodes(ctx: AuthorThemeContext, nodes: unknown, where: string, at: any, parentPath: string): unknown {
  if (nodes === undefined || !Array.isArray(nodes)) return nodes;
  return nodes.map((input: unknown, index: number) => {
    const nodeWhere = `${where}[${index}]`;
    const path = parentPath ? `${parentPath}-${index}` : `n${index}`;
    if (!isRecord(input)) return input;
    reportUnknown(ctx, input, ["id", "name", "value", "color", "children"], nodeWhere, at);
    const out: Record<string, any> = {
      id: typeof input.id === "string" && input.id.trim().length > 0 ? input.id : path,
    };
    if (input.name !== undefined) out.name = input.name;
    if (input.value !== undefined) out.value = input.value;
    if (input.color !== undefined) {
      const color = ctx.resolveColor(input.color, `${nodeWhere}.color`, "local", at);
      if (color !== undefined) out.color = color;
    }
    if (input.children !== undefined) out.children = normalizeHierarchyNodes(ctx, input.children, `${nodeWhere}.children`, at, path);
    return out;
  });
}

function normalizeHierarchyChart(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: any, chartStyle: NormalizedChartStyle | undefined): ChartNodeDef {
  reportUnknown(ctx, input, ["id", "motion", "box", "type", "nodes", "name", "title", "style", "showLegend", "legendPosition", "showDataLabels", "labelContent", "levels", "opacity"], where, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: native charts do not support whole-object opacity.`, at);
  const out: Record<string, any> = { kind: "chart" };
  if (input.id !== undefined) { const id = validateId(ctx, input.id, where, at); if (id !== undefined) out.id = id; }
  const frame = normalizeBox(ctx, input.box, where, at);
  if (frame) out.frame = frame;
  const spec: Record<string, any> = { type: input.type, nodes: normalizeHierarchyNodes(ctx, input.nodes, `${where}.nodes`, at, "") };
  for (const key of ["name", "title", "showLegend", "legendPosition", "showDataLabels", "labelContent", "levels"]) if (input[key] !== undefined) spec[key] = input[key];
  out.spec = spec as ChartExSpecDef;
  if (chartStyle) out.__chartStyle = chartStyle;
  storeMotion(input, out);
  return out as ChartNodeDef;
}

function normalizeChartNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: any): ChartNodeDef {
  const chartStyle = input.style === undefined ? undefined : ctx.resolveChartStyle(input.style, `${where}.style`, at);
  return typeof input.type === "string" && HIERARCHY.has(input.type)
    ? normalizeHierarchyChart(ctx, input, where, at, chartStyle)
    : normalizeClassicChart(ctx, input, where, at, chartStyle);
}

/* -------------------------------------------------------------------------- */
/* Children, groups and layouts                                               */
/* -------------------------------------------------------------------------- */

interface RawChild {
  value: Record<string, any>;
  path: string;
}

function flattenChildren(ctx: AuthorThemeContext, value: unknown, path: string, at: any): RawChild[] {
  if (value === undefined || value === null || value === false) return [];
  if (Array.isArray(value)) {
    const out: RawChild[] = [];
    for (let i = 0; i < value.length; i++) out.push(...flattenChildren(ctx, value[i], `${path}[${i}]`, at));
    return out;
  }
  const kind = brandOf(value);
  if (isRecord(value) && kind !== undefined && NODE_KINDS.has(kind)) return [{ value, path }];
  ctx.diag("DOC_INVALID", `Invalid child at ${path}: expected an authoring node, an array of children, or false/null/undefined.`, at);
  return [];
}

function normalizeChildren(ctx: AuthorThemeContext, value: unknown, path: string, at: any): any[] {
  const out: any[] = [];
  for (const child of flattenChildren(ctx, value, path, at)) {
    const normalized = normalizeNode(ctx, child.value, child.path, at);
    if (normalized) out.push(normalized);
  }
  return out;
}

function unionFrames(frames: Rect[]): Rect | undefined {
  if (!frames.length) return undefined;
  const minX = Math.min(...frames.map((frame) => frame.x));
  const minY = Math.min(...frames.map((frame) => frame.y));
  const maxX = Math.max(...frames.map((frame) => frame.x + frame.width));
  const maxY = Math.max(...frames.map((frame) => frame.y + frame.height));
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

function declaredFrame(node: any): Rect | undefined {
  if (!isRecord(node)) return undefined;
  if (node.kind === "group") return node.frame ?? unionFrames((node.children ?? []).map(declaredFrame).filter(Boolean) as Rect[]);
  if (node.frame) return { ...node.frame };
  return undefined;
}

function containsNativeAlphaUnsupported(node: any): boolean {
  if (node.kind === "table" || node.kind === "chart" || node.kind === "formula") return true;
  if (Array.isArray(node.children)) return node.children.some(containsNativeAlphaUnsupported);
  return false;
}

function normalizeLayoutNode(ctx: AuthorThemeContext, input: Record<string, any>, kind: "stack" | "row" | "grid", where: string, at: any): any {
  const allowed = ["id", "motion", "opacity", "box", "align", "padding", "children", "gap", ...(kind === "grid" ? ["columns", "columnGap", "rowGap"] : [])];
  reportUnknown(ctx, input, allowed, where, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: layout containers are transparent authoring values and do not support opacity.`, at);
  if (input.motion !== undefined) ctx.diag("MOTION_TARGET_UNSUPPORTED", `${where}: layout containers are expanded before export and cannot be motion targets.`, at);
  const out: Record<string, any> = { kind };
  const id = validateId(ctx, input.id, where, at);
  if (id !== undefined) out.id = id;
  const frame = normalizeBox(ctx, input.box, where, at);
  if (frame) out.frame = frame;
  const align = enumValue(ctx, input.align, STACK_ALIGN_VALUES, `${where}.align`, at);
  if (align) out.align = align;
  if (input.padding !== undefined) {
    const padding = ctx.resolveInsets(input.padding, `${where}.padding`, "local", at);
    if (padding) out.padding = padding;
  }
  let gap: number | undefined;
  if (input.gap !== undefined) {
    gap = ctx.resolveNumber(input.gap, "spacing", `${where}.gap`, "local", at);
    if (gap !== undefined) out.gap = gap;
  }
  if (kind === "grid") {
    if (!Number.isInteger(input.columns) || input.columns <= 0) ctx.diag("VALUE_INVALID", `${where}.columns must be a positive integer.`, at);
    else out.columns = input.columns;
    if (input.columnGap !== undefined) {
      const value = ctx.resolveNumber(input.columnGap, "spacing", `${where}.columnGap`, "local", at);
      if (value !== undefined) out.columnGap = value;
    } else if (gap !== undefined) out.columnGap = gap;
    if (input.rowGap !== undefined) {
      const value = ctx.resolveNumber(input.rowGap, "spacing", `${where}.rowGap`, "local", at);
      if (value !== undefined) out.rowGap = value;
    } else if (gap !== undefined) out.rowGap = gap;
  }
  out.children = normalizeChildren(ctx, input.children, `${where}.children`, at);
  return out;
}

function normalizeGroupNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at: any): any {
  reportUnknown(ctx, input, ["id", "motion", "opacity", "box", "children"], where, at);
  const out: Record<string, any> = { kind: "group" };
  const id = validateId(ctx, input.id, where, at);
  if (id !== undefined) out.id = id;
  const opacity = validateOpacity(ctx, input.opacity, where, at);
  out.children = normalizeChildren(ctx, input.children, `${where}.children`, at);
  const explicit = normalizeBox(ctx, input.box, where, at);
  const frame = explicit ?? unionFrames(out.children.map(declaredFrame).filter(Boolean) as Rect[]);
  if (frame) out.frame = frame;
  if (input.opacity !== undefined) {
    if (out.children.some(containsNativeAlphaUnsupported)) {
      ctx.diag("OPACITY_UNSUPPORTED", `${where}: group opacity cannot be represented because the group contains a native table, chart, or formula.`, at);
    } else if (opacity !== undefined) out.opacity = opacity;
  }
  storeMotion(input, out);
  return out;
}

function normalizeNode(ctx: AuthorThemeContext, input: unknown, where: string, at: { pageId?: string; nodeId?: string }): any | undefined {
  const kind = brandOf(input);
  if (!isRecord(input) || kind === undefined || !NODE_KINDS.has(kind)) {
    ctx.diag("DOC_INVALID", `${where} is not an SDK-built authoring node. Use the constructors exported by @faslide/sdk.`, at);
    return undefined;
  }
  const nodeAt = { ...at, nodeId: validateId(ctx, input.id, where, at) ?? at.nodeId };
  switch (kind) {
    case "text": return normalizeTextNode(ctx, input, where, nodeAt);
    case "shape": return normalizeShapeNode(ctx, input, where, nodeAt);
    case "image": return normalizeImageNode(ctx, input, where, nodeAt);
    case "formula": return normalizeFormulaNode(ctx, input, where, nodeAt);
    case "table": return normalizeTableNode(ctx, input, where, nodeAt);
    case "chart": return normalizeChartNode(ctx, input, where, nodeAt);
    case "stack":
    case "row":
    case "grid": return normalizeLayoutNode(ctx, input, kind as "stack" | "row" | "grid", where, nodeAt);
    case "group": return normalizeGroupNode(ctx, input, where, nodeAt);
    default: return undefined;
  }
}

/* -------------------------------------------------------------------------- */
/* Background, motion strictness, IDs                                         */
/* -------------------------------------------------------------------------- */

function normalizeBackground(ctx: AuthorThemeContext, input: unknown, where: string, at: any): BackgroundDef | undefined {
  if (input === undefined) return undefined;
  if (input === null) { ctx.diag("VALUE_INVALID", `${where} cannot be null; use a solid color or background image.`, at); return undefined; }
  const ref = isRecord(input) && (input as Record<PropertyKey, unknown>).kind === "color";
  if (typeof input === "string" || ref) {
    const color = ctx.resolveColor(input, where, "local", at);
    return color ? { layers: [{ kind: "solid", color }] } : undefined;
  }
  if (!isRecord(input)) { ctx.diag("VALUE_INVALID", `${where} must be a color, gradient, or background image object.`, at); return undefined; }
  if (Object.prototype.hasOwnProperty.call(input, "image")) {
    reportUnknown(ctx, input, ["image", "fit", "crop", "opacity"], where, at);
    if (typeof input.image !== "string" || !input.image.trim()) { ctx.diag("VALUE_INVALID", `${where}.image must be a non-empty image path.`, at); return undefined; }
    const fit = input.fit === undefined ? "cover" : enumValue(ctx, input.fit, new Set(["cover", "contain"]), `${where}.fit`, at);
    if (!fit) return undefined;
    const crop = normalizeCrop(ctx, input.crop, where, at);
    let opacity: number | undefined;
    if (input.opacity !== undefined) {
      opacity = validateOpacity(ctx, input.opacity, where, at);
      if (opacity === undefined) return undefined;
    }
    return { layers: [{ kind: "image", asset: input.image, fit: fit as "cover" | "contain", ...(crop ? { crop } : {}), ...(opacity !== undefined ? { opacity } : {}) }] };
  }
  const fill = ctx.normalizeFill(input, where, "local", at);
  if (fill === undefined || fill === null) return undefined;
  if (fill.kind === "solid") return { layers: [{ kind: "solid", color: fill.color, ...(fill.opacity !== undefined ? { opacity: fill.opacity } : {}) }] };
  return { layers: [{ kind: "linearGradient", angle: fill.angle, stops: fill.stops.map((stop) => ({ ...stop })) }] };
}

function nodeHasFormula(node: any): boolean {
  if (node.kind === "formula") return true;
  if (node.kind === "shape") return !!node.text?.paragraphs.some((paragraph: any) => paragraph.runs.some((run: any) => run.kind === "formula"));
  if (node.kind === "table") return node.rows.some((row: any[]) => row.some((cell: any) => cell.text?.paragraphs.some((paragraph: any) => paragraph.runs.some((run: any) => run.kind === "formula"))));
  if (node.kind === "group" || node.kind === "stack" || node.kind === "row" || node.kind === "grid") return (node.children ?? []).some(nodeHasFormula);
  return false;
}

function assignIds(node: any, counter: { value: number }, pageId: string): void {
  if (!node.id) node.id = `${pageId}:n${counter.value++}`;
  if (Array.isArray(node.children)) for (const child of node.children) assignIds(child, counter, pageId);
}

function injectMotionAndStrip(
  ctx: AuthorThemeContext,
  node: any,
  pageId: string,
  insideGroup: boolean,
  animations: any[],
): void {
  const isLayout = node.kind === "stack" || node.kind === "row" || node.kind === "grid";
  if (node.__motion !== undefined) {
    const denied = isLayout || insideGroup || nodeHasFormula(node);
    if (denied) {
      let reason = "motion cannot target formula-bearing nodes";
      if (isLayout) reason = "layout containers are expanded before export and cannot be motion targets";
      else if (insideGroup) reason = "children inside a native group cannot receive individual motion; animate the group itself";
      ctx.diag("MOTION_TARGET_UNSUPPORTED", `Node ${JSON.stringify(node.id)}: ${reason}.`, { pageId, nodeId: node.id });
    } else {
      for (const raw of node.__motion) {
        if (isRecord(raw)) animations.push({ ...raw, target: node.id });
        else animations.push(raw);
      }
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      injectMotionAndStrip(ctx, child, pageId, insideGroup || node.kind === "group", animations);
    }
  }
}

function normalizeSize(input: unknown, ctx: AuthorThemeContext): { width: number; height: number } {
  if (input === undefined || input === "16:9") return { width: 1280, height: 720 };
  if (input === "4:3") return { width: 1024, height: 768 };
  if (isRecord(input)) {
    reportUnknown(ctx, input, ["width", "height"], "size");
    if (isFiniteNumber(input.width) && isFiniteNumber(input.height) && input.width > 0 && input.height > 0) return { width: input.width, height: input.height };
  }
  ctx.diag("DOC_INVALID", `size must be "16:9", "4:3", or { width, height } with positive finite values.`);
  return { width: 1280, height: 720 };
}

function normalizeAuthorDeckUnsafe(source: DeckSpec): NormalizeResult {
  const diagnostics: Diagnostic[] = [];
  if (!isRecord(source) || brandOf(source) !== "deck") {
    diagnostics.push(diagnostic("error", "DOC_INVALID", "compileDeck expects the value returned by defineDeck(...)."));
    return { doc: { schema: 1, meta: { title: "Untitled" }, size: { width: 1280, height: 720 }, theme: undefined as any, sections: [] } as DeckDoc, diagnostics };
  }
  const publicTheme = source.theme as any;
  if (!isThemeHandle(publicTheme)) {
    diagnostics.push(diagnostic("error", "THEME_INVALID", "defineDeck(...) requires a theme returned by defineTheme(...)."));
    return { doc: { schema: 1, meta: { title: "Untitled" }, size: { width: 1280, height: 720 }, theme: undefined as any, sections: [] } as DeckDoc, diagnostics };
  }
  const themeCtx = materializeTheme(publicTheme, diagnostics);
  const rootWhere = "deck";
  reportUnknown(themeCtx, source as unknown as Record<string, unknown>, ["title", "theme", "size", "language", "author", "subject", "fontEmbedding", "defaults", "sections"], rootWhere);
  const title = typeof source.title === "string" ? source.title.trim() : "";
  if (!title) themeCtx.diag("DOC_INVALID", "Deck title must be a non-empty string.");
  const size = normalizeSize(source.size, themeCtx);
  const meta: any = { title: title || "Untitled" };
  for (const key of ["language", "author", "subject"] as const) {
    if (source[key] === undefined) continue;
    if (typeof source[key] !== "string") themeCtx.diag("VALUE_INVALID", `deck.${key} must be a string.`);
    else meta[key] = source[key];
  }
  let fontEmbedding: "none" | "subset" | "full" = "subset";
  const rawEmbedding = (source as any).fontEmbedding;
  if (rawEmbedding !== undefined) {
    if (rawEmbedding !== "none" && rawEmbedding !== "subset" && rawEmbedding !== "full") themeCtx.diag("DOC_INVALID", `fontEmbedding must be "none", "subset", or "full".`);
    else fontEmbedding = rawEmbedding;
  }
  let defaults: { background?: BackgroundDef } | undefined;
  const rawDefaults = (source as any).defaults;
  if (rawDefaults !== undefined) {
    if (!isRecord(rawDefaults)) themeCtx.diag("VALUE_INVALID", "deck.defaults must be an object with an optional background.");
    else {
      reportUnknown(themeCtx, rawDefaults, ["background"], "defaults");
      if (rawDefaults.background !== undefined) {
        const background = normalizeBackground(themeCtx, rawDefaults.background, "defaults.background", {});
        if (background) defaults = { background };
      }
    }
  }
  const sections: SectionDoc[] = [];
  const rawSections = (source as any).sections;
  if (!Array.isArray(rawSections)) themeCtx.diag("DOC_INVALID", "deck.sections must be an array of section(...) values.");
  const sectionList = Array.isArray(rawSections) ? rawSections : [];
  for (let si = 0; si < sectionList.length; si++) {
    const sec: unknown = sectionList[si];
    if (!isRecord(sec) || brandOf(sec) !== "section") {
      themeCtx.diag("DOC_INVALID", `sections[${si}] must be a section(...) value.`);
      continue;
    }
    reportUnknown(themeCtx, sec, ["id", "title", "background", "slides"], `sections[${si}]`);
    let sid = `section-${si + 1}`;
    if (sec.id !== undefined) {
      if (typeof sec.id !== "string") themeCtx.diag("VALUE_INVALID", `sections[${si}].id must be a string.`, { pageId: sid });
      else if (sec.id) sid = sec.id;
    }
    const section: any = { id: sid, ...(typeof sec.title === "string" && sec.title ? { title: sec.title } : {}), slides: [] };
    if (sec.title !== undefined && typeof sec.title !== "string") themeCtx.diag("VALUE_INVALID", `sections[${si}].title must be a string.`, { pageId: sid });
    if (sec.background !== undefined) {
      const bg = normalizeBackground(themeCtx, sec.background, `sections[${si}].background`, { pageId: sid });
      if (bg) section.background = bg;
    }
    if (!Array.isArray(sec.slides)) themeCtx.diag("DOC_INVALID", `sections[${sid}].slides must be an array of slide(...) values.`, { pageId: sid });
    const slideList = Array.isArray(sec.slides) ? sec.slides : [];
    for (let pi = 0; pi < slideList.length; pi++) {
      const rawSlide: unknown = slideList[pi];
      if (!isRecord(rawSlide) || brandOf(rawSlide) !== "slide") {
        themeCtx.diag("DOC_INVALID", `sections[${sid}].slides[${pi}] must be a slide(...) value.`, { pageId: sid });
        continue;
      }
      let pageId = `${sid}-slide-${pi + 1}`;
      if (rawSlide.id !== undefined) {
        if (typeof rawSlide.id !== "string") themeCtx.diag("VALUE_INVALID", `slides[${pageId}].id must be a string.`, { pageId });
        else if (rawSlide.id) pageId = rawSlide.id;
      }
      const pageAt = { pageId };
      const slideWhere = `slides[${pageId}]`;
      reportUnknown(themeCtx, rawSlide, ["id", "background", "notes", "transition", "children"], slideWhere, pageAt);
      const normalizedSlide: any = { id: pageId, nodes: [], __animations: [] };
      if (rawSlide.background !== undefined) {
        const bg = normalizeBackground(themeCtx, rawSlide.background, `${slideWhere}.background`, pageAt);
        if (bg) normalizedSlide.background = bg;
      }
      if (rawSlide.notes !== undefined) {
        if (typeof rawSlide.notes !== "string") themeCtx.diag("VALUE_INVALID", `${slideWhere}.notes must be a string.`, pageAt);
        else if (rawSlide.notes) normalizedSlide.notes = rawSlide.notes;
      }
      if (rawSlide.transition !== undefined) {
        if (typeof rawSlide.transition === "string" && TRANSITIONS.has(rawSlide.transition)) normalizedSlide.transition = rawSlide.transition as SlideTransitionType;
        else themeCtx.diag("TRANSITION_UNSUPPORTED", `${slideWhere}.transition is not supported; use one of fade, push, wipe, cover, dissolve, or zoom.`, pageAt);
      }
      const nodes = normalizeChildren(themeCtx, rawSlide.children, `${slideWhere}.children`, pageAt);
      const counter = { value: 0 };
      for (const node of nodes) assignIds(node, counter, pageId);
      const animations: any[] = [];
      for (const node of nodes) injectMotionAndStrip(themeCtx, node, pageId, false, animations);
      for (const node of nodes) stripMotion(node);
      normalizedSlide.__animations = animations;
      normalizedSlide.nodes = nodes;
      section.slides.push(normalizedSlide);
    }
    sections.push(section);
  }
  const doc: any = { schema: 1, meta, size, theme: themeCtx.theme, fontEmbedding, ...(defaults ? { defaults } : {}), sections };
  return { doc: doc as DeckDoc, diagnostics, themeCtx };
}

/** Normalize an authoring DeckSpec once into the internal DeckDoc consumed by layout and export. */
export function normalizeAuthorDeck(source: DeckSpec): NormalizeResult {
  try {
    return normalizeAuthorDeckUnsafe(source);
  } catch (error) {
    return {
      doc: { schema: 1, meta: { title: "Untitled" }, size: { width: 1280, height: 720 }, theme: undefined as any, sections: [] } as DeckDoc,
      diagnostics: [diagnostic("error", "DOC_INVALID", `Authoring input could not be normalized: ${error instanceof Error ? error.message : String(error)}`)],
    };
  }
}
