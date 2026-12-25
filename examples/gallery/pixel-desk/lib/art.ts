import type { ColorValue } from "@faslide/sdk";
import { PixelGrid } from "./pixel";

export const PIXEL_PALETTE: Readonly<Record<string, ColorValue>> = {
  "#": "#17202A",
  o: "#FFFDF7",
  p: "#FBF5E6",
  d: "#E7D9BD",
  y: "#F4C95D",
  c: "#E76F51",
  r: "#C4502F",
  t: "#2B7A78",
  T: "#1B5453",
  s: "#8FD3E8",
  g: "#5FB878",
  G: "#9BE38F",
  b: "#3F6FD1",
  k: "#C9C2B2",
  K: "#8D8676",
  n: "#0D1B14",
};

export function cursorRows(): string[] {
  return [
    "#...........",
    "##..........",
    "#o#.........",
    "#oo#........",
    "#ooo#.......",
    "#oooo#......",
    "#ooooo#.....",
    "#oooooo#....",
    "#ooooooo#...",
    "#oooooooo#..",
    "#ooooo#####.",
    "#oo#oo#.....",
    "#o#.#oo#....",
    "##..#oo#....",
    "#....#oo#...",
    ".....#oo#...",
    "......#o#...",
    ".......#....",
  ];
}

export function floppyRows(): string[] {
  return [
    "################",
    "#bbbb#kkkk#bbbb#",
    "#bbbb#kKKk#bbbb#",
    "#bbbb#kKKk#bbbb#",
    "#bbbb#kkkk#bbbb#",
    "#bbbbbbbbbbbbbb#",
    "#bbbbbbbbbbbbbb#",
    "#b############b#",
    "#b#oooooooooo#b#",
    "#b#oooooooooo#b#",
    "#b#oo######oo#b#",
    "#b#oooooooooo#b#",
    "#b#oooooooooo#b#",
    "#b#oooooooooo#b#",
    "#b############b#",
    "################",
  ];
}

export function smileyRows(dead = false): string[] {
  return [
    "..########..",
    ".#yyyyyyyy#.",
    "#yyyyyyyyyy#",
    dead ? "#y#y#yy#y#y#" : "#yy#yyyy#yy#",
    dead ? "#yy#yyyy#yy#" : "#yy#yyyy#yy#",
    "#yyyyyyyyyy#",
    "#yyyyyyyyyy#",
    "#y#yyyyyy#y#",
    "#yy######yy#",
    ".#yyyyyyyy#.",
    "..########..",
    "............",
  ];
}

export function flowerRows(): string[] {
  const grid = new PixelGrid(24, 24);
  // stem and leaves
  for (let y = 12; y < 24; y++) {
    grid.set(12, y, "g");
    grid.set(11, y, "#");
  }
  grid.line(10, 21, 6, 18, "#");
  grid.line(7, 19, 10, 20, "g");
  grid.line(13, 20, 17, 17, "#");
  grid.line(14, 19, 16, 18, "g");
  // petals
  const cx = 12;
  const cy = 9;
  for (let index = 0; index < 6; index++) {
    const angle = (index / 6) * Math.PI * 2 - Math.PI / 2;
    const px = Math.round(cx + Math.cos(angle) * 5.2);
    const py = Math.round(cy + Math.sin(angle) * 5.2);
    grid.circle(px, py, 3.4, "#");
    grid.circle(px, py, 2.5, "c");
  }
  grid.circle(cx, cy, 2.9, "#");
  grid.circle(cx, cy, 2, "y");
  return grid.rows();
}

export function landscapeRows(seed = 3): string[] {
  const columns = 36;
  const rowsCount = 26;
  const grid = new PixelGrid(columns, rowsCount, "s");
  // sun
  grid.circle(27, 7, 4.2, "y");
  grid.set(25, 5, "o");
  // clouds
  const clouds = [
    { x: 4, y: 6 },
    { x: 16, y: 4 },
  ];
  for (const cloud of clouds) {
    grid.fill(cloud.x + 1, cloud.y, 4, 1, "o");
    grid.fill(cloud.x, cloud.y + 1, 6, 2, "o");
    grid.fill(cloud.x + 4, cloud.y + 1, 2, 1, "o");
  }
  // far ridge
  for (let x = 0; x < columns; x++) {
    const wave = Math.sin(x * 0.34 + 1.2 + seed * 0.07) * 2.3 + Math.sin(x * 0.17 + 0.4) * 1.7;
    const top = Math.max(11, Math.min(18, 15 - Math.round(wave)));
    for (let y = top; y < rowsCount; y++) grid.set(x, y, "T");
  }
  // near ridge
  for (let x = 0; x < columns; x++) {
    const wave = Math.sin(x * 0.43 + 2.4) * 2.2 + Math.sin(x * 0.21 + 1.1) * 1.4;
    const top = Math.max(15, Math.min(21, 19 - Math.round(wave)));
    for (let y = top; y < rowsCount; y++) grid.set(x, y, "t");
  }
  // ground
  grid.fill(0, 22, columns, 4, "g");
  grid.fill(0, 22, columns, 1, "G");
  // small house
  grid.fill(24, 20, 4, 3, "o");
  grid.fill(23, 19, 6, 1, "c");
  grid.set(25, 21, "#");
  grid.set(26, 21, "#");
  return grid.rows();
}

