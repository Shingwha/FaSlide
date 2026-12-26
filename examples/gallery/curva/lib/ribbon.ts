import type { Point } from "@faslide/sdk";
import type { RectBounds } from "./math";

export type RibbonScheme = "deep" | "cool" | "warm" | "paper";

export interface RibbonBand {
  index: number;
  layer: 0 | 1 | 2;
  scheme: RibbonScheme;
  outline: Point[];
  top: Point[];
}

export interface RibbonOptions {
  count?: number;
  samples?: number;
  amp1?: number;
  amp2?: number;
  omega1?: number;
  omega2?: number;
}

export function ribbonBands(rect: RectBounds, { count = 30, samples = 76, amp1 = 30, amp2 = 13, omega1 = 0.0062, omega2 = 0.0135 }: RibbonOptions = {}): RibbonBand[] {
  const bands: RibbonBand[] = [];
  for (let index = 0; index < count; index++) {
    const baseY = rect.y + 64 + index * 14.2;
    const thickness = 34 + 12 * Math.sin(index * 0.85);
    const phase1 = index * 0.24;
    const phase2 = -index * 0.17;
    const top: Point[] = [];
    const bottom: Point[] = [];
    for (let sample = 0; sample <= samples; sample++) {
      const x = rect.x + (rect.width * sample) / samples;
      const y = baseY + amp1 * Math.sin(omega1 * x + phase1) + amp2 * Math.sin(omega2 * x + phase2);
      top.push({ x, y });
      bottom.push({ x, y: y + thickness });
    }
    let scheme: RibbonScheme;
    let layer: 0 | 1 | 2;
    if (index % 5 === 0) {
      scheme = "deep";
      layer = 0;
    } else if (index % 6 === 3) {
      scheme = "paper";
      layer = 2;
    } else if (index % 2 === 0) {
      scheme = "cool";
      layer = 1;
    } else {
      scheme = "warm";
      layer = 2;
    }
    bands.push({ index, layer, scheme, outline: [...top, ...bottom.slice().reverse()], top });
  }
  return bands;
}
