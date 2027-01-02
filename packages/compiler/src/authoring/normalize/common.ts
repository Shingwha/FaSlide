import { isValidFrame, type FrameRule, type Rect } from "@faslide/contracts";
import { applyRolePatch, neutralBaseline, type AuthorThemeContext, type CompleteTypeStyle } from "../theme";
import { reportUnknownKeys, type StyleLocation } from "../context";

export type PlacementContext = "slide" | "container" | "group";

export const NODE_KINDS = new Set(["text", "shape", "picture", "equation", "table", "chart", "group", "container"]);
export const ALIGN_VALUES = new Set(["left", "center", "right"]);
export const VERTICAL_VALUES = new Set(["top", "middle", "bottom"]);
export const FIT_VALUES = new Set(["none", "shapeToFitText"]);
export const ARROW_VALUES = new Set(["none", "triangle", "stealth", "diamond", "oval"]);

export function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function kindOf(value: unknown): string | undefined {
  return isRecord(value) && typeof value.kind === "string" ? value.kind : undefined;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function reportUnknown(
  ctx: AuthorThemeContext,
  value: Record<string, unknown>,
  allowed: readonly string[] | ReadonlySet<string>,
  where: string,
  at?: StyleLocation,
): void {
  reportUnknownKeys(ctx, value, allowed, where, at);
}

export function validateId(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length === 0) {
    ctx.diag("VALUE_INVALID", `${where}.id must be a non-empty string when provided.`, at, `${where}.id`, { received: value, expected: "a non-empty string" });
    return undefined;
  }
  return value;
}

export function validateOpacity(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): number | undefined {
  if (value === undefined) return undefined;
  if (!isFiniteNumber(value) || value < 0 || value > 1) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be a finite number between 0 and 1.`, at, `${where}.opacity`, { received: value, expected: "a number in [0, 1]" });
    return undefined;
  }
  return value;
}

export function enumValue(ctx: AuthorThemeContext, value: unknown, allowed: ReadonlySet<string>, where: string, at?: StyleLocation): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string" && allowed.has(value)) return value;
  ctx.diag("VALUE_INVALID", `${where} must be one of ${[...allowed].map((item) => JSON.stringify(item)).join(", ")}.`, at, where, {
    received: value,
    expected: [...allowed].map((item) => JSON.stringify(item)).join(" | "),
  });
  return undefined;
}

function frameTuple(value: unknown): [number, number, number, number] | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined;
  const tuple = value as unknown[];
  if (!tuple.every(isFiniteNumber)) return undefined;
  return tuple as [number, number, number, number];
}

function normalizeRect(ctx: AuthorThemeContext, input: unknown, where: string, at?: StyleLocation, rule: FrameRule = "box"): Rect | undefined {
  const tuple = frameTuple(input);
  if (tuple) {
    const frame: Rect = { x: tuple[0], y: tuple[1], width: tuple[2], height: tuple[3] };
    if (!isValidFrame(frame, rule)) {
      ctx.diag("VALUE_INVALID", rule === "line"
        ? `${where}.width and ${where}.height must be non-negative, and at least one must be positive.`
        : `${where}.width and ${where}.height must be positive finite numbers.`, at, where, { received: input, expected: rule === "line" ? "a line frame with non-negative extents" : "a box frame with positive width and height" });
      return undefined;
    }
    return frame;
  }
  if (!isRecord(input)) {
    ctx.diag("VALUE_INVALID", `${where} must be a frame tuple [x, y, width, height] or { left, top, width, height }.`, at, where, { received: input });
    return undefined;
  }
  reportUnknown(ctx, input, ["left", "top", "width", "height"], where, at);
  if (!["left", "top", "width", "height"].every((key) => isFiniteNumber(input[key]))) {
    ctx.diag("VALUE_INVALID", `${where} must provide finite left, top, width, and height.`, at, where, { received: input });
    return undefined;
  }
  const frame: Rect = { x: input.left, y: input.top, width: input.width, height: input.height };
  if (!isValidFrame(frame, rule)) {
    ctx.diag("VALUE_INVALID", rule === "line"
      ? `${where}.width and ${where}.height must be non-negative, and at least one must be positive.`
      : `${where}.width and ${where}.height must be positive finite numbers.`, at, where, { received: input });
    return undefined;
  }
  return frame;
}

export function normalizeCrop(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): { left: number; top: number; right: number; bottom: number } | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be an object.`, at, where, { received: value });
    return undefined;
  }
  reportUnknown(ctx, value, ["left", "top", "right", "bottom"], where, at);
  const out = { left: 0, top: 0, right: 0, bottom: 0 };
  for (const side of ["left", "top", "right", "bottom"] as const) {
    if (value[side] === undefined) continue;
    if (!isFiniteNumber(value[side]) || value[side] < 0 || value[side] > 1) {
      ctx.diag("VALUE_INVALID", `${where}.${side} must be a finite number between 0 and 1.`, at, `${where}.${side}`, { received: value[side], expected: "number from 0 to 1" });
      return undefined;
    }
    out[side] = value[side];
  }
  return out;
}

