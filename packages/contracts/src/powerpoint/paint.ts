/**
 * PowerPoint 绘制语义：虚线/端点/拐角、渐变几何与插值、预设形状明暗色。
 * scene-web 与 pptx writer 都从这里取同一份解释，不再各自换算。
 */
import { OOXML_DASH_PRESETS } from "../dash";
import { parseHex, toHex, type HexColor } from "../values/color";
import type { ArrowType } from "../values/types";

/* --------------------------------- 描边 --------------------------------- */

/** DrawingML preset dash patterns, in multiples of the line width. */
export const DASH_PATTERNS: Record<string, readonly number[]> = {
  dot: [1, 3],
  dash: [4, 3],
  lgDash: [8, 3],
  dashDot: [4, 3, 1, 3],
  lgDashDot: [8, 3, 1, 3],
  lgDashDotDot: [8, 3, 1, 3, 1, 3],
  sysDot: [1, 1],
  sysDash: [3, 1],
  sysDashDot: [3, 1, 1, 1],
  sysDashDotDot: [3, 1, 1, 1, 1, 1],
};

const DASH_PRESET_SET: ReadonlySet<string> = new Set(OOXML_DASH_PRESETS);

export type StrokeDashSpec =
  | { kind: "none" }
  | { kind: "preset"; preset: string; pattern: readonly number[] }
  | { kind: "custom"; pattern: readonly number[] };

export interface StrokeDashFields {
  dash?: "solid" | "dash" | "dot";
  dasharray?: string;
}

/** Interpret the resolved stroke dash fields once: preset name, px dash/gap lengths, or none. */
export function resolveStrokeDash(stroke: StrokeDashFields): StrokeDashSpec {
  const raw = stroke.dasharray?.trim();
  if (raw) {
    if (raw === "none" || raw === "solid") return { kind: "none" };
    if (DASH_PRESET_SET.has(raw)) {
      const pattern = DASH_PATTERNS[raw];
      return pattern ? { kind: "preset", preset: raw, pattern } : { kind: "none" };
    }
    const parts = raw.split(/[\s,]+/).filter(Boolean).map(Number).filter((value) => Number.isFinite(value) && value >= 0);
    if (parts.length >= 2) {
      const even = parts.length % 2 === 1 ? [...parts, ...parts] : parts;
      return { kind: "custom", pattern: even };
    }
  }
  if (stroke.dash === "dash") return { kind: "preset", preset: "dash", pattern: DASH_PATTERNS.dash! };
  if (stroke.dash === "dot") return { kind: "preset", preset: "dot", pattern: DASH_PATTERNS.dot! };
  return { kind: "none" };
}

/** SVG stroke-dasharray in px: preset patterns scale with the line width, custom lengths are px. */
export function dashArrayPx(spec: StrokeDashSpec, lineWidth: number): string | undefined {
  if (spec.kind === "none") return undefined;
  const width = lineWidth > 0 ? lineWidth : 1;
  const pattern = spec.kind === "preset"
    ? spec.pattern.map((part) => Math.max(0.5, part * width))
    : spec.pattern.map((part) => Math.max(0, part));
  return pattern.map((value) => Math.round(value * 1000) / 1000).join(" ");
}

/** OOXML custom dash (`a:ds`) lengths are 1/1000 % of the line width. */
export function customDashToOoxml(patternPx: readonly number[], lineWidthPx: number): Array<{ d: number; sp: number }> {
  const width = lineWidthPx > 0 ? lineWidthPx : 1;
  const pct = (px: number) => Math.max(0, Math.round((px / width) * 100000));
  const out: Array<{ d: number; sp: number }> = [];
  for (let index = 0; index < patternPx.length; index += 2) {
    const dash = patternPx[index] ?? 0;
    const space = patternPx[index + 1] ?? dash;
    out.push({ d: pct(dash), sp: pct(space) });
  }
  return out;
}

export function strokeCap(stroke: { linecap?: "butt" | "round" | "square" }): "butt" | "round" | "square" {
  return stroke.linecap ?? "butt";
}

export function strokeJoin(stroke: { linejoin?: "miter" | "round" | "bevel" }): "miter" | "round" | "bevel" {
  return stroke.linejoin ?? "round";
}

/** PowerPoint medium/medium line-end arrowhead bounding size (length and width) = 3 × line width. */
export function arrowHeadSize(lineWidth: number): number {
  return Math.max(3, lineWidth * 3);
}

/**
 * Length the line shaft is shortened by at one end. PowerPoint stops the shaft at the base of
 * sharp arrowheads (triangle / stealth); diamond and oval are centred on the tip and cover the
 * shaft themselves, so they need no trim.
 */
export function arrowShaftTrim(kind: ArrowType | "none" | undefined, lineWidth: number): number {
  if (kind === "triangle" || kind === "stealth") return arrowHeadSize(lineWidth);
  return 0;
}

/* --------------------------------- 渐变 --------------------------------- */

export interface GradientStopLike {
  position: number;
  color: string;
  opacity?: number;
}

