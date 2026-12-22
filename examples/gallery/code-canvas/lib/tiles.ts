import { ellipse, group, line, path, roundRect, type AuthorChild, type AuthorChildren, type ColorValue, type PathCommand, type Size } from "@faslide/sdk";
import theme from "../theme";
import { TAU, polar, seeded } from "./math";

function miniMotif(id: string, type: number, frame: Size, palette: readonly ColorValue[], seed: number): AuthorChild[] {
  const random = seeded(seed);
  const cx = frame.width / 2;
  const cy = frame.height / 2;
  const out: AuthorChild[] = [];
  if (type === 0) {
    for (let ring = 0; ring < 5; ring++) {
      const size = 14 + ring * 10;
      out.push(ellipse({
        id: `${id}-ring-${ring}`,
        frame: [cx - size, cy - size, size * 2, size * 2],
        style: { fill: "none", stroke: { color: palette[ring % palette.length]!, width: 1.2, opacity: 0.8 } },
      }));
    }
  } else if (type === 1) {
    for (let index = 0; index < 8; index++) {
      const offset = 16 + index * 18;
      out.push(line({
        id: `${id}-line-${index}`,
        from: [offset, frame.height],
        to: [Math.min(frame.width, offset + frame.height), 0],
        style: { stroke: { color: palette[index % palette.length]!, width: 1.2, opacity: 0.75 } },
      }));
    }
  } else if (type === 2) {
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 4; column++) {
        const radius = 3 + random() * 5;
        const x = 28 + column * 38;
        const y = 22 + row * 28;
        out.push(ellipse({
          id: `${id}-dot-${row}-${column}`,
          frame: [x - radius, y - radius, radius * 2, radius * 2],
          style: { fill: palette[(row + column) % palette.length]!, stroke: "none" },
          opacity: 0.9,
        }));
      }
    }
  } else {
    for (let index = 0; index < 12; index++) {
      const angle = (index / 12) * TAU;
      const tip = polar(cx, cy, 52, angle);
      const control = polar(cx, cy, 26, angle + 0.25);
      const commands: PathCommand[] = [
        { type: "M", x: cx, y: cy },
        { type: "Q", cx: control.x, cy: control.y, x: tip.x, y: tip.y },
        { type: "Q", cx: control.x, cy: control.y, x: cx, y: cy },
        { type: "Z" },
      ];
      out.push(path({
        id: `${id}-petal-${index}`,
        frame: [0, 0, frame.width, frame.height],
        viewBox: { width: frame.width, height: frame.height },
        commands,
        style: { fill: { color: palette[index % palette.length]!, opacity: 0.22 }, stroke: { color: palette[index % palette.length]!, width: 0.8, opacity: 0.8 } },
      }));
    }
  }
  return out;
}

export interface ModularGridOptions {
  id: string;
  x: number;
  y: number;
  columns: number;
  rows: number;
  tileWidth: number;
  tileHeight: number;
  gap: number;
  palette: readonly ColorValue[];
  seed?: number;
}

export function modularGrid({ id, x, y, columns, rows, tileWidth, tileHeight, gap, palette, seed = 31 }: ModularGridOptions): AuthorChildren {
  const out: AuthorChild[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column;
      const frame = { x: x + column * (tileWidth + gap), y: y + row * (tileHeight + gap), width: tileWidth, height: tileHeight };
      const type = (index + seed) % 4;
      out.push(group({
        id: `${id}-tile-${index}`,
        frame: [frame.x, frame.y, frame.width, frame.height],
        children: [
          roundRect({
            id: `${id}-tile-${index}-bg`,
            frame: [0, 0, tileWidth, tileHeight],
            style: { fill: theme.colors.surface, stroke: { color: theme.colors.border, width: 1 }, borderRadius: 14 },
          }),
          ...miniMotif(`${id}-tile-${index}-motif`, type, { width: tileWidth, height: tileHeight }, palette, seed + index * 7),
        ],
      }));
    }
  }
  return out;
}

function truchetCommands(size: number, orientation: number): PathCommand[] {
  const half = size / 2;
  return orientation === 0
    ? [
        { type: "M", x: 0, y: half },
        { type: "C", c1x: 0, c1y: 0, c2x: half, c2y: 0, x: half, y: half },
        { type: "M", x: half, y: half },
        { type: "C", c1x: half, c1y: size, c2x: size, c2y: size, x: size, y: half },
      ]
    : [
        { type: "M", x: half, y: 0 },
        { type: "C", c1x: 0, c1y: 0, c2x: 0, c2y: half, x: half, y: half },
        { type: "M", x: half, y: half },
        { type: "C", c1x: size, c1y: half, c2x: size, c2y: size, x: half, y: size },
      ];
}

export interface TruchetOptions {
  id: string;
  x: number;
  y: number;
  columns: number;
  rows: number;
  size: number;
  gap: number;
  palette: readonly ColorValue[];
  seed?: number;
}

export function truchetTiles({ id, x, y, columns, rows, size, gap, palette, seed = 5 }: TruchetOptions): AuthorChildren {
  const random = seeded(seed);
  const out: AuthorChild[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column;
      const orientation = random() > 0.5 ? 1 : 0;
      const color = palette[Math.floor(random() * palette.length)]!;
      out.push(group({
        id: `${id}-tile-${index}`,
        frame: [x + column * (size + gap), y + row * (size + gap), size, size],
        children: [
          roundRect({
            id: `${id}-tile-${index}-bg`,
            frame: [0, 0, size, size],
            style: { fill: theme.colors.surface, stroke: { color: theme.colors.border, width: 1 }, borderRadius: 12 },
          }),
          path({
            id: `${id}-tile-${index}-arc`,
            frame: [0, 0, size, size],
            viewBox: { width: size, height: size },
            commands: truchetCommands(size, orientation),
            style: { fill: "none", stroke: { color, width: 3.4, opacity: 0.92 } },
          }),
        ],
      }));
    }
  }
  return out;
}

export interface CellularAutomatonOptions {
  id: string;
  x: number;
  y: number;
  columns: number;
  rows: number;
  cell: number;
  gap: number;
  palette: readonly ColorValue[];
  seed?: number;
  rule?: number;
}

export function cellularAutomaton({ id, x, y, columns, rows, cell, gap, palette, seed = 29, rule = 30 }: CellularAutomatonOptions): AuthorChildren {
  const random = seeded(seed);
  let current = Array.from({ length: columns }, () => random() > 0.42);
  const out: AuthorChild[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (!current[column]) continue;
      out.push(roundRect({
        id: `${id}-cell-${row}-${column}`,
        frame: [x + column * (cell + gap), y + row * (cell + gap), cell, cell],
        style: { fill: palette[(row + column) % palette.length]!, borderRadius: 4 },
        opacity: 0.72 + (row / rows) * 0.28,
      }));
    }
    const next = current.map((_, index) => {
      const left = current[(index - 1 + columns) % columns] ? 1 : 0;
      const center = current[index] ? 1 : 0;
      const right = current[(index + 1) % columns] ? 1 : 0;
      return ((rule >> ((left << 2) | (center << 1) | right)) & 1) === 1;
    });
    current = next;
  }
  return out;
}
