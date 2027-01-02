import { defineSlide, type AuthorChild, type ColorValue } from "@faslide/sdk";
import { palette } from "./lib/config";
import { contourLines, dotMatrix, flowField, harmonicWaves, radialBloom } from "./lib/fields";
import { voxelCity } from "./lib/isometric";
import { dragonCurve, fractalTree, moire, particleNetwork, spirograph } from "./lib/organic";
import { cellularAutomaton, modularGrid, truchetTiles } from "./lib/tiles";
import theme from "./theme";
import { SlideFrame } from "./ui/frame";

interface PatternSpec {
  id: string;
  title: string;
  seed: number;
  code: string;
  render: (colors: readonly ColorValue[], seed: number) => AuthorChild;
}

const patterns: PatternSpec[] = [
  {
    id: "flow",
    title: "Flow Field",
    seed: 28,
    code: "flowField({ seed: 28, lines: 36, steps: 42 })",
    render: (colors, seed) => flowField({ id: "flow", width: 1280, height: 720, palette: colors, seed, lines: 36, steps: 42 }),
  },
  {
    id: "waves",
    title: "Harmonic Waves",
    seed: 29,
    code: "harmonicWaves({ seed: 29, waves: 42 })",
    render: (colors, seed) => harmonicWaves({ id: "waves", width: 1280, height: 720, palette: colors, seed, waves: 42 }),
  },
  {
    id: "bloom",
    title: "Radial Bloom",
    seed: 30,
    code: "radialBloom({ seed: 30, petals: 96 })",
    render: (colors, seed) => radialBloom({ id: "bloom", cx: 640, cy: 360, palette: colors, seed, petals: 96, minRadius: 120, maxRadius: 310 }),
  },
  {
    id: "dots",
    title: "Dot Matrix",
    seed: 31,
    code: "dotMatrix({ seed: 31, columns: 34, rows: 17 })",
    render: (colors, seed) => dotMatrix({ id: "dots", width: 1280, height: 720, palette: colors, seed, columns: 34, rows: 17 }),
  },
  {
    id: "contours",
    title: "Contours",
    seed: 32,
    code: "contourLines({ seed: 32, rings: 26, points: 120 })",
    render: (colors, seed) => contourLines({ id: "contours", cx: 640, cy: 360, palette: colors, seed, rings: 26, points: 120 }),
  },
  {
    id: "modular",
    title: "Modular System",
    seed: 33,
    code: "modularGrid({ columns: 6, rows: 4, seed: 33 })",
    render: (colors, seed) => modularGrid({ id: "modular", x: 77, y: 104, columns: 6, rows: 4, tileWidth: 176, tileHeight: 120, gap: 14, palette: colors, seed }),
  },
  {
    id: "truchet",
    title: "Truchet Tiles",
    seed: 34,
    code: "truchetTiles({ columns: 11, rows: 6, seed: 34 })",
    render: (colors, seed) => truchetTiles({ id: "truchet", x: 128, y: 96, columns: 11, rows: 6, size: 84, gap: 10, palette: colors, seed }),
  },
  {
    id: "tree",
    title: "Fractal Tree",
    seed: 35,
    code: "fractalTree({ seed: 35, depth: 8, length: 165 })",
    render: (colors, seed) => fractalTree({ id: "tree", cx: 640, baseY: 640, palette: colors, seed, depth: 8, length: 165 }),
  },
  {
    id: "dragon",
    title: "Dragon Curve",
    seed: 0,
    code: "dragonCurve({ iterations: 10, chunks: 4 })",
    render: (colors) => dragonCurve({ id: "dragon", x: 80, y: 100, width: 1120, height: 520, palette: colors, iterations: 10 }),
  },
  {
    id: "cellular",
    title: "Cellular Automaton",
    seed: 37,
    code: "cellularAutomaton({ seed: 37, rule: 30, columns: 44 })",
    render: (colors, seed) => cellularAutomaton({ id: "cellular", x: 112, y: 100, columns: 44, rows: 21, cell: 20, gap: 4, palette: colors, seed, rule: 30 }),
  },
  {
    id: "moire",
    title: "Moiré",
    seed: 38,
    code: "moire({ seed: 38, rings: 64 })",
    render: (colors, seed) => moire({ id: "moire", cx: 640, cy: 360, palette: colors, seed, rings: 64 }),
  },
  {
    id: "particles",
    title: "Particle Network",
    seed: 39,
    code: "particleNetwork({ seed: 39, count: 88, maxDistance: 150 })",
    render: (colors, seed) => particleNetwork({ id: "particles", x: 80, y: 100, width: 1120, height: 520, palette: colors, seed, count: 88, maxDistance: 150 }),
  },
  {
    id: "city",
    title: "Voxel City",
    seed: 40,
    code: "voxelCity({ seed: 40, grid: 9, cubeHeight: 28 })",
    render: (colors, seed) => voxelCity({ id: "city", originX: 640, originY: 220, grid: 9, tileWidth: 58, tileHeight: 30, cubeHeight: 28, palette: colors, seed }),
  },
  {
    id: "spiro",
    title: "Spirograph",
    seed: 0,
    code: "spirograph({ layers: 9, points: 840 })",
    render: (colors) => spirograph({ id: "spiro", cx: 640, cy: 360, palette: colors, layers: 9, points: 840 }),
  },
];

export const patternSlides = patterns.map((pattern, index) => defineSlide({
  id: pattern.id,
  transition: { effect: "fade" },
  background: theme.colors.background,
  children: [
    pattern.render(palette, pattern.seed),
    SlideFrame({
      id: `${pattern.id}-frame`,
      index: String(index + 1).padStart(2, "0"),
      title: pattern.title,
      code: pattern.code,
    }),
  ],
}));