export function frameFromNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: StyleLocation, rule: FrameRule = "box"): Rect | undefined {
  const hasFrame = input.frame !== undefined;
  const hasSize = input.size !== undefined;
  if (hasFrame && hasSize) {
    ctx.diag("VALUE_INVALID", `${where}: provide either frame or size, not both.`, at, where, {
      received: { frame: input.frame, size: input.size },
      hint: "Use frame on slides and groups; use size only for direct Container children.",
    });
    return undefined;
  }
  if (hasFrame) return normalizeRect(ctx, input.frame, `${where}.frame`, at, rule);
  if (input.size !== undefined) {
    let width: unknown;
    let height: unknown;
    if (Array.isArray(input.size) && input.size.length === 2) {
      [width, height] = input.size as [unknown, unknown];
    } else if (isRecord(input.size)) {
      reportUnknown(ctx, input.size, ["width", "height"], `${where}.size`, at);
      width = input.size.width;
      height = input.size.height;
    } else {
      ctx.diag("VALUE_INVALID", `${where}.size must be [width, height] or { width, height }.`, at, `${where}.size`, { received: input.size });
      return undefined;
    }
    if (!isFiniteNumber(width) || !isFiniteNumber(height)) {
      ctx.diag("VALUE_INVALID", `${where}.size must provide finite width and height.`, at, `${where}.size`, { received: input.size });
      return undefined;
    }
    if (width <= 0 || height <= 0) {
      ctx.diag("VALUE_INVALID", `${where}.size.width and ${where}.size.height must be positive finite numbers.`, at, `${where}.size`, { received: input.size });
      return undefined;
    }
    return { x: 0, y: 0, width, height };
  }
  return undefined;
}

export function validateGeometryContext(ctx: AuthorThemeContext, input: Record<string, any>, context: PlacementContext, where: string, at?: StyleLocation): void {
  const hasFrame = input.frame !== undefined;
  const hasSize = input.size !== undefined;
  if (context === "container" && hasFrame) {
    ctx.diag("DOC_INVALID", `${where}: frame is not valid for Container children; use size.`, at, where);
  }
  if (context === "group" && hasSize) {
    ctx.diag("DOC_INVALID", `${where}: size is not valid for Group children; use frame or box with group-local coordinates.`, at, where);
  }
  if (context === "slide" && hasSize) {
    ctx.diag("DOC_INVALID", `${where}: size is only valid for Container children; use frame here.`, at, where);
  }
}

export function storeAnimations(input: Record<string, any>, out: Record<string, any>): void {
  if (input.animation === undefined) return;
  const values = Array.isArray(input.animation) ? input.animation : [input.animation];
  out.animations = values.map((item) => isRecord(item) ? { ...item } : item);
}

export function resolveBodyBase(ctx: AuthorThemeContext, styleValue: unknown, where: string, at?: StyleLocation): { def: CompleteTypeStyle; key: string } {
  let def = neutralBaseline();
  if (styleValue !== undefined) {
    const patch = ctx.resolveTextStyle(styleValue, `${where}.textStyle`, at);
    if (patch) def = applyRolePatch(def, patch);
  }
  return { def, key: ctx.registerRole(def) };
}
