import { path, type ColorValue, type PathCommand } from "@faslide/sdk";
import { contourBands, type GaussianBump } from "../lib/contour";
import theme from "../theme";
import { PLATE, plateSlide } from "../ui/frame";
import { platePanel } from "../ui/marks";

const BUMPS: readonly GaussianBump[] = [
  { x: 250, y: 590, height: 1.0, sigma: 130 },
  { x: 480, y: 330, height: 0.9, sigma: 104 },
  { x: 760, y: 540, height: 0.78, sigma: 120 },
  { x: 330, y: 260, height: 0.66, sigma: 88 },
  { x: 930, y: 260, height: 0.62, sigma: 96 },
  { x: 120, y: 380, height: 0.52, sigma: 80 },
  { x: 640, y: 640, height: 0.5, sigma: 80 },
  { x: 1010, y: 560, height: 0.56, sigma: 84 },
  { x: 640, y: 210, height: 0.45, sigma: 70 },
];

const LEVELS = Array.from({ length: 15 }, (_, index) => Number((0.06 + index * 0.06).toFixed(2)));

const STYLES: Record<"base" | "index" | "peak", { color: ColorValue; width: number; opacity: number }> = {
  base: { color: theme.colors.ink!, width: 1.0, opacity: 0.7 },
  index: { color: theme.colors.ultra!, width: 1.9, opacity: 0.95 },
  peak: { color: theme.colors.vermilion!, width: 2.6, opacity: 1 },
};

function contourPaths() {
  const bands = contourBands(BUMPS, { x: PLATE.x, y: PLATE.y, width: PLATE.width, height: PLATE.height }, LEVELS, 4);
  return bands.map((band) => {
    const commands: PathCommand[] = [];
    for (const [start, end] of band.segments) {
      commands.push({ type: "M", x: Math.round(start.x * 100) / 100, y: Math.round(start.y * 100) / 100 });
      commands.push({ type: "L", x: Math.round(end.x * 100) / 100, y: Math.round(end.y * 100) / 100 });
    }
    const style = STYLES[band.kind];
    return path({
      id: `contour-level-${band.level.toFixed(2)}`,
      frame: [0, 0, 1200, 800],
      viewBox: { width: 1200, height: 800 },
      commands,
      style: { fill: "none", stroke: { ...style, linecap: "round" } },
    });
  });
}

export function contourSlide() {
  return plateSlide({
    id: "contour",
    page: "03 / 12",
    fig: "02",
    title: "CONTOUR",
    cnTitle: "等高线",
    phrase: "高斯场上的 15 层等值线",
    footerRight: "FASLIDE — CURVA / 02",
    notes: "Nine Gaussian bumps summed into a scalar field, then solved on a 4 px grid with marching squares at 15 levels. Index contours are drawn every third level; the highest level is vermilion.",
    children: [
      ...platePanel({ id: "contour", fill: theme.colors.ultraSoft! }),
      ...contourPaths(),
    ],
  });
}
