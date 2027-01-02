import { path, text, type ColorValue, type PathCommand } from "@faslide/sdk";
import { fitTransform, polylineCommands } from "../lib/math";
import { surfaceMesh } from "../lib/surface";
import theme from "../theme";
import { PLATE, plateSlide } from "../ui/frame";
import { platePanel } from "../ui/marks";

const SURFACE = { extent: 7.4, zScale: 2.7, yaw: 0.55, pitch: 0.95 } as const;
const BOX = { width: 900, height: 470, centerX: 600, centerY: 436 };

export function surfaceSlide() {
  const mesh = surfaceMesh({ ...SURFACE, lines: 37, samples: 64 });
  const all = [...mesh.xLines.flat(), ...mesh.yLines.flat()];
  const fit = fitTransform(all, BOX);
  const family = (lines: readonly (readonly { x: number; y: number }[])[]): PathCommand[] =>
    lines.flatMap((line) => polylineCommands(line.map(fit)));

  const xBase = mesh.xLines.filter((_, index) => index % 4 !== 0);
  const xHighlight = mesh.xLines.filter((_, index) => index % 4 === 0);
  const yBase = mesh.yLines.filter((_, index) => index % 4 !== 0);
  const yHighlight = mesh.yLines.filter((_, index) => index % 4 === 0);

  const layer = (id: string, commands: PathCommand[], color: ColorValue, width: number, opacity: number) => path({
    id,
    frame: [0, 0, 1200, 800],
    viewBox: { width: 1200, height: 800 },
    commands,
    style: { fill: "none", stroke: { color, width, opacity, linecap: "round", linejoin: "round" } },
  });

  return plateSlide({
    id: "surface",
    page: "11 / 12",
    fig: "10",
    title: "SURFACE",
    cnTitle: "曲面",
    phrase: "正弦波面的线框投影",
    footerRight: "FASLIDE — CURVA / 10",
    notes: "Wireframe of z = sin(sqrt(x^2 + y^2)) over a square domain, projected with a 32-degree yaw and a 54-degree pitch. Two families of 37 profiles form the mesh; every fourth profile is highlighted in ultramarine and ink.",
    children: [
      ...platePanel({ id: "surface", fill: theme.colors.panel! }),
      layer("surface-y-base", family(yBase), theme.colors.ink!, 0.85, 0.38),
      layer("surface-x-base", family(xBase), theme.colors.ink!, 0.9, 0.46),
      layer("surface-y-highlight", family(yHighlight), theme.colors.ink!, 1.5, 0.8),
      layer("surface-x-highlight", family(xHighlight), theme.colors.ultra!, 1.6, 0.9),
      text({ id: "surface-caption", frame: [PLATE.x + 16, PLATE.y + PLATE.height - 26, 480, 16], text: "z = sin√(x² + y²) · 37 × 37 LINES · 64 SAMPLES", textStyle: { base: theme.textStyles.tiny, fontSize: 9.5, color: theme.colors.muted, letterSpacing: 1.3 } }),
    ],
  });
}
