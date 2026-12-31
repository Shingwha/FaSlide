import type { ResolvedGlow, ResolvedPaint, ResolvedShadow, ResolvedStroke } from "@faslide/ir";
import { parseHex, type RGBA } from "@faslide/contracts";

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

/** Canonical gradient angle: clockwise from left→right in screen coordinates (DrawingML-style). */
function directionVector(angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: Math.cos(rad), y: Math.sin(rad) };
}

export function cssGradient(angleDeg: number, stops: Array<{ position: number; color: string; opacity?: number }>): string {
  // CSS angles: 0deg = up, 90deg = right, clockwise.
  const rad = (angleDeg * Math.PI) / 180;
  const cssAngle = ((Math.atan2(Math.cos(rad), -Math.sin(rad)) * 180) / Math.PI + 360) % 360;
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  const colorStops = sorted
    .map((stop) => `${rgbaCss(stop.color, stop.opacity ?? 1)} ${Math.max(0, Math.min(1, stop.position)) * 100}%`)
    .join(", ");
  return `linear-gradient(${cssAngle.toFixed(3)}deg, ${colorStops})`;
}

function patternCss(pattern: ResolvedPaint & { kind: "pattern" }): string {
  const tile = patternDef(pattern.pattern, rgbHex(pattern.foreground), rgbHex(pattern.background), "sf-tile");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8">${tile}<rect width="8" height="8" fill="url(#sf-tile)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** CSS background value for a resolved paint (solid, gradients, or an approximate pattern tile). */
export function paintToCss(paint: ResolvedPaint | undefined): string {
  if (!paint) return "transparent";
  if (paint.kind === "solid") return rgbaCss(paint.color, paint.opacity ?? 1);
  if (paint.kind === "linearGradient") return cssGradient(paint.angle, paint.stops);
  if (paint.kind === "radialGradient") {
    const focus = paint.focus ?? { x: 0.5, y: 0.5 };
    const stops = [...paint.stops]
      .sort((left, right) => left.position - right.position)
      .map((stop) => `${rgbaCss(stop.color, stop.opacity ?? 1)} ${Math.max(0, Math.min(1, stop.position)) * 100}%`)
      .join(", ");
    return `radial-gradient(circle at ${focus.x * 100}% ${focus.y * 100}%, ${stops})`;
  }
  return patternCss(paint);
}

export function paintToSvg(paint: ResolvedPaint | undefined, idPrefix: string): { defs: string; fill: string; fillOpacity?: number; url?: string } {
  if (!paint) return { defs: "", fill: "none" };
  if (paint.kind === "solid") {
    const c = parseColor(paint.color);
    const opacity = c.a * (paint.opacity ?? 1);
    return { defs: "", fill: rgbHex(paint.color), ...(opacity < 0.999 ? { fillOpacity: opacity } : {}) };
  }
  if (paint.kind === "pattern") {
    const id = `sfp-${idPrefix}`;
    return { defs: patternDef(paint.pattern, rgbHex(paint.foreground), rgbHex(paint.background), id), fill: `url(#${id})` };
  }
  const stops = [...paint.stops].sort((a, b) => a.position - b.position);
  if (!stops.length) return { defs: "", fill: "none" };
  const id = `sfg-${idPrefix}`;
  const stopXml = stops
    .map((stop) => {
      const c = parseColor(stop.color);
      const opacity = c.a * (stop.opacity ?? 1);
      return `<stop offset="${Math.max(0, Math.min(1, stop.position)) * 100}%" stop-color="${rgbHex(stop.color)}"${opacity < 0.999 ? ` stop-opacity="${opacity.toFixed(4)}"` : ""}/>`;
    })
    .join("");
  if (paint.kind === "radialGradient") {
    const focus = paint.focus ?? { x: 0.5, y: 0.5 };
    return {
      defs: `<radialGradient id="${id}" cx="${focus.x.toFixed(4)}" cy="${focus.y.toFixed(4)}" r="0.5" fx="${focus.x.toFixed(4)}" fy="${focus.y.toFixed(4)}">${stopXml}</radialGradient>`,
      fill: `url(#${id})`,
    };
  }
  const v = directionVector(paint.angle);
  const x1 = 0.5 - v.x * 0.5;
  const y1 = 0.5 - v.y * 0.5;
  const x2 = 0.5 + v.x * 0.5;
  const y2 = 0.5 + v.y * 0.5;
  return {
    defs: `<linearGradient id="${id}" x1="${x1.toFixed(4)}" y1="${y1.toFixed(4)}" x2="${x2.toFixed(4)}" y2="${y2.toFixed(4)}">${stopXml}</linearGradient>`,
    fill: `url(#${id})`,
  };
}

export function shadowFilterDef(shadow: ResolvedShadow | undefined, idPrefix: string): { defs: string; filter?: string } {
  if (!shadow) return { defs: "" };
  const c = parseColor(shadow.color);
  const opacity = Math.max(0, Math.min(1, c.a * (shadow.opacity ?? 1)));
  const id = `sfs-${idPrefix}`;
  const std = Math.max(0, shadow.blur / 2);
  const defs =
    `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">` +
    `<feDropShadow dx="${shadow.offsetX}" dy="${shadow.offsetY}" stdDeviation="${std}" flood-color="${rgbHex(shadow.color)}" flood-opacity="${opacity.toFixed(4)}"/>` +
    `</filter>`;
  return { defs, filter: `url(#${id})` };
}

/** Approximate DrawingML glow with an SVG blur/merge filter behind the shape. */
export function glowFilterDef(glow: ResolvedGlow | undefined, idPrefix: string): { defs: string; filter?: string } {
  if (!glow) return { defs: "" };
  const c = parseColor(glow.color);
  const opacity = Math.max(0, Math.min(1, c.a * (glow.opacity ?? 1)));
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

export function strokeAttributes(stroke: ResolvedStroke | undefined): Record<string, string | number> {
  if (!stroke) return { stroke: "none" };
  const c = parseColor(stroke.color);
  const opacity = Math.max(0, Math.min(1, c.a * (stroke.opacity ?? 1)));
  const attrs: Record<string, string | number> = {
    stroke: rgbHex(stroke.color),
    "stroke-width": stroke.width,
    "stroke-linejoin": "round",
    "stroke-linecap": "butt",
  };
  if (opacity < 0.999) attrs["stroke-opacity"] = opacity;
  if (stroke.dash === "dash") attrs["stroke-dasharray"] = `${stroke.width * 4} ${stroke.width * 3}`;
  else if (stroke.dash === "dot") attrs["stroke-dasharray"] = `${stroke.width} ${stroke.width * 2}`;
  return attrs;
}

export function setAttrs(el: Element, attrs: Record<string, string | number | undefined | null>): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null) continue;
    el.setAttribute(key, String(value));
  }
}
