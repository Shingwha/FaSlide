import type { Point } from "@faslide/sdk";
import { rotatePoint } from "./math";

export interface Chord {
  a: Point;
  b: Point;
  corner: number;
  index: number;
}

function quarterTurn(point: Point, center: Point, turns: number): Point {
  return rotatePoint(point, center, (Math.PI / 2) * turns);
}

export function stringArtChords(center: Point, side: number, perCorner: number): Chord[] {
  const half = side / 2;
  const chords: Chord[] = [];
  for (let corner = 0; corner < 4; corner++) {
    for (let index = 0; index < perCorner; index++) {
      const t = (half * (index + 1)) / (perCorner + 1);
      const a = { x: center.x - half + t, y: center.y - half };
      const b = { x: center.x - half, y: center.y - half + (half - t) };
      chords.push({
        a: quarterTurn(a, center, corner),
        b: quarterTurn(b, center, corner),
        corner,
        index,
      });
    }
  }
  return chords;
}

export function stringArtEnvelopes(center: Point, side: number, samples: number): Point[][] {
  const half = side / 2;
  const arcs: Point[][] = [];
  for (let corner = 0; corner < 4; corner++) {
    const arc: Point[] = [];
    for (let index = 0; index <= samples; index++) {
      const u = (Math.PI / 2) * (index / samples);
      const sin = Math.sin(u);
      const cos = Math.cos(u);
      const base = {
        x: center.x - half + half * sin ** 4,
        y: center.y - half + half * cos ** 4,
      };
      arc.push(quarterTurn(base, center, corner));
    }
    arcs.push(arc);
  }
  return arcs;
}

export function squareCorners(center: Point, side: number): Point[] {
  const half = side / 2;
  return [
    { x: center.x - half, y: center.y - half },
    { x: center.x + half, y: center.y - half },
    { x: center.x + half, y: center.y + half },
    { x: center.x - half, y: center.y + half },
  ];
}