export function wallpaperRows(): string[] {
  const columns = 32;
  const rowsCount = 24;
  const grid = new PixelGrid(columns, rowsCount, "s");
  grid.circle(24, 6, 4.4, "y");
  grid.set(22, 4, "o");
  // clouds
  grid.fill(11, 2, 4, 1, "o");
  grid.fill(10, 3, 7, 2, "o");
  grid.fill(16, 8, 4, 1, "o");
  grid.fill(15, 9, 6, 2, "o");
  // far ridge
  for (let x = 0; x < columns; x++) {
    const wave = Math.sin(x * 0.38 + 1.4) * 2.4 + Math.sin(x * 0.19 + 0.3) * 1.6;
    const top = Math.max(10, Math.min(16, 13 - Math.round(wave)));
    for (let y = top; y < rowsCount; y++) grid.set(x, y, "T");
  }
  // near ridge
  for (let x = 0; x < columns; x++) {
    const wave = Math.sin(x * 0.47 + 2.6) * 2.3 + Math.sin(x * 0.23 + 1.2) * 1.3;
    const top = Math.max(14, Math.min(19, 17 - Math.round(wave)));
    for (let y = top; y < rowsCount; y++) grid.set(x, y, "t");
  }
  // ground
  grid.fill(0, 19, columns, 5, "g");
  grid.fill(0, 19, columns, 1, "G");
  // tiny house
  grid.fill(21, 17, 4, 3, "o");
  grid.fill(20, 16, 6, 1, "c");
  grid.set(22, 18, "#");
  grid.set(23, 18, "#");
  return grid.rows();
}

export type DesktopIcon = "computer" | "folder" | "document" | "paint" | "terminal" | "trash" | "gear" | "search" | "help" | "power";

export function desktopIconRows(kind: DesktopIcon): string[] {
  const grid = new PixelGrid(14, 14);
  if (kind === "computer") {
    grid.fill(1, 1, 12, 9, "#");
    grid.fill(2, 2, 10, 7, "s");
    grid.fill(2, 2, 10, 1, "b");
    grid.fill(8, 4, 2, 2, "y");
    grid.fill(4, 7, 5, 1, "t");
    grid.fill(5, 10, 4, 2, "#");
    grid.fill(3, 12, 8, 2, "#");
    grid.fill(4, 12, 6, 1, "o");
  } else if (kind === "folder") {
    grid.fill(1, 2, 5, 2, "#");
    grid.fill(2, 3, 3, 1, "y");
    grid.fill(1, 4, 12, 9, "#");
    grid.fill(2, 5, 10, 7, "y");
    grid.fill(2, 5, 10, 1, "o");
  } else if (kind === "document") {
    grid.fill(2, 1, 10, 12, "#");
    grid.fill(3, 2, 8, 10, "o");
    grid.fill(4, 4, 6, 1, "c");
    grid.fill(4, 6, 6, 1, "k");
    grid.fill(4, 8, 5, 1, "k");
    grid.fill(4, 10, 4, 1, "k");
  } else if (kind === "paint") {
    grid.fill(1, 2, 12, 9, "#");
    grid.fill(2, 3, 10, 7, "p");
    grid.circle(5, 6, 1.4, "c");
    grid.circle(8, 5, 1.2, "y");
    grid.circle(9, 8, 1.2, "b");
    grid.circle(5, 8, 1, "g");
    grid.line(10, 11, 12, 13, "#");
    grid.line(9, 12, 11, 13, "c");
  } else if (kind === "terminal") {
    grid.fill(1, 2, 12, 10, "#");
    grid.fill(2, 3, 10, 8, "T");
    grid.set(4, 5, "G");
    grid.set(5, 6, "G");
    grid.set(4, 7, "G");
    grid.fill(7, 8, 3, 1, "G");
  } else if (kind === "trash") {
    grid.fill(5, 1, 4, 1, "#");
    grid.fill(3, 2, 8, 2, "#");
    grid.fill(3, 4, 8, 1, "k");
    grid.fill(2, 5, 10, 8, "#");
    grid.fill(3, 6, 8, 6, "k");
    grid.fill(4, 7, 1, 4, "#");
    grid.fill(6, 7, 1, 4, "#");
    grid.fill(9, 7, 1, 4, "#");
  } else if (kind === "gear") {
    grid.circle(7, 7, 5.2, "#");
    grid.fill(6, 1, 2, 2, "#");
    grid.fill(6, 11, 2, 2, "#");
    grid.fill(1, 6, 2, 2, "#");
    grid.fill(11, 6, 2, 2, "#");
    grid.circle(7, 7, 2.6, "p");
    grid.circle(7, 7, 1.2, "c");
  } else if (kind === "search") {
    grid.circle(6, 6, 4.4, "#");
    grid.circle(6, 6, 2.8, "p");
    grid.line(8, 8, 12, 12, "#");
    grid.line(9, 8, 12, 11, "b");
  } else if (kind === "help") {
    grid.circle(7, 7, 6, "#");
    grid.circle(7, 7, 4.8, "y");
    grid.fill(7, 3, 1, 2, "#");
    grid.fill(6, 4, 1, 1, "#");
    grid.fill(8, 4, 1, 1, "#");
    grid.fill(7, 6, 1, 2, "#");
    grid.fill(7, 9, 1, 2, "#");
  } else if (kind === "power") {
    grid.circle(7, 7, 5.6, "#");
    grid.circle(7, 7, 4, "p");
    grid.fill(5, 1, 4, 3, "p");
    grid.fill(6, 2, 2, 5, "c");
  } else {
    grid.fill(2, 2, 10, 10, "c");
  }
  return grid.rows();
}

export function startFlagRows(): string[] {
  return [
    "ccc.cccc",
    "ccc.cccc",
    "ccc.cccc",
    "ccc.cccc",
    "bbb.gggg",
    "bbb.gggg",
    "bbb.gggg",
    "bbb.gggg",
  ];
}
