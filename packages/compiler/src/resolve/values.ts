import type { GlowDef, PaintDef, ResolvedGlow, ResolvedPaint, ResolvedShadow, ShadowDef } from "@faslide/ir";

export type ColorResolver = (role: string) => string;

/** Resolve a paint definition into a Scene paint using one color-role resolver. */
export function resolvePaintValue(paint: PaintDef | null | undefined, color: ColorResolver): ResolvedPaint | null {
  if (paint == null) return null;
  if (paint.kind === "solid") {
    return {
      kind: "solid",
      color: color(paint.color),
      ...(paint.opacity !== undefined ? { opacity: paint.opacity } : {}),
    };
  }
  if (paint.kind === "pattern") {
    return {
      kind: "pattern",
      pattern: paint.pattern,
      foreground: color(paint.foreground),
      background: color(paint.background),
    };
  }
  const stops = paint.stops.map((stop) => ({
    position: stop.position,
    color: color(stop.color),
    ...(stop.opacity !== undefined ? { opacity: stop.opacity } : {}),
  }));
  if (paint.kind === "radialGradient") {
    return { kind: "radialGradient", stops, ...(paint.focus ? { focus: { ...paint.focus } } : {}) };
  }
  return { kind: "linearGradient", angle: paint.angle, stops };
}

export function resolveShadowValue(shadow: ShadowDef, color: ColorResolver): ResolvedShadow {
  return {
    color: color(shadow.color),
    blur: shadow.blur,
    offsetX: shadow.offsetX,
    offsetY: shadow.offsetY,
    ...(shadow.opacity !== undefined ? { opacity: shadow.opacity } : {}),
  };
}

export function resolveGlowValue(glow: GlowDef, color: ColorResolver): ResolvedGlow {
  return {
    color: color(glow.color),
    radius: glow.radius,
    ...(glow.opacity !== undefined ? { opacity: glow.opacity } : {}),
  };
}
