import type { PathCommand, Point } from "@faslide/sdk";

export const TAU = Math.PI * 2;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function polar(cx: number, cy: number, radius: number, angle: number): Point {
  return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
}

export function rotatePoint(point: Point, center: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return { x: center.x + dx * cos - dy * sin, y: center.y + dx * sin + dy * cos };
}

export function polylineCommands(points: readonly Point[], closed = false): PathCommand[] {
  if (points.length === 0) return [];
  const first = points[0]!;
  const commands: PathCommand[] = [{ type: "M", x: round(first.x), y: round(first.y) }];
  for (let index = 1; index < points.length; index++) {
    const point = points[index]!;
    commands.push({ type: "L", x: round(point.x), y: round(point.y) });
  }
  if (closed) commands.push({ type: "Z" });
  return commands;
}

export function smoothCommands(points: readonly Point[], closed = false, tension = 1): PathCommand[] {
  const count = points.length;
  if (count === 0) return [];
  if (count < 3) return polylineCommands(points, closed);

  const at = (index: number): Point => {
    if (closed) return points[((index % count) + count) % count]!;
    return points[clamp(index, 0, count - 1)]!;
  };

  const start = points[0]!;
  const commands: PathCommand[] = [{ type: "M", x: round(start.x), y: round(start.y) }];
  const segments = closed ? count : count - 1;
  for (let index = 0; index < segments; index++) {
    const p0 = at(index - 1);
    const p1 = at(index);
    const p2 = at(index + 1);
    const p3 = at(index + 2);
    const k = tension / 6;
    commands.push({
      type: "C",
      c1x: round(p1.x + (p2.x - p0.x) * k),
      c1y: round(p1.y + (p2.y - p0.y) * k),
      c2x: round(p2.x - (p3.x - p1.x) * k),
      c2y: round(p2.y - (p3.y - p1.y) * k),
      x: round(p2.x),
      y: round(p2.y),
    });
  }
  if (closed) commands.push({ type: "Z" });
  return commands;
}

export interface RectBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function clipSegmentToRect(
  start: Point,
  end: Point,
  rect: RectBounds,
): readonly [Point, Point] | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  let t0 = 0;
  let t1 = 1;
  const checks: readonly [number, number][] = [
    [-dx, start.x - rect.x],
    [dx, rect.x + rect.width - start.x],
    [-dy, start.y - rect.y],
    [dy, rect.y + rect.height - start.y],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }
  return [
    { x: start.x + dx * t0, y: start.y + dy * t0 },
    { x: start.x + dx * t1, y: start.y + dy * t1 },
  ];
}

export function insideRect(point: Point, rect: RectBounds, margin = 0): boolean {
  return (
    point.x >= rect.x - margin &&
    point.x <= rect.x + rect.width + margin &&
    point.y >= rect.y - margin &&
    point.y <= rect.y + rect.height + margin
  );
}

export interface FitBox {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

/** Uniformly scale and center points so the reference bounds fit the box; the same transform applies to every point passed in. */
export function fitTransform(reference: readonly Point[], box: FitBox): (point: Point) => Point {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const point of reference) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const scale = Math.min(box.width / (maxX - minX), box.height / (maxY - minY));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  return (point) => ({ x: box.centerX + (point.x - midX) * scale, y: box.centerY + (point.y - midY) * scale });
}
