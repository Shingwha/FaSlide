import type { Point } from "@faslide/sdk";

export interface EpicycleTerm {
  n: number;
  radius: number;
  angle: number;
  from: Point;
  to: Point;
}

export interface EpicycleChain {
  terms: EpicycleTerm[];
  tip: Point;
}

export const SQUARE_HARMONICS = [1, 3, 5, 7, 9, 11, 13, 15] as const;

export function epicycleChain(theta: number, center: Point, baseRadius: number, harmonics: readonly number[]): EpicycleChain {
  let cursor: Point = { x: center.x, y: center.y };
  const terms: EpicycleTerm[] = harmonics.map((n) => {
    const radius = baseRadius / n;
    const angle = n * theta;
    const from = cursor;
    const to = { x: from.x + radius * Math.cos(angle), y: from.y + radius * Math.sin(angle) };
    cursor = to;
    return { n, radius, angle, from, to };
  });
  return { terms, tip: cursor };
}

export interface WaveTraceOptions {
  harmonics: readonly number[];
  baseRadius: number;
  originX: number;
  baselineY: number;
  width: number;
  thetaMax?: number;
  samples?: number;
}

export function squareWaveTrace({
  harmonics,
  baseRadius,
  originX,
  baselineY,
  width,
  thetaMax = Math.PI * 2,
  samples = 260,
}: WaveTraceOptions): Point[] {
  const points: Point[] = [];
  for (let index = 0; index <= samples; index++) {
    const theta = (thetaMax * index) / samples;
    let offset = 0;
    for (const n of harmonics) offset += (baseRadius / n) * Math.sin(n * theta);
    points.push({ x: originX + (theta / thetaMax) * width, y: baselineY - offset });
  }
  return points;
}

export function exactSquareWave({
  baseRadius,
  originX,
  baselineY,
  width,
  thetaMax = Math.PI * 2,
}: {
  baseRadius: number;
  originX: number;
  baselineY: number;
  width: number;
  thetaMax?: number;
}): Point[] {
  const amplitude = (baseRadius * Math.PI) / 4;
  const points: Point[] = [];
  for (let index = 0; index <= 320; index++) {
    const theta = (thetaMax * index) / 320;
    const sign = Math.sin(theta) >= 0 ? 1 : -1;
    points.push({ x: originX + (theta / thetaMax) * width, y: baselineY - sign * amplitude });
  }
  return points;
}
