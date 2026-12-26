import { ellipse, path, type PathCommand } from "@faslide/sdk";
import { lerp, polylineCommands } from "../lib/math";
import { parastichyArms, phyllotaxisSeeds } from "../lib/phyllotaxis";
import theme from "../theme";
import { plateSlide } from "../ui/frame";
import { platePanel } from "../ui/marks";

const CENTER = { x: 600, y: 436 };
const SEED_COUNT = 520;
const MAX_RADIUS = 270;
const DISC_RADIUS = 226;
const INSIDE_LIMIT = 212;
const PARASTICHY = 21;

function armCommands(): PathCommand[] {
  const seeds = phyllotaxisSeeds({ cx: CENTER.x, cy: CENTER.y, count: SEED_COUNT, maxRadius: MAX_RADIUS });
  const commands: PathCommand[] = [];
  for (const arm of parastichyArms(seeds, PARASTICHY)) commands.push(...polylineCommands(arm));
  return commands;
}

function seedDots() {
  const seeds = phyllotaxisSeeds({ cx: CENTER.x, cy: CENTER.y, count: SEED_COUNT, maxRadius: MAX_RADIUS });
  return seeds.map((seed) => {
    const radiusPx = lerp(3.4, 1.45, seed.t);
    const radius = Math.hypot(seed.x - CENTER.x, seed.y - CENTER.y);
    const inside = radius <= INSIDE_LIMIT;
    return ellipse({
      id: `phyllo-seed-${seed.n}`,
      frame: [seed.x - radiusPx, seed.y - radiusPx, radiusPx * 2, radiusPx * 2],
      style: {
        fill: inside ? { color: theme.colors.lightOnNight!, opacity: 0.96 } : { color: theme.colors.ink!, opacity: 0.86 },
        stroke: "none",
      },
    });
  });
}

export function phyllotaxisSlide() {
  return plateSlide({
    id: "phyllotaxis",
    page: "08 / 12",
    fig: "07",
    title: "PHYLLOTAXIS",
    cnTitle: "叶序",
    phrase: "520 颗种子与黄金角 137.5077°",
    footerRight: "FASLIDE — CURVA / 07",
    notes: "Vogel's model: seed n sits at radius c times root n and angle n times the golden angle 137.5077 degrees. Ultramarine lines join consecutive members of the 21-parastichy family, n to n plus 21.",
    children: [
      ...platePanel({ id: "phyllotaxis", fill: theme.colors.panel! }),
      ellipse({ id: "phyllo-disc", frame: [CENTER.x - DISC_RADIUS, CENTER.y - DISC_RADIUS, DISC_RADIUS * 2, DISC_RADIUS * 2], style: { fill: theme.colors.vermilion, stroke: "none" } }),
      path({
        id: "phyllo-arms",
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: armCommands(),
        style: { fill: "none", stroke: { color: theme.colors.ultra!, width: 1.25, opacity: 0.86, linecap: "round", linejoin: "round" } },
      }),
      ...seedDots(),
      ellipse({ id: "phyllo-rim", frame: [CENTER.x - DISC_RADIUS, CENTER.y - DISC_RADIUS, DISC_RADIUS * 2, DISC_RADIUS * 2], style: { fill: "none", stroke: { color: theme.colors.ink!, width: 1.5 } } }),
    ],
  });
}
