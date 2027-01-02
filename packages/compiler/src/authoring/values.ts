import { isPatternPreset, isValidDasharray } from "@faslide/contracts";
import type { GlowDef, PaintDef, ResolvedStroke, ShadowTokenDef } from "@faslide/ir";

import {
  SHADOW_KEYS,
  isFiniteNumber,
  isRecord,
  refInfo,
  reportUnknownKeys,
  resolveColorIn,
  resolveNumberIn,
  type AuthorThemeContext,
  type CompleteTypeStyle,
  type NormalizedChartStyle,
  type NormalizedShapeStyle,
  type NormalizedTableStyle,
  type StyleLocation,
  type TextStylePatch,
  type ValueMode,
} from "./context";

function parseGradientStops(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): Array<{ position: number; color: string; opacity?: number }> | undefined {
  if (!Array.isArray(value) || value.length < 2) {
    ctx.diag("VALUE_INVALID", `${where} requires at least two gradient stops.`, at, where);
    return undefined;
  }
  const stops: Array<{ position: number; color: string; opacity?: number }> = [];
  for (let index = 0; index < value.length; index++) {
    const stop = value[index];
    if (!isRecord(stop)) {
      ctx.diag("VALUE_INVALID", `${where}[${index}] must be an object.`, at, where);
      return undefined;
    }
    reportUnknownKeys(ctx, stop, ["position", "color", "opacity"], `${where}[${index}]`, at);
    if (!isFiniteNumber(stop.position) || stop.position < 0 || stop.position > 1) {
      ctx.diag("VALUE_INVALID", `${where}[${index}].position must be between 0 and 1.`, at, where);
      return undefined;
    }
    const color = resolveColorIn(ctx, stop.color, `${where}[${index}].color`, mode, at);
    if (!color) return undefined;
    if (stop.opacity !== undefined && (!isFiniteNumber(stop.opacity) || stop.opacity < 0 || stop.opacity > 1)) {
      ctx.diag("VALUE_INVALID", `${where}[${index}].opacity must be between 0 and 1.`, at, where);
      return undefined;
    }
    stops.push({ position: stop.position, color, ...(stop.opacity !== undefined ? { opacity: stop.opacity } : {}) });
  }
  return stops;
}

export function normalizeFillIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): PaintDef | null | undefined {
  if (value === "none") return null;
  if (value === undefined) return undefined;
  if (typeof value === "string" || refInfo(value)) {
    const color = resolveColorIn(ctx, value, where, mode, at);
    return color ? { kind: "solid", color } : undefined;
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a color, gradient, pattern, solid fill, or "none".`, at, where);
    return undefined;
  }
  if (value.kind === "linearGradient") {
    reportUnknownKeys(ctx, value, ["kind", "angle", "stops"], where, at);
    if (!isFiniteNumber(value.angle)) {
      ctx.diag("VALUE_INVALID", `${where} requires a finite angle.`, at, where);
      return undefined;
    }
    const stops = parseGradientStops(ctx, value.stops, `${where}.stops`, mode, at);
    return stops ? { kind: "linearGradient", angle: value.angle, stops } : undefined;
  }
  if (value.kind === "radialGradient") {
    reportUnknownKeys(ctx, value, ["kind", "stops", "focus"], where, at);
    const stops = parseGradientStops(ctx, value.stops, `${where}.stops`, mode, at);
    if (!stops) return undefined;
    if (value.focus === undefined) return { kind: "radialGradient", stops };
    if (!isRecord(value.focus) || !isFiniteNumber(value.focus.x) || !isFiniteNumber(value.focus.y) || value.focus.x < 0 || value.focus.x > 1 || value.focus.y < 0 || value.focus.y > 1) {
      ctx.diag("VALUE_INVALID", `${where}.focus must provide x and y between 0 and 1.`, at, where);
      return undefined;
    }
    return { kind: "radialGradient", stops, focus: { x: value.focus.x, y: value.focus.y } };
  }
  if (value.kind === "pattern") {
    reportUnknownKeys(ctx, value, ["kind", "pattern", "foreground", "background"], where, at);
    if (typeof value.pattern !== "string" || !isPatternPreset(value.pattern)) {
      ctx.diag("VALUE_INVALID", `${where}.pattern is not a supported preset pattern.`, at, where);
      return undefined;
    }
    const foreground = resolveColorIn(ctx, value.foreground, `${where}.foreground`, mode, at);
    const background = resolveColorIn(ctx, value.background, `${where}.background`, mode, at);
    if (!foreground || !background) return undefined;
    return { kind: "pattern", pattern: value.pattern, foreground, background };
  }
  reportUnknownKeys(ctx, value, ["color", "opacity"], where, at);
  const color = resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (!color) return undefined;
  if (value.opacity !== undefined && (!isFiniteNumber(value.opacity) || value.opacity < 0 || value.opacity > 1)) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be between 0 and 1.`, at, where);
    return undefined;
  }
  return { kind: "solid", color, ...(value.opacity !== undefined ? { opacity: value.opacity } : {}) };
}

