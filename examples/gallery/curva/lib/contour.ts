import type { Point } from "@faslide/sdk";
import type { RectBounds } from "./math";

export interface GaussianBump {
  x: number;
  y: number;
  height: number;
  sigma: number;
}

export function scalarField(bumps: readonly GaussianBump[], x: number, y: number): number {
  let value = 0;
  for (const bump of bumps) {
    const dx = x - bump.x;
    const dy = y - bump.y;
    value += bump.height * Math.exp(-(dx * dx + dy * dy) / (2 * bump.sigma * bump.sigma));
  }
  return value;
}

export interface ContourBand {
  level: number;
  kind: "base" | "index" | "peak";
  segments: readonly (readonly [Point, Point])[];
}

export function contourBands(
  bumps: readonly GaussianBump[],
  rect: RectBounds,
  levels: readonly number[],
  cell = 6,
): ContourBand[] {
  const cols = Math.round(rect.width / cell);
  const rows = Math.round(rect.height / cell);
  const cw = rect.width / cols;
  const ch = rect.height / rows;
  const grid: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: number[] = [];
    for (let i = 0; i <= cols; i++) {
      row.push(scalarField(bumps, rect.x + i * cw, rect.y + j * ch));
    }
    grid.push(row);
  }

  return levels.map((level, levelIndex) => {
    const segments: [Point, Point][] = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x0 = rect.x + i * cw;
        const y0 = rect.y + j * ch;
        const x1 = x0 + cw;
        const y1 = y0 + ch;
        const rowTop = grid[j]!;
        const rowBottom = grid[j + 1]!;
        const v0 = rowTop[i]!;
        const v1 = rowTop[i + 1]!;
        const v2 = rowBottom[i + 1]!;
        const v3 = rowBottom[i]!;
        const mask = (v0 > level ? 1 : 0) | (v1 > level ? 2 : 0) | (v2 > level ? 4 : 0) | (v3 > level ? 8 : 0);
        if (mask === 0 || mask === 15) continue;

        const edge = (id: number): Point => {
          if (id === 0) {
            const t = (level - v0) / (v1 - v0);
            return { x: x0 + t * cw, y: y0 };
          }
          if (id === 1) {
            const t = (level - v1) / (v2 - v1);
            return { x: x1, y: y0 + t * ch };
          }
          if (id === 2) {
            const t = (level - v3) / (v2 - v3);
            return { x: x0 + t * cw, y: y1 };
          }
          const t = (level - v0) / (v3 - v0);
          return { x: x0, y: y0 + t * ch };
        };
        const push = (a: number, b: number) => segments.push([edge(a), edge(b)]);
        const center = (v0 + v1 + v2 + v3) / 4;

        switch (mask) {
          case 1: push(0, 3); break;
          case 2: push(0, 1); break;
          case 3: push(3, 1); break;
          case 4: push(1, 2); break;
          case 5:
            if (center > level) { push(0, 1); push(2, 3); } else { push(0, 3); push(1, 2); }
            break;
          case 6: push(0, 2); break;
          case 7: push(3, 2); break;
          case 8: push(2, 3); break;
          case 9: push(0, 2); break;
          case 10:
            if (center > level) { push(0, 3); push(1, 2); } else { push(0, 1); push(2, 3); }
            break;
          case 11: push(1, 2); break;
          case 12: push(3, 1); break;
          case 13: push(0, 1); break;
          case 14: push(0, 3); break;
          default: break;
        }
      }
    }
    const kind: ContourBand["kind"] = levelIndex === levels.length - 1 ? "peak" : levelIndex % 3 === 2 ? "index" : "base";
    return { level, kind, segments };
  });
}
