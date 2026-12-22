import { ellipse, line, path, type AuthorChild, type AuthorChildren, type ColorValue, type PathCommand } from "@faslide/sdk";
import { TAU, seeded } from "./math";

interface Point {
  x: number;
  y: number;
}

export interface FractalTreeOptions {
  id: string;
  cx: number;
  baseY: number;
  palette: readonly ColorValue[];
  seed?: number;
  depth?: number;
  length?: number;
}

export function fractalTree({ id, cx, baseY, palette, seed = 17, depth = 8, length = 150 }: FractalTreeOptions): AuthorChildren {
  const random = seeded(seed);
  const out: AuthorChild[] = [];
  let counter = 0;
  const branch = (x: number, y: number, angle: number, len: number, level: number, width: number): void => {
    const end = { x: x + Math.cos(angle) * len, y: y + Math.sin(angle) * len };
    out.push(line({
      id: `${id}-branch-${counter++}`,
      from: [x, y],
      to: [end.x, end.y],
      style: { stroke: { color: palette[level % palette.length]!, width, opacity: 0.92 } },
    }));
    if (level === 0) {
      const radius = 2.4 + random() * 1.8;
      out.push(ellipse({
        id: `${id}-tip-${counter++}`,
        frame: [end.x - radius, end.y - radius, radius * 2, radius * 2],
        style: { fill: palette[level % palette.length]!, stroke: "none" },
        opacity: 0.9,
      }));
      return;
    }
    const spread = 0.34 + random() * 0.24;
    const scale = 0.7 + random() * 0.08;
    branch(end.x, end.y, angle - spread, len * scale, level - 1, Math.max(0.6, width * 0.72));
    branch(end.x, end.y, angle + spread, len * scale, level - 1, Math.max(0.6, width * 0.72));
  };
  branch(cx, baseY, -Math.PI / 2, length, depth, 6);
  return out;
}

export interface DragonCurveOptions {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  palette: readonly ColorValue[];
  iterations?: number;
}

export function dragonCurve({ id, x, y, width, height, palette, iterations = 11 }: DragonCurveOptions): AuthorChildren {
  let turns = [1];
  for (let iteration = 0; iteration < iterations; iteration++) {
    turns = [...turns, 1, ...turns.slice().reverse().map((turn) => -turn)];
  }
  const raw: Point[] = [{ x: 0, y: 0 }];
  let direction = 0;
  let cursor = { x: 0, y: 0 };
  for (let index = 0; index < turns.length; index++) {
    cursor = { x: cursor.x + Math.cos(direction), y: cursor.y + Math.sin(direction) };
    raw.push(cursor);
    direction += turns[index]! * Math.PI / 2;
  }
  const minX = Math.min(...raw.map((point) => point.x));
  const maxX = Math.max(...raw.map((point) => point.x));
  const minY = Math.min(...raw.map((point) => point.y));
  const maxY = Math.max(...raw.map((point) => point.y));
  const scale = Math.min((width - 70) / (maxX - minX), (height - 70) / (maxY - minY));
  const offsetX = x + (width - (maxX - minX) * scale) / 2;
  const offsetY = y + (height - (maxY - minY) * scale) / 2;
  const points = raw.map((point) => ({ x: offsetX + (point.x - minX) * scale, y: offsetY + (point.y - minY) * scale }));
  const out: AuthorChild[] = [];
  const chunks = 4;
  const chunkSize = Math.ceil(points.length / chunks);
  for (let chunk = 0; chunk < chunks; chunk++) {
    const slice = points.slice(chunk * chunkSize, (chunk + 1) * chunkSize + 1);
    const commands: PathCommand[] = slice.map((point, index) => index === 0 ? { type: "M", x: point.x, y: point.y } : { type: "L", x: point.x, y: point.y });
    out.push(path({
      id: `${id}-chunk-${chunk}`,
      frame: [0, 0, 1280, 720],
      viewBox: { width: 1280, height: 720 },
      commands,
      style: { fill: "none", stroke: { color: palette[chunk % palette.length]!, width: 3.2, opacity: 0.92 } },
    }));
  }
  return out;
}

