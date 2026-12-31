import { isValidFrame, type FrameRule, type Rect } from "@faslide/contracts";
import { applyRolePatch, neutralBaseline, type AuthorThemeContext, type CompleteTypeStyle } from "../theme";

export type PlacementContext = "slide" | "container" | "group";

export const NODE_KINDS = new Set(["shape", "picture", "equation", "table", "chart", "group", "container"]);
export const ALIGN_VALUES = new Set(["start", "center", "end", "justify"]);
export const VERTICAL_VALUES = new Set(["top", "middle", "bottom"]);
export const FIT_VALUES = new Set(["none", "shapeToFitText", "textToFitShape"]);
export const ARROW_VALUES = new Set(["none", "triangle", "stealth", "diamond", "oval"]);
export const TRANSITIONS = new Set(["fade", "push", "wipe", "cover", "dissolve", "zoom"]);

export function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function kindOf(value: unknown): string | undefined {
  return isRecord(value) && typeof value.kind === "string" ? value.kind : undefined;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function reportUnknown(ctx: AuthorThemeContext, value: Record<string, unknown>, allowed: readonly string[] | ReadonlySet<string>, where: string, at?: { pageId?: string; nodeId?: string }): void {
  const allow = allowed instanceof Set ? allowed : new Set(allowed);
  for (const key of Object.keys(value)) {
    if (!allow.has(key)) {
      ctx.diag("UNKNOWN_OPTION", `Unknown option "${key}" in ${where}. Supported options: ${[...allow].join(", ")}.`, { ...(at ?? {}) });
    }
  }
}

export function validateId(ctx: AuthorThemeContext, value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length === 0) {
    ctx.diag("VALUE_INVALID", `${where}.id must be a non-empty string when provided.`, at);
    return undefined;
  }
  return value;
}

export function validateOpacity(ctx: AuthorThemeContext, value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): number | undefined {
  if (value === undefined) return undefined;
  if (!isFiniteNumber(value) || value < 0 || value > 1) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be a finite number between 0 and 1.`, at);
    return undefined;
  }
  return value;
}

export function enumValue(ctx: AuthorThemeContext, value: unknown, allowed: ReadonlySet<string>, where: string, at?: { pageId?: string; nodeId?: string }): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string" && allowed.has(value)) return value;
  ctx.diag("VALUE_INVALID", `${where} must be one of ${[...allowed].map((item) => JSON.stringify(item)).join(", ")}.`, at);
  return undefined;
}

function normalizeRect(ctx: AuthorThemeContext, input: unknown, where: string, at?: { pageId?: string; nodeId?: string }, rule: FrameRule = "box"): Rect | undefined {
  if (!isRecord(input)) {
    ctx.diag("VALUE_INVALID", `${where} must be a frame object.`, at);
    return undefined;
  }
  reportUnknown(ctx, input, ["left", "top", "width", "height"], where, at);
  if (!["left", "top", "width", "height"].every((key) => isFiniteNumber(input[key]))) {
    ctx.diag("VALUE_INVALID", `${where} must provide finite left, top, width, and height.`, at);
    return undefined;
  }
  const frame: Rect = { x: input.left, y: input.top, width: input.width, height: input.height };
  if (!isValidFrame(frame, rule)) {
    ctx.diag("VALUE_INVALID", rule === "line"
      ? `${where}.width and ${where}.height must be non-negative, and at least one must be positive.`
      : `${where}.width and ${where}.height must be positive finite numbers.`, at);
    return undefined;
  }
  return frame;
}

export function normalizeCrop(ctx: AuthorThemeContext, value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): { left: number; top: number; right: number; bottom: number } | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be an object.`, at);
    return undefined;
  }
  reportUnknown(ctx, value, ["left", "top", "right", "bottom"], where, at);
  const out = { left: 0, top: 0, right: 0, bottom: 0 };
  for (const side of ["left", "top", "right", "bottom"] as const) {
    if (value[side] === undefined) continue;
    if (!isFiniteNumber(value[side]) || value[side] < 0) {
      ctx.diag("VALUE_INVALID", `${where}.${side} must be a non-negative finite number.`, at);
      return undefined;
    }
    out[side] = value[side];
  }
  return out;
}

export function frameFromNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }, rule: FrameRule = "box"): Rect | undefined {
  if (input.frame !== undefined) return normalizeRect(ctx, input.frame, `${where}.frame`, at, rule);
  if (input.size !== undefined) {
    if (!isRecord(input.size)) {
      ctx.diag("VALUE_INVALID", `${where}.size must be an object.`, at);
      return undefined;
    }
    reportUnknown(ctx, input.size, ["width", "height"], `${where}.size`, at);
    if (!isFiniteNumber(input.size.width) || !isFiniteNumber(input.size.height)) {
      ctx.diag("VALUE_INVALID", `${where}.size must provide finite width and height.`, at);
      return undefined;
    }
    if (input.size.width <= 0 || input.size.height <= 0) {
      ctx.diag("VALUE_INVALID", `${where}.size.width and ${where}.size.height must be positive finite numbers.`, at);
      return undefined;
    }
    return { x: 0, y: 0, width: input.size.width, height: input.size.height };
  }
  return undefined;
}

export function validateGeometryContext(ctx: AuthorThemeContext, input: Record<string, any>, context: PlacementContext, where: string, at?: { pageId?: string; nodeId?: string }): void {
  const hasFrame = input.frame !== undefined;
  const hasSize = input.size !== undefined;
  if (hasFrame && hasSize) {
    ctx.diag("VALUE_INVALID", `${where}: provide either frame or size, not both.`, at);
  }
  if (context === "container" && hasFrame) {
    ctx.diag("DOC_INVALID", `${where}: frame is not valid for Container children; use size.`, at);
  }
  if (context === "group" && hasSize) {
    ctx.diag("DOC_INVALID", `${where}: size is not valid for Group children; use frame or box with group-local coordinates.`, at);
  }
  if (context === "slide" && hasSize) {
    ctx.diag("DOC_INVALID", `${where}: size is only valid for Container children; use frame or box here.`, at);
  }
}

export function storeAnimations(input: Record<string, any>, out: Record<string, any>): void {
  if (input.animation === undefined) return;
  const values = Array.isArray(input.animation) ? input.animation : [input.animation];
  out.animations = values.map((item) => isRecord(item) ? { ...item } : item);
}

export function resolveBodyBase(ctx: AuthorThemeContext, styleValue: unknown, where: string, at?: { pageId?: string; nodeId?: string }): { def: CompleteTypeStyle; key: string } {
  let def = neutralBaseline();
  if (styleValue !== undefined) {
    const patch = ctx.resolveTextStyle(styleValue, `${where}.style`, at);
    if (patch) def = applyRolePatch(def, patch);
  }
  return { def, key: ctx.registerRole(def) };
}

