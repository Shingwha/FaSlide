import type { Point } from "@faslide/sdk";
import { TAU } from "./math";

export interface SuperformulaParams {
  m: number;
  n1: number;
  n2: number;
  n3: number;
}

export function superformulaRadius(theta: number, { m, n1, n2, n3 }: SuperformulaParams): number {
  const a = Math.abs(Math.cos((m * theta) / 4));
  const b = Math.abs(Math.sin((m * theta) / 4));
  const base = a ** n2 + b ** n3;
  if (base < 1e-12) return Number.POSITIVE_INFINITY;
  return base ** (-1 / n1);
}

export function superformulaPoints(cx: number, cy: number, fitRadius: number, params: SuperformulaParams, samples = 180): Point[] {
  const radii: number[] = [];
  let maxRadius = 0;
  for (let index = 0; index < samples; index++) {
    const theta = (TAU * index) / samples;
    const radius = superformulaRadius(theta, params);
    const safe = Number.isFinite(radius) ? radius : 0;
    radii.push(safe);
    if (safe > maxRadius) maxRadius = safe;
  }
  const scale = maxRadius > 0 ? fitRadius / maxRadius : 1;
  return radii.map((radius, index) => {
    const theta = (TAU * index) / samples;
    return { x: cx + radius * scale * Math.cos(theta), y: cy + radius * scale * Math.sin(theta) };
  });
}
