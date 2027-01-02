import { ellipse, line, path, text } from "@faslide/sdk";
import { smoothCommands } from "../lib/math";
import theme from "../theme";
import { FOOTER_LEFT, PAGE, plateSlide } from "../ui/frame";

const RIBBON = { count: 34, centerY: 580, spread: 132, x0: 0, x1: PAGE.width };

function strandY(x: number, t: number): number {
  return (
    RIBBON.centerY +
    (t - 0.5) * RIBBON.spread +
    40 * Math.sin(x * 0.0052 + 0.6 + t * 1.15) +
    14 * Math.sin(x * 0.0125 - t * 2.2 + 0.4) +
    8 * Math.sin(x * 0.0031 + t * 0.7)
  );
}

function ribbonStrands() {
  const strands = [];
  for (let index = 0; index < RIBBON.count; index++) {
    const t = index / (RIBBON.count - 1);
    const points = [];
    for (let sample = 0; sample <= 100; sample++) {
      const x = RIBBON.x0 + ((RIBBON.x1 - RIBBON.x0) * sample) / 100;
      points.push({ x, y: strandY(x, t) });
    }
    let color = theme.colors.ink!;
    let width = 1.1;
    let opacity = 0.5;
    if (index < 12) {
      width = 1.0 + (index % 3) * 0.25;
      opacity = 0.3 + (index / 12) * 0.48;
    } else if (index < 22) {
      color = theme.colors.ultra!;
      width = 1.2 + ((index - 12) / 10) * 1.3;
      opacity = 0.55 + ((index - 12) / 10) * 0.4;
    } else if (index < 28) {
      width = 1.2;
      opacity = 0.4;
    } else {
      color = theme.colors.vermilion!;
      width = 1.2 + ((index - 28) / 6) * 1.5;
      opacity = 0.72 + ((index - 28) / 6) * 0.28;
    }
    strands.push(path({
      id: `cover-strand-${index}`,
      frame: [0, 0, PAGE.width, PAGE.height],
      viewBox: { width: PAGE.width, height: PAGE.height },
      commands: smoothCommands(points),
      style: { fill: "none", stroke: { color, width, opacity, linecap: "round" } },
    }));
  }
  return strands;
}

const BEADS: readonly [number, number, "white" | "vermilion"][] = [
  [31, 170, "white"],
  [33, 356, "white"],
  [17, 512, "white"],
  [20, 688, "white"],
  [32, 858, "white"],
  [29, 1024, "white"],
  [33, 268, "vermilion"],
  [30, 944, "vermilion"],
];

export function coverSlide() {
  const beads = BEADS.map(([index, x, kind], beadIndex) => {
    const t = index / (RIBBON.count - 1);
    const y = strandY(x, t);
    const radius = kind === "vermilion" ? 6 : 4.5;
    return ellipse({
      id: `cover-bead-${beadIndex}`,
      frame: [x - radius, y - radius, radius * 2, radius * 2],
      style: {
        fill: kind === "vermilion" ? theme.colors.vermilion : theme.colors.white,
        stroke: kind === "vermilion" ? "none" : { color: theme.colors.ink!, width: 1.3 },
      },
    });
  });

  const ringCenter = { x: 1024, y: 196 };
  const ringRadius = 104;

  return plateSlide({
    id: "cover",
    page: "01 / 12",
    footerLeft: FOOTER_LEFT,
    footerRight: "FASLIDE — CURVA / VOL. 01",
    notes: "Cover: CURVA masthead with a 34-strand ribbon field generated from three summed sines per strand.",
    children: [
      text({ id: "cover-title", frame: [48, 84, 980, 260], text: "CURVA", textStyle: theme.textStyles.hero }),
      ellipse({ id: "cover-ring", frame: [ringCenter.x - ringRadius, ringCenter.y - ringRadius, ringRadius * 2, ringRadius * 2], style: { fill: "none", stroke: { color: theme.colors.ink!, width: 1.2 } } }),
      ellipse({ id: "cover-disc", frame: [946, 118, 156, 156], style: { fill: theme.colors.vermilion, stroke: "none" } }),
      line({ id: "cover-vol-rule", from: [946, 314], to: [1144, 314], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
      text({ id: "cover-vol", frame: [946, 326, 200, 16], text: "VOL. 01 — TEN SYSTEMS", textStyle: theme.textStyles.labelStrong }),
      text({ id: "cover-lead", frame: [56, 356, 760, 36], text: "A FIELD ATLAS OF DRAWN CURVES", textStyle: theme.textStyles.lead }),
      text({ id: "cover-cn", frame: [56, 398, 760, 24], text: "十种曲线 · 全部由代码生成", textStyle: { base: theme.textStyles.subtitle, fontSize: 15.5, color: theme.colors.muted } }),
      ...ribbonStrands(),
      ...beads,
    ],
  });
}
