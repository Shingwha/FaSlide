import { ellipse, path } from "@faslide/sdk";
import { harmonographPoints, type HarmonographParams } from "../lib/harmonograph";
import { smoothCommands } from "../lib/math";
import theme from "../theme";
import { plateSlide } from "../ui/frame";
import { tickMarks } from "../ui/marks";

const CENTER = { x: 600, y: 436 };

const MAIN: HarmonographParams = {
  cx: CENTER.x,
  cy: CENTER.y,
  scale: 152,
  tMax: 84,
  knots: 680,
  ax: [1.0, 0.52],
  fx: [2.0, 3.01],
  px: [0.3, 1.1],
  dx: [0.011, 0.019],
  ay: [1.0, 0.48],
  fy: [3.0, 4.02],
  py: [0.7, 2.2],
  dy: [0.013, 0.021],
};

const WARM: HarmonographParams = {
  ...MAIN,
  tMax: 30,
  knots: 300,
  px: [1.05, 0.35],
  py: [1.55, 1.0],
};

export function harmonographSlide() {
  const mainCommands = smoothCommands(harmonographPoints(MAIN));
  const warmCommands = smoothCommands(harmonographPoints(WARM));
  const guideRadius = 246;

  return plateSlide({
    id: "harmonograph",
    page: "04 / 12",
    fig: "03",
    title: "HARMONOGRAPH",
    cnTitle: "谐振仪",
    phrase: "两对阻尼摆的轨迹",
    tone: "night",
    footerRight: "FASLIDE — CURVA / 03",
    notes: "Two damped pendulums per axis: x uses 2 and 3.01 rad/s, y uses 3 and 4.02 rad/s. The near-integer ratios make the rosette precess while exponential decay draws it inward. The first 30 seconds are drawn in vermilion.",
    children: [
      ellipse({ id: "harmonograph-guide", frame: [CENTER.x - guideRadius, CENTER.y - guideRadius, guideRadius * 2, guideRadius * 2], style: { fill: "none", stroke: { color: theme.colors.nightLine!, width: 1, dasharray: "3 7" } } }),
      ...tickMarks({ id: "harmonograph-ticks", cx: CENTER.x, cy: CENTER.y, radius: guideRadius, color: theme.colors.mutedOnNight!, size: 10, width: 1.1 }),
      path({
        id: "harmonograph-glow",
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: mainCommands,
        style: { fill: "none", stroke: { color: theme.colors.ultraOnNight!, width: 5.5, opacity: 0.18, linecap: "round" } },
      }),
      path({
        id: "harmonograph-warm",
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: warmCommands,
        style: { fill: "none", stroke: { color: theme.colors.vermilionOnNight!, width: 1.05, opacity: 0.86, linecap: "round" } },
      }),
      path({
        id: "harmonograph-main",
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: mainCommands,
        style: { fill: "none", stroke: { color: theme.colors.lightOnNight!, width: 1.25, opacity: 0.9, linecap: "round" } },
      }),
    ],
  });
}
