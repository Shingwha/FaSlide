import { ellipse, path, type AuthorChild, type AuthorChildren, type ColorValue, type PathCommand } from "@faslide/sdk";
import { TAU, clamp, polar, seeded } from "./math";

export interface FlowFieldOptions {
  id: string;
  width: number;
  height: number;
  palette: readonly ColorValue[];
  seed?: number;
  lines?: number;
  steps?: number;
}

export function flowField({ id, width, height, palette, seed = 7, lines = 30, steps = 38 }: FlowFieldOptions): AuthorChildren {
  const random = seeded(seed);
  const out: AuthorChild[] = [];
  for (let index = 0; index < lines; index++) {
    const edge = index % 4;
    let x = edge === 0 ? -30 : edge === 2 ? width + 30 : random() * width;
    let y = edge === 1 ? -30 : edge === 3 ? height + 30 : random() * height;
    const direction = edge === 2 || edge === 1 ? Math.PI : 0;
    const commands: PathCommand[] = [{ type: "M", x, y }];
    for (let step = 0; step < steps; step++) {
      const angle = direction + Math.sin(x * 0.006 + seed) * 1.7 + Math.cos(y * 0.008 - seed) * 1.3 + Math.sin((x + y) * 0.003) * 0.9;
      x += Math.cos(angle) * 13;
      y += Math.sin(angle) * 13;
      commands.push({ type: "L", x, y });
    }
    out.push(path({
      id: `${id}-line-${index}`,
      frame: [0, 0, width, height],
      viewBox: { width, height },
      commands,
      style: { fill: "none", stroke: { color: palette[index % palette.length]!, width: 1.1, opacity: 0.58 } },
      opacity: 0.92,
    }));
  }
  return out;
}

export interface WaveOptions {
  id: string;
  width: number;
  height: number;
  palette: readonly ColorValue[];
  seed?: number;
  waves?: number;
}

export function harmonicWaves({ id, width, height, palette, seed = 11, waves = 42 }: WaveOptions): AuthorChildren {
  const out: AuthorChild[] = [];
  for (let index = 0; index < waves; index++) {
    const phase = index * 0.19 + seed * 0.01;
    const baseY = 70 + (index / (waves - 1)) * (height - 140);
    const commands: PathCommand[] = [];
    for (let x = -20; x <= width + 20; x += 12) {
      const y = baseY + Math.sin(x * 0.016 + phase) * 34 + Math.sin(x * 0.039 - phase * 0.7) * 11;
      commands.push(commands.length === 0 ? { type: "M", x, y } : { type: "L", x, y });
    }
    out.push(path({
      id: `${id}-wave-${index}`,
      frame: [0, 0, width, height],
      viewBox: { width, height },
      commands,
      style: { fill: "none", stroke: { color: palette[index % palette.length]!, width: index % 6 === 0 ? 1.8 : 1, opacity: 0.72 } },
      opacity: 0.95,
    }));
  }
  return out;
}

export interface BloomOptions {
  id: string;
  cx: number;
  cy: number;
  palette: readonly ColorValue[];
  seed?: number;
  petals?: number;
  minRadius?: number;
  maxRadius?: number;
}

export function radialBloom({ id, cx, cy, palette, seed = 19, petals = 84, minRadius = 150, maxRadius = 330 }: BloomOptions): AuthorChildren {
  const random = seeded(seed);
  const out: AuthorChild[] = [];
  for (let index = 0; index < petals; index++) {
    const angle = (index / petals) * TAU;
    const length = minRadius + random() * (maxRadius - minRadius);
    const width = 0.035 + random() * 0.075;
    const tip = polar(cx, cy, length, angle);
    const controlA = polar(cx, cy, length * 0.42, angle - width);
    const controlB = polar(cx, cy, length * 0.42, angle + width);
    const color = palette[index % palette.length]!;
    const commands: PathCommand[] = [
      { type: "M", x: cx, y: cy },
      { type: "Q", cx: controlA.x, cy: controlA.y, x: tip.x, y: tip.y },
      { type: "Q", cx: controlB.x, cy: controlB.y, x: cx, y: cy },
      { type: "Z" },
    ];
    out.push(path({
      id: `${id}-petal-${index}`,
      frame: [0, 0, 1280, 720],
      viewBox: { width: 1280, height: 720 },
      commands,
      style: {
        fill: { color, opacity: 0.12 + random() * 0.16 },
        stroke: { color, width: 0.9, opacity: 0.72 },
      },
      opacity: 0.9,
    }));
  }
  return out;
}