export function normalizeStrokeIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): ResolvedStroke | null | undefined {
  if (value === "none") return null;
  if (value === undefined) return undefined;
  if (typeof value === "string" || refInfo(value)) {
    const color = resolveColorIn(ctx, value, where, mode, at);
    return color ? { color, width: 1, dash: "solid" } : undefined;
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a color, stroke descriptor, or "none".`, at, where);
    return undefined;
  }
  reportUnknownKeys(ctx, value, ["color", "width", "dasharray", "opacity", "linecap", "linejoin"], where, at);
  const color = resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (!color) return undefined;
  const width = value.width === undefined ? 1 : resolveNumberIn(ctx, value.width, "strokeWidths", `${where}.width`, mode, at);
  if (width === undefined) return undefined;
  if (value.opacity !== undefined && (!isFiniteNumber(value.opacity) || value.opacity < 0 || value.opacity > 1)) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be between 0 and 1.`, at, where);
    return undefined;
  }
  if (value.dasharray !== undefined && (typeof value.dasharray !== "string" || !isValidDasharray(value.dasharray))) {
    ctx.diag("VALUE_INVALID", `${where}.dasharray must be an OOXML preset or numeric dash/gap lengths such as "8 5".`, at, where);
    return undefined;
  }
  if (value.linecap !== undefined && value.linecap !== "butt" && value.linecap !== "round" && value.linecap !== "square") {
    ctx.diag("VALUE_INVALID", `${where}.linecap must be butt, round, or square.`, at, where);
    return undefined;
  }
  if (value.linejoin !== undefined && value.linejoin !== "miter" && value.linejoin !== "round" && value.linejoin !== "bevel") {
    ctx.diag("VALUE_INVALID", `${where}.linejoin must be miter, round, or bevel.`, at, where);
    return undefined;
  }
  return {
    color,
    width,
    dash: value.dasharray && value.dasharray.trim() !== "none" ? "dash" : "solid",
    ...(value.dasharray !== undefined ? { dasharray: value.dasharray } : {}),
    ...(value.opacity !== undefined ? { opacity: value.opacity } : {}),
    ...(value.linecap !== undefined ? { linecap: value.linecap } : {}),
    ...(value.linejoin !== undefined ? { linejoin: value.linejoin } : {}),
  };
}

export function normalizeShadowIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): ShadowTokenDef | null | undefined {
  if (value === "none") return null;
  if (value === undefined) return undefined;
  const ref = refInfo(value);
  if (ref || (typeof value === "string" && mode === "theme")) {
    const name = ref ? ref.key : value as string;
    if (ref && (ref.themeId !== ctx.definition.id || ref.group !== "shadows")) {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme shadow reference.`, at, where);
      return undefined;
    }
    const shadow = ctx.theme.shadows[name];
    if (!shadow) {
      ctx.diag("THEME_UNKNOWN_SHADOW", `${where} references unknown shadow ${JSON.stringify(name)}.`, at, where);
      return undefined;
    }
    return { ...shadow };
  }
  if (!isRecord(value)) {
    const hint = typeof value === "string" && mode === "local"
      ? ` String shadow tokens are only valid inside defineTheme(...); use theme.shadows.${value} outside defineTheme(...).`
      : "";
    ctx.diag("VALUE_INVALID", `${where} must be a shadow descriptor, shadow reference, or "none".${hint}`, at, where);
    return undefined;
  }
  reportUnknownKeys(ctx, value, SHADOW_KEYS, where, at);
  const color = resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (!color) return undefined;
  if (!isFiniteNumber(value.blur) || value.blur < 0) {
    ctx.diag("VALUE_INVALID", `${where}.blur must be a non-negative finite number.`, at, where);
    return undefined;
  }
  const offsetX = value.offsetX === undefined ? 0 : value.offsetX;
  const offsetY = value.offsetY === undefined ? 0 : value.offsetY;
  if (!isFiniteNumber(offsetX) || !isFiniteNumber(offsetY)) {
    ctx.diag("VALUE_INVALID", `${where} offsets must be finite numbers.`, at, where);
    return undefined;
  }
  if (value.opacity !== undefined && (!isFiniteNumber(value.opacity) || value.opacity < 0 || value.opacity > 1)) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be between 0 and 1.`, at, where);
    return undefined;
  }
  return { color, blur: value.blur, offsetX, offsetY, ...(value.opacity !== undefined ? { opacity: value.opacity } : {}) };
}

