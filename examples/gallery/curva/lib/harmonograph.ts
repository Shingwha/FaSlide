import type { Point } from "@faslide/sdk";

export interface HarmonographParams {
  cx: number;
  cy: number;
  scale: number;
  tStart?: number;
  tMax: number;
  knots: number;
  ax: readonly [number, number];
  fx: readonly [number, number];
  px: readonly [number, number];
  dx: readonly [number, number];
  ay: readonly [number, number];
  fy: readonly [number, number];
  py: readonly [number, number];
  dy: readonly [number, number];
}

export function harmonographPoints({
  cx,
  cy,
  scale,
  tStart = 0,
  tMax,
  knots,
  ax,
  fx,
  px,
  dx,
  ay,
  fy,
  py,
  dy,
}: HarmonographParams): Point[] {
  const points: Point[] = [];
  for (let index = 0; index <= knots; index++) {
    const t = tStart + ((tMax - tStart) * index) / knots;
    const x =
      ax[0] * Math.sin(fx[0] * t + px[0]) * Math.exp(-dx[0] * t) +
      ax[1] * Math.sin(fx[1] * t + px[1]) * Math.exp(-dx[1] * t);
    const y =
      ay[0] * Math.sin(fy[0] * t + py[0]) * Math.exp(-dy[0] * t) +
      ay[1] * Math.sin(fy[1] * t + py[1]) * Math.exp(-dy[1] * t);
    points.push({ x: cx + scale * x, y: cy + scale * y });
  }
  return points;
}