export interface MoireOptions {
  id: string;
  cx: number;
  cy: number;
  palette: readonly ColorValue[];
  seed?: number;
  rings?: number;
}

export function moire({ id, cx, cy, palette, seed = 41, rings = 64 }: MoireOptions): AuthorChildren {
  const out: AuthorChild[] = [];
  for (let index = 0; index < rings; index++) {
    const radius = 26 + index * 4.2;
    const offsetX = Math.sin(index * 0.19 + seed) * 16;
    const offsetY = Math.cos(index * 0.17 - seed) * 12;
    out.push(ellipse({
      id: `${id}-ring-${index}`,
      frame: [cx + offsetX - radius, cy + offsetY - radius, radius * 2, radius * 2],
      style: { fill: "none", stroke: { color: palette[index % palette.length]!, width: index % 8 === 0 ? 1.4 : 0.7, opacity: 0.58 } },
    }));
  }
  return out;
}

export interface ParticleNetworkOptions {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  palette: readonly ColorValue[];
  seed?: number;
  count?: number;
  maxDistance?: number;
}

export function particleNetwork({ id, x, y, width, height, palette, seed = 53, count = 78, maxDistance = 145 }: ParticleNetworkOptions): AuthorChildren {
  const random = seeded(seed);
  const points: Point[] = Array.from({ length: count }, () => ({ x: x + 30 + random() * (width - 60), y: y + 30 + random() * (height - 60) }));
  const out: AuthorChild[] = [];
  let counter = 0;
  for (let left = 0; left < points.length; left++) {
    for (let right = left + 1; right < points.length; right++) {
      const a = points[left]!;
      const b = points[right]!;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance > maxDistance) continue;
      out.push(line({
        id: `${id}-link-${counter++}`,
        from: [a.x, a.y],
        to: [b.x, b.y],
        style: { stroke: { color: palette[(left + right) % palette.length]!, width: 0.7, opacity: 0.12 + (1 - distance / maxDistance) * 0.42 } },
      }));
    }
  }
  points.forEach((point, index) => {
    const radius = 2 + random() * 4;
    out.push(ellipse({
      id: `${id}-point-${index}`,
      frame: [point.x - radius, point.y - radius, radius * 2, radius * 2],
      style: { fill: palette[index % palette.length]!, stroke: "none" },
      opacity: 0.95,
    }));
  });
  return out;
}

export interface SpirographOptions {
  id: string;
  cx: number;
  cy: number;
  palette: readonly ColorValue[];
  layers?: number;
  points?: number;
}

export function spirograph({ id, cx, cy, palette, layers = 7, points = 720 }: SpirographOptions): AuthorChildren {
  const out: AuthorChild[] = [];
  for (let layer = 0; layer < layers; layer++) {
    const big = 190 + layer * 7;
    const small = 47 + layer * 3;
    const pen = 90 + layer * 5;
    const commands: PathCommand[] = [];
    for (let index = 0; index <= points; index++) {
      const t = (index / points) * TAU * 8;
      const x = cx + (big - small) * Math.cos(t) + pen * Math.cos(((big - small) / small) * t);
      const y = cy + (big - small) * Math.sin(t) - pen * Math.sin(((big - small) / small) * t);
      commands.push(index === 0 ? { type: "M", x, y } : { type: "L", x, y });
    }
    out.push(path({
      id: `${id}-layer-${layer}`,
      frame: [0, 0, 1280, 720],
      viewBox: { width: 1280, height: 720 },
      commands,
      style: { fill: "none", stroke: { color: palette[layer % palette.length]!, width: 1.1, opacity: 0.62 } },
    }));
  }
  return out;
}
