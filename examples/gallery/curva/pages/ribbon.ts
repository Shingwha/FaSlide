import { group, path, rect, type AuthorChild, type ColorValue } from "@faslide/sdk";
import { polylineCommands } from "../lib/math";
import { ribbonBands, type RibbonBand, type RibbonScheme } from "../lib/ribbon";
import theme from "../theme";
import { PLATE, plateSlide } from "../ui/frame";

interface SchemeStyle {
  colors: readonly [ColorValue, ColorValue, ColorValue];
  opacity: number;
}

const SCHEMES: Record<RibbonScheme, SchemeStyle> = {
  deep: { colors: ["#0E1540", "#2140FF", "#FF4A1F"], opacity: 0.72 },
  cool: { colors: ["#1E36D8", "#5470FF", "#A9B8FF"], opacity: 0.6 },
  warm: { colors: ["#FF4A1F", "#FF7A45", "#FFC7AD"], opacity: 0.54 },
  paper: { colors: ["#F2F4F7", "#B9C4FF", "#2140FF"], opacity: 0.44 },
};

function bandNodes(band: RibbonBand): AuthorChild[] {
  const scheme = SCHEMES[band.scheme];
  const nodes: AuthorChild[] = [
    path({
      id: `ribbon-band-${band.index}`,
      frame: [0, 0, 1200, 800],
      viewBox: { width: 1200, height: 800 },
      commands: polylineCommands(band.outline, true),
      style: {
        fill: {
          kind: "linearGradient",
          angle: 0,
          stops: [
            { position: 0, color: scheme.colors[0], opacity: scheme.opacity },
            { position: 0.55, color: scheme.colors[1], opacity: scheme.opacity },
            { position: 1, color: scheme.colors[2], opacity: scheme.opacity },
          ],
        },
        stroke: "none",
      },
    }),
  ];
  if (band.index % 4 === 1) {
    nodes.push(path({
      id: `ribbon-highlight-${band.index}`,
      frame: [0, 0, 1200, 800],
      viewBox: { width: 1200, height: 800 },
      commands: polylineCommands(band.top),
      style: { fill: "none", stroke: { color: theme.colors.lightOnNight!, width: 1.1, opacity: 0.4, linecap: "round" } },
    }));
  }
  return nodes;
}

export function ribbonSlide() {
  const bands = ribbonBands({ x: PLATE.x, y: PLATE.y, width: PLATE.width, height: PLATE.height });
  const layerAnimation = { effect: "fadeIn" as const, start: "onClick" as const, duration: 520 };
  const layers: readonly (readonly RibbonBand[])[] = [0, 1, 2].map((layer) =>
    bands.filter((band) => band.layer === layer).sort((left, right) => (left.scheme === "paper" ? 1 : 0) - (right.scheme === "paper" ? 1 : 0) || left.index - right.index),
  );

  return plateSlide({
    id: "ribbon",
    page: "10 / 12",
    fig: "09",
    title: "RIBBON",
    cnTitle: "波带",
    phrase: "30 条正弦叠成的极光",
    tone: "night",
    footerRight: "FASLIDE — CURVA / 09",
    notes: "Thirty wave bands, each a two-sine curve closed with its upward offset copy. Translucent three-stop linear gradients blend the overlaps into aurora-like ribbons. Three clicks reveal the deep, cool, then warm and paper layers.",
    children: [
      rect({ id: "ribbon-frame", frame: [PLATE.x, PLATE.y, PLATE.width, PLATE.height], style: { fill: "none", stroke: { color: theme.colors.nightLine!, width: 1 } } }),
      ...layers.map((layerBands, layerIndex) => group({
        id: `ribbon-layer-${layerIndex}`,
        frame: [0, 0, 1200, 800],
        animation: layerAnimation,
        children: layerBands.flatMap((band) => bandNodes(band)),
      })),
    ],
  });
}
