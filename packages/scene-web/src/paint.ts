import type { ResolvedGlow, ResolvedPaint, ResolvedShadow, ResolvedStroke } from "@faslide/ir";
import {
  dashArrayPx,
  linearGradientLine,
  parseHex,
  radialGradientCircle,
  resampleGradient,
  resolveStrokeDash,
  strokeCap,
  strokeJoin,
  type RGBA,
} from "@faslide/contracts";

import { patternDef } from "./patterns";

export const SVG_NS = "http://www.w3.org/2000/svg";

export function parseColor(value: string): RGBA {
  try {
    return parseHex(value.trim());
  } catch {
    return { r: 0, g: 0, b: 0, a: 1 };
  }
}

export function rgbHex(value: string): string {
  const c = parseColor(value);
  const h = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${h(c.r)}${h(c.g)}${h(c.b)}`;
}

export function rgbaCss(value: string, alphaMultiplier = 1): string {
  const c = parseColor(value);
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${Math.max(0, Math.min(1, c.a * alphaMultiplier))})`;
}

interface StopLike {
  position: number;
  color: string;
  opacity?: number;
}

/** Dense sRGB stops reproducing PowerPoint's linear-RGB + smoothstep gradient ramp. */
function gradientStopsCss(stops: readonly StopLike[]): string {
  return resampleGradient(stops, 24)
    .map((stop) => `${rgbaCss(stop.color, stop.opacity)} ${Math.round(stop.position * 10000) / 100}%`)
    .join(", ");
}

/** CSS linear gradient: DrawingML angles (0° = left→right, clockwise) → CSS (0deg = up, clockwise). */
export function cssGradient(angleDeg: number, stops: ReadonlyArray<StopLike>): string {
  const cssAngle = (((90 + angleDeg) % 360) + 360) % 360;
  return `linear-gradient(${cssAngle.toFixed(3)}deg, ${gradientStopsCss(stops)})`;
}