export function normalizeGlowIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): GlowDef | null | undefined {
  if (value === "none") return null;
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a glow descriptor or "none".`, at, where);
    return undefined;
  }
  reportUnknownKeys(ctx, value, ["color", "radius", "opacity"], where, at);
  const color = resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (!color) return undefined;
  if (!isFiniteNumber(value.radius) || value.radius < 0) {
    ctx.diag("VALUE_INVALID", `${where}.radius must be a non-negative finite number.`, at, where);
    return undefined;
  }
  if (value.opacity !== undefined && (!isFiniteNumber(value.opacity) || value.opacity < 0 || value.opacity > 1)) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be between 0 and 1.`, at, where);
    return undefined;
  }
  return { color, radius: value.radius, ...(value.opacity !== undefined ? { opacity: value.opacity } : {}) };
}

function clonePaint(paint: PaintDef | null | undefined): PaintDef | null | undefined {
  if (paint === undefined || paint === null) return paint;
  if (paint.kind === "solid" || paint.kind === "pattern") return { ...paint };
  return { ...paint, stops: paint.stops.map((stop) => ({ ...stop })) };
}

function cloneStroke(stroke: ResolvedStroke | null | undefined): ResolvedStroke | null | undefined {
  return stroke === undefined || stroke === null ? stroke : { ...stroke };
}

function cloneShadow(shadow: ShadowTokenDef | null | undefined): ShadowTokenDef | null | undefined {
  return shadow === undefined || shadow === null ? shadow : { ...shadow };
}

export function cloneShapeStyle(style: NormalizedShapeStyle): NormalizedShapeStyle {
  return {
    ...(style.fill !== undefined ? { fill: clonePaint(style.fill) } : {}),
    ...(style.stroke !== undefined ? { stroke: cloneStroke(style.stroke) } : {}),
    ...(style.boxShadow !== undefined ? { boxShadow: cloneShadow(style.boxShadow) } : {}),
    ...(style.glow !== undefined ? { glow: style.glow === null ? null : { ...style.glow } } : {}),
    ...(style.borderRadius !== undefined ? { borderRadius: style.borderRadius } : {}),
  };
}

export function cloneTableStyle(style: NormalizedTableStyle): NormalizedTableStyle {
  return {
    headerFill: clonePaint(style.headerFill) ?? null,
    headerRoleKey: style.headerRoleKey,
    bodyFill: clonePaint(style.bodyFill) ?? null,
    bodyRoleKey: style.bodyRoleKey,
    stripeFill: clonePaint(style.stripeFill) ?? null,
    stripeRows: style.stripeRows,
    border: style.border ? { ...style.border } : null,
    padding: { ...style.padding },
  };
}

export function cloneChartStyle(style: NormalizedChartStyle): NormalizedChartStyle {
  return structuredClone(style);
}

export function rolePatch(role: CompleteTypeStyle): TextStylePatch {
  return {
    font: role.font,
    size: role.size,
    lineHeight: role.lineHeight,
    tracking: role.tracking,
    color: role.color,
    italic: role.italic,
    underline: role.underline,
    fontWeight: role.fontWeight,
    strike: role.strike,
  };
}
