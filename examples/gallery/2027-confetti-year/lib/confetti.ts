import { HEDVIG_DIGITS, HEDVIG_UPM, type GlyphOutline } from "../data/digits";
import { mulberry32 } from "./random";

export type ConfettiColor = "ink" | "coral" | "cobalt" | "amber";

export interface NumeralLayout {
  digits: string;
  fontSize: number;
  letterSpacing: number;
  x: number;
  baselineY: number;
  width: number;
}

export interface DotSeed {
  x: number;
  y: number;
  r: number;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  /** Circle diameter, or square side when `square` is true. */
  size: number;
  square: boolean;
  color: ConfettiColor;
  opacity: number;
}

const CONFETTI: readonly ConfettiColor[] = ["coral", "cobalt", "amber"];

function pickConfetti(rnd: () => number): ConfettiColor {
  const roll = rnd();
  return roll < 0.34 ? CONFETTI[0]! : roll < 0.68 ? CONFETTI[1]! : CONFETTI[2]!;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Fit a run of Hedvig digits to an exact width at a shared baseline. */
export function layoutNumeral(digits: string, x: number, targetWidth: number, baselineY: number, letterSpacing = -8): NumeralLayout {
  let advance = 0;
  for (const character of digits) advance += HEDVIG_DIGITS[character]!.advance;
  const fontSize = (targetWidth - letterSpacing * (digits.length - 1)) / (advance / HEDVIG_UPM);
  return { digits, fontSize, letterSpacing, x, baselineY, width: targetWidth };
}

function insideContours(contours: GlyphOutline["contours"], px: number, py: number): boolean {
  let inside = false;
  for (const contour of contours) {
    for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
      const [xi, yi] = contour[i]!;
      const [xj, yj] = contour[j]!;
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Jittered-grid halftone sample of the glyph interiors, in card coordinates. */
export function sampleNumeralDots(layout: NumeralLayout, step: number, seed: number): DotSeed[] {
  const rnd = mulberry32(seed);
  const scale = layout.fontSize / HEDVIG_UPM;
  const dots: DotSeed[] = [];
  let penX = layout.x;

  for (const character of layout.digits) {
    const glyph = HEDVIG_DIGITS[character]!;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const contour of glyph.contours) {
      for (const [px, py] of contour) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
    const left = penX + minX * scale;
    const right = penX + maxX * scale;
    const top = layout.baselineY - maxY * scale;
    const bottom = layout.baselineY - minY * scale;
    const cols = Math.ceil((right - left) / step);
    const rows = Math.ceil((bottom - top) / step);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const cx = left + (col + 0.5) * step + (rnd() - 0.5) * step * 0.52;
        const cy = top + (row + 0.5) * step + (rnd() - 0.5) * step * 0.52;
        if (cx < left || cx > right || cy < top || cy > bottom) continue;
        const fx = (cx - penX) / scale;
        const fy = (layout.baselineY - cy) / scale;
        if (!insideContours(glyph.contours, fx, fy)) continue;
        dots.push({ x: cx, y: cy, r: step * 0.37 * (0.78 + rnd() * 0.34) });
      }
    }
    penX += glyph.advance * scale + layout.letterSpacing;
  }
  return dots;
}

export interface ConfettiOptions {
  layout: NumeralLayout;
  /** dissolve: the year blows apart toward the right. assemble: it gathers from the left. */
  mode: "dissolve" | "assemble";
  seed: number;
  step?: number;
  streamCount?: number;
}

export function buildConfetti({ layout, mode, seed, step = 13, streamCount = 132 }: ConfettiOptions): Particle[] {
  const rnd = mulberry32(seed);
  const dots = sampleNumeralDots(layout, step, seed ^ 0x9e3779b9);
  const particles: Particle[] = [];
  const dissolve = mode === "dissolve";
  const maxDistance = 430;

  dots.forEach((dot, index) => {
    const u = (dot.x - layout.x) / layout.width;
    // dissolve: only the final digit blows away; assemble: only the first digit is still arriving.
    const probability = 0.94 * (dissolve ? smoothstep(0.7, 1.02, u) : smoothstep(0.34, -0.02, u));
    if (rnd() < probability) {
      const t = Math.pow(rnd(), 1.25);
      const distance = (0.1 + 0.9 * t) * maxDistance;
      const spread = (rnd() - 0.5) * 0.86 - 0.06;
      const direction = dissolve ? spread : Math.PI + spread;
      particles.push({
        id: `dot-${index}`,
        x: dot.x + Math.cos(direction) * distance * 1.2,
        y: dot.y + Math.sin(direction) * distance,
        size: dot.r * 2 * (1 - 0.46 * (distance / maxDistance)),
        square: rnd() < 0.1,
        color: pickConfetti(rnd),
        opacity: 1 - 0.55 * (distance / maxDistance),
      });
    } else {
      particles.push({
        id: `dot-${index}`,
        x: dot.x,
        y: dot.y,
        size: dot.r * 2,
        square: false,
        color: dissolve ? (rnd() < 0.04 ? pickConfetti(rnd) : "ink") : pickConfetti(rnd),
        opacity: 1,
      });
    }
  });

  const yTop = layout.baselineY - layout.fontSize * 0.74;
  const yBottom = layout.baselineY + layout.fontSize * 0.1;
  for (let index = 0; index < streamCount; index++) {
    const from = dissolve ? 0.7 + rnd() * 0.3 : rnd() * 0.32;
    const startX = layout.x + layout.width * from;
    const startY = yTop + rnd() * (yBottom - yTop);
    const t = Math.pow(rnd(), 1.1);
    const distance = 70 + t * 470;
    const spread = (rnd() - 0.5) * 0.9 - 0.05;
    const direction = dissolve ? spread : Math.PI + spread;
    const radius = 1.8 + rnd() * rnd() * 3.6;
    const x = startX + Math.cos(direction) * distance * 1.18;
    const y = startY + Math.sin(direction) * distance;
    if (x < -18 || x > 1218 || y < 140 || y > 900) continue;
    particles.push({
      id: `spark-${index}`,
      x,
      y,
      size: radius * 2,
      square: rnd() < 0.22,
      color: pickConfetti(rnd),
      opacity: 0.28 + rnd() * 0.6,
    });
  }

  return particles;
}