function patternCss(pattern: ResolvedPaint & { kind: "pattern" }): string {
  const tile = patternDef(pattern.pattern, rgbHex(pattern.foreground), rgbHex(pattern.background), "sf-tile");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8">${tile}<rect width="8" height="8" fill="url(#sf-tile)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** CSS background value for a resolved paint (solid, gradients, or an approximate pattern tile). */
export function paintToCss(paint: ResolvedPaint | undefined, width: number, height: number): string {
  if (!paint) return "transparent";
  if (paint.kind === "solid") return rgbaCss(paint.color, paint.opacity ?? 1);
  if (paint.kind === "linearGradient") return cssGradient(paint.angle, paint.stops);
  if (paint.kind === "radialGradient") {
    const circle = radialGradientCircle(paint.focus, width, height);
    return `radial-gradient(circle ${circle.r}px at ${circle.fx}px ${circle.fy}px, ${gradientStopsCss(paint.stops)})`;
  }
  return patternCss(paint);
}

export interface SvgPaint {
  defs: string;
  fill: string;
  fillOpacity?: number;
}

/** Box in the SVG user space the gradient is fitted to (shape frame or chart element). */
export interface PaintBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function paintToSvg(paint: ResolvedPaint | undefined, idPrefix: string, box: PaintBox, alphaMultiplier = 1): SvgPaint {
  if (!paint) return { defs: "", fill: "none" };
  if (paint.kind === "solid") {
    const c = parseColor(paint.color);
    const opacity = Math.max(0, Math.min(1, c.a * (paint.opacity ?? 1) * alphaMultiplier));
    return { defs: "", fill: rgbHex(paint.color), ...(opacity < 0.999 ? { fillOpacity: opacity } : {}) };
  }
  if (paint.kind === "pattern") {
    const id = `sfp-${idPrefix}`;
    const opacity = Math.max(0, Math.min(1, alphaMultiplier));
    return {
      defs: patternDef(paint.pattern, rgbHex(paint.foreground), rgbHex(paint.background), id),
      fill: `url(#${id})`,
      ...(opacity < 0.999 ? { fillOpacity: opacity } : {}),
    };
  }
  const ramp = resampleGradient(paint.stops, 24);
  const stopXml = ramp
    .map((stop) => {
      const c = parseColor(stop.color);
      const opacity = Math.max(0, Math.min(1, c.a * stop.opacity * alphaMultiplier));
      return `<stop offset="${Math.round(stop.position * 10000) / 100}%" stop-color="${rgbHex(stop.color)}"${opacity < 0.999 ? ` stop-opacity="${opacity.toFixed(4)}"` : ""}/>`;
    })
    .join("");
  const id = `sfg-${idPrefix}`;
  const coord = (value: number) => Math.round(value * 10000) / 10000;
  if (paint.kind === "radialGradient") {
    const circle = radialGradientCircle(paint.focus, box.width, box.height);
    return {
      defs:
        `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${coord(box.x + circle.cx)}" cy="${coord(box.y + circle.cy)}" r="${coord(circle.r)}" ` +
        `fx="${coord(box.x + circle.fx)}" fy="${coord(box.y + circle.fy)}">${stopXml}</radialGradient>`,
      fill: `url(#${id})`,
    };
  }
  const line = linearGradientLine(paint.angle, box.width, box.height);
  return {
    defs:
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${coord(box.x + line.x1)}" y1="${coord(box.y + line.y1)}" ` +
      `x2="${coord(box.x + line.x2)}" y2="${coord(box.y + line.y2)}">${stopXml}</linearGradient>`,
    fill: `url(#${id})`,
  };
}

export function shadowFilterDef(shadow: ResolvedShadow | undefined, idPrefix: string, alphaMultiplier = 1): { defs: string; filter?: string } {
  if (!shadow) return { defs: "" };
  const c = parseColor(shadow.color);
  const opacity = Math.max(0, Math.min(1, c.a * (shadow.opacity ?? 1) * alphaMultiplier));
  const id = `sfs-${idPrefix}`;
  const std = Math.max(0, shadow.blur / 2);
  const defs =
    `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">` +
    `<feDropShadow dx="${shadow.offsetX}" dy="${shadow.offsetY}" stdDeviation="${std}" flood-color="${rgbHex(shadow.color)}" flood-opacity="${opacity.toFixed(4)}"/>` +
    `</filter>`;
  return { defs, filter: `url(#${id})` };
}

/** Approximate DrawingML glow with an SVG blur/merge filter behind the shape. */
export function glowFilterDef(glow: ResolvedGlow | undefined, idPrefix: string, alphaMultiplier = 1): { defs: string; filter?: string } {
  if (!glow) return { defs: "" };
  const c = parseColor(glow.color);
  const opacity = Math.max(0, Math.min(1, c.a * (glow.opacity ?? 1) * alphaMultiplier));
  const id = `sfglow-${idPrefix}`;
  const std = Math.max(0, glow.radius / 2);
  const defs =
    `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">` +
    `<feGaussianBlur in="SourceAlpha" stdDeviation="${std}" result="blur"/>` +
    `<feFlood flood-color="${rgbHex(glow.color)}" flood-opacity="${opacity.toFixed(4)}" result="color"/>` +
    `<feComposite in="color" in2="blur" operator="in" result="glow"/>` +
    `<feMerge><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>` +
    `</filter>`;
  return { defs, filter: `url(#${id})` };
}

export function strokeAttributes(
  stroke: ResolvedStroke | undefined,
  alphaMultiplier = 1,
  dashOverride?: string,
): Record<string, string | number> {
  if (!stroke) return { stroke: "none" };
  const c = parseColor(stroke.color);
  const opacity = Math.max(0, Math.min(1, c.a * (stroke.opacity ?? 1) * alphaMultiplier));
  const attrs: Record<string, string | number> = {
    stroke: rgbHex(stroke.color),
    "stroke-width": stroke.width,
    "stroke-linejoin": strokeJoin(stroke),
    "stroke-linecap": strokeCap(stroke),
  };
  if (opacity < 0.999) attrs["stroke-opacity"] = opacity;
  const dash = resolveStrokeDash({ dash: stroke.dash, dasharray: dashOverride !== undefined ? dashOverride : stroke.dasharray });
  const pattern = dashArrayPx(dash, stroke.width);
  if (pattern) attrs["stroke-dasharray"] = pattern;
  return attrs;
}

export function setAttrs(el: Element, attrs: Record<string, string | number | undefined | null>): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null) continue;
    el.setAttribute(key, String(value));
  }
}
