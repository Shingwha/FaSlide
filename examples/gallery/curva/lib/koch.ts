import type { Point } from "@faslide/sdk";

const COS60 = 0.5;
const SIN60 = Math.sqrt(3) / 2;

/** Koch snowflake polyline after `order` rounds of adding equilateral bumps to every segment. */
export function kochSnowflake(order: number): Point[] {
  const height = SIN60;
  let points: Point[] = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0.5, y: -height },
  ];
  for (let iteration = 0; iteration < order; iteration++) {
    const next: Point[] = [];
    for (let index = 0; index < points.length; index++) {
      const a = points[index]!;
      const b = points[(index + 1) % points.length]!;
      const dx = (b.x - a.x) / 3;
      const dy = (b.y - a.y) / 3;
      const first = { x: a.x + dx, y: a.y + dy };
      const peak = { x: first.x + dx * COS60 - dy * SIN60, y: first.y + dx * SIN60 + dy * COS60 };
      const second = { x: a.x + dx * 2, y: a.y + dy * 2 };
      next.push(a, first, peak, second);
    }
    points = next;
  }
  return points;
}