export interface DotMatrixOptions {
  id: string;
  width: number;
  height: number;
  palette: readonly ColorValue[];
  seed?: number;
  columns?: number;
  rows?: number;
}

export function dotMatrix({ id, width, height, palette, seed = 5, columns = 34, rows = 17 }: DotMatrixOptions): AuthorChildren {
  const out: AuthorChild[] = [];
  const marginX = 54;
  const marginY = 76;
  const cellW = (width - marginX * 2) / (columns - 1);
  const cellH = (height - marginY * 2) / (rows - 1);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const value = Math.sin(column * 0.42 + seed) + Math.cos(row * 0.37 - seed * 0.4) + Math.sin((column + row) * 0.21);
      const normalized = clamp((value + 3) / 6, 0, 1);
      const radius = 2.2 + normalized * 7.8;
      const x = marginX + column * cellW;
      const y = marginY + row * cellH;
      const color = palette[Math.min(palette.length - 1, Math.floor(normalized * palette.length))]!;
      out.push(ellipse({
        id: `${id}-dot-${row}-${column}`,
        frame: [x - radius, y - radius, radius * 2, radius * 2],
        style: { fill: { color, opacity: 0.45 + normalized * 0.55 }, stroke: "none" },
        opacity: 0.95,
      }));
    }
  }
  return out;
}

export interface ContourOptions {
  id: string;
  cx: number;
  cy: number;
  palette: readonly ColorValue[];
  seed?: number;
  rings?: number;
  points?: number;
}

export function contourLines({ id, cx, cy, palette, seed = 13, rings = 26, points = 120 }: ContourOptions): AuthorChildren {
  const out: AuthorChild[] = [];
  for (let ring = 0; ring < rings; ring++) {
    const phase = ring * 0.16 + seed * 0.03;
    const base = 34 + ring * 10.5;
    const commands: PathCommand[] = [];
    for (let point = 0; point <= points; point++) {
      const angle = (point / points) * TAU;
      const radius = base + Math.sin(angle * 3 + phase) * 17 + Math.cos(angle * 5 - phase * 0.8) * 10 + Math.sin(angle * 8 + phase * 1.4) * 4;
      const position = polar(cx, cy, radius, angle);
      commands.push(point === 0 ? { type: "M", x: position.x, y: position.y } : { type: "L", x: position.x, y: position.y });
    }
    out.push(path({
      id: `${id}-ring-${ring}`,
      frame: [0, 0, 1280, 720],
      viewBox: { width: 1280, height: 720 },
      commands,
      style: { fill: "none", stroke: { color: palette[ring % palette.length]!, width: ring % 5 === 0 ? 1.6 : 0.9, opacity: 0.68 } },
      opacity: 0.92,
    }));
  }
  return out;
}

export interface OrbitOptions {
  id: string;
  cx: number;
  cy: number;
  palette: readonly ColorValue[];
  seed?: number;
  rings?: number;
}

export function orbitDots({ id, cx, cy, palette, seed = 23, rings = 5 }: OrbitOptions): AuthorChildren {
  const random = seeded(seed);
  const out: AuthorChild[] = [];
  for (let ring = 0; ring < rings; ring++) {
    const count = 54 + ring * 18;
    const radius = 66 + ring * 39;
    for (let index = 0; index < count; index++) {
      const angle = (index / count) * TAU + ring * 0.17;
      const distorted = radius + Math.sin(angle * 3 + seed) * 6 + Math.cos(angle * 5 - ring) * 3;
      const position = polar(cx, cy, distorted, angle);
      const size = 1.8 + random() * 3.4;
      const color = palette[(index + ring) % palette.length]!;
      out.push(ellipse({
        id: `${id}-dot-${ring}-${index}`,
        frame: [position.x - size, position.y - size, size * 2, size * 2],
        style: { fill: { color, opacity: 0.55 + random() * 0.45 }, stroke: "none" },
      }));
    }
  }
  return out;
}