function channelToLinear(value255: number): number {
  const s = Math.max(0, Math.min(255, value255)) / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function linearToChannel(linear: number): number {
  const l = Math.max(0, Math.min(1, linear));
  return 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
}

/** PowerPoint maps the spatial gradient parameter through smoothstep before interpolating stops. */
export function gradientParameter(position: number): number {
  const t = Math.max(0, Math.min(1, position));
  return t * t * (3 - 2 * t);
}

export interface SampledGradientColor {
  color: HexColor;
  opacity: number;
}

/** Sample the gradient at a stop parameter (0..1), interpolating in linear RGB like PowerPoint. */
export function sampleGradient(stops: readonly GradientStopLike[], parameter: number): SampledGradientColor {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  if (!sorted.length) return { color: "#000000", opacity: 1 };
  const p = Math.max(0, Math.min(1, parameter));
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const solid = (stop: GradientStopLike): SampledGradientColor => {
    const c = parseHex(stop.color);
    return { color: toHex({ ...c, a: 1 }), opacity: Math.max(0, Math.min(1, c.a * (stop.opacity ?? 1))) };
  };
  if (p <= first.position) return solid(first);
  if (p >= last.position) return solid(last);
  let index = 0;
  while (index < sorted.length - 2 && sorted[index + 1]!.position < p) index++;
  const a = sorted[index]!;
  const b = sorted[index + 1]!;
  const span = b.position - a.position;
  const k = span > 1e-9 ? (p - a.position) / span : 0;
  const ca = parseHex(a.color);
  const cb = parseHex(b.color);
  const mix = (x: number, y: number) => linearToChannel(channelToLinear(x) * (1 - k) + channelToLinear(y) * k);
  const alphaA = ca.a * (a.opacity ?? 1);
  const alphaB = cb.a * (b.opacity ?? 1);
  return {
    color: toHex({ r: mix(ca.r, cb.r), g: mix(ca.g, cb.g), b: mix(ca.b, cb.b), a: 1 }),
    opacity: Math.max(0, Math.min(1, alphaA * (1 - k) + alphaB * k)),
  };
}

export interface RenderedGradientStop {
  position: number;
  color: HexColor;
  opacity: number;
}

/**
 * Resample a gradient into dense sRGB stops that reproduce PowerPoint's
 * linear-RGB + smoothstep ramp under plain CSS/SVG sRGB interpolation.
 */
export function resampleGradient(stops: readonly GradientStopLike[], samples = 24): RenderedGradientStop[] {
  const count = Math.max(2, samples);
  const out: RenderedGradientStop[] = [];
  for (let index = 0; index <= count; index++) {
    const position = index / count;
    const sampled = sampleGradient(stops, gradientParameter(position));
    out.push({ position, color: sampled.color, opacity: sampled.opacity });
  }
  return out;
}

export interface LinearGradientLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * DrawingML `a:lin` with scaled="1": the angle lives in bounding-box space and the
 * gradient line spans the box projection (corner to corner for diagonal angles).
 */
export function linearGradientLine(angleDeg: number, width: number, height: number): LinearGradientLine {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const half = (Math.abs(cos) + Math.abs(sin)) / 2;
  return {
    x1: (0.5 - half * cos) * width,
    y1: (0.5 - half * sin) * height,
    x2: (0.5 + half * cos) * width,
    y2: (0.5 + half * sin) * height,
  };
}

export interface RadialGradientCircle {
  cx: number;
  cy: number;
  /** Radius of the circumscribed circle (half the bounding-box diagonal). */
  r: number;
  fx: number;
  fy: number;
}

/** DrawingML radial gradient (path="circle"): circle centred on the box, focus from fillToRect. */
export function radialGradientCircle(
  focus: { x: number; y: number } | undefined,
  width: number,
  height: number,
): RadialGradientCircle {
  const fx = focus?.x ?? 0.5;
  const fy = focus?.y ?? 0.5;
  return {
    cx: width / 2,
    cy: height / 2,
    r: Math.hypot(width, height) / 2,
    fx: fx * width,
    fy: fy * height,
  };
}

/* ------------------------------ 预设形状明暗色 ------------------------------ */

/** DrawingML preset path fill tokens → lumMod applied to HSL luminance (measured against PowerPoint). */
const PRESET_SHADE_LUM_MOD: Record<string, number> = {
  lighten: 1.4,
  lightenLess: 1.2,
  darken: 0.6,
  darkenLess: 0.8,
};

/** Apply a preset-shape shading token (`lighten`/`darken`/`lightenLess`/`darkenLess`). */
export function applyPresetShade(color: string, shade: string | null | undefined): HexColor {
  const mod = shade ? PRESET_SHADE_LUM_MOD[shade] : undefined;
  if (!mod) return color;
  const c = parseHex(color);
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = Math.max(0, Math.min(1, ((max + min) / 2) * mod));
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = (max + min) / 2 > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  if (s === 0) {
    const v = l * 255;
    return toHex({ r: v, g: v, b: v, a: c.a });
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return toHex({ r: channel(h + 1 / 3) * 255, g: channel(h) * 255, b: channel(h - 1 / 3) * 255, a: c.a });
}
