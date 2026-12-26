import type { Point } from "@faslide/sdk";

export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export interface PhylloSeed {
  n: number;
  x: number;
  y: number;
  t: number;
}

export interface PhyllotaxisOptions {
  cx: number;
  cy: number;
  count: number;
  maxRadius: number;
}

export function phyllotaxisSeeds({ cx, cy, count, maxRadius }: PhyllotaxisOptions): PhylloSeed[] {
  const seeds: PhylloSeed[] = [];
  for (let n = 1; n <= count; n++) {
    const t = Math.sqrt(n / count);
    const radius = maxRadius * t;
    const angle = n * GOLDEN_ANGLE;
    seeds.push({ n, x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle), t });
  }
  return seeds;
}

export function parastichyArms(seeds: readonly PhylloSeed[], step: number): Point[][] {
  const arms: Point[][] = [];
  for (let start = 1; start <= step; start++) {
    const arm: Point[] = [];
    for (let n = start; n <= seeds.length; n += step) {
      const seed = seeds[n - 1];
      if (!seed) break;
      arm.push({ x: seed.x, y: seed.y });
    }
    if (arm.length > 1) arms.push(arm);
  }
  return arms;
}
