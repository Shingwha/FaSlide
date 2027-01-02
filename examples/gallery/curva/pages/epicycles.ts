import { ellipse, group, line, path, text, type AuthorChild, type ColorValue } from "@faslide/sdk";
import {
  epicycleChain,
  exactSquareWave,
  squareWaveTrace,
  SQUARE_HARMONICS,
  type EpicycleTerm,
} from "../lib/epicycles";
import { polylineCommands, TAU } from "../lib/math";
import theme from "../theme";
import { plateSlide } from "../ui/frame";
import { platePanel } from "../ui/marks";

const CHAIN_CENTER = { x: 316, y: 436 };
const BASE_RADIUS = 116;
const THETA = 0.92;
const WAVE = { originX: 640, width: 450, baselineY: 436, samples: 340 };

function chainNodes(id: string, terms: readonly EpicycleTerm[], tipColor?: ColorValue): AuthorChild[] {
  const nodes: AuthorChild[] = [];
  terms.forEach((term, index) => {
    nodes.push(ellipse({
      id: `${id}-circle-${term.n}`,
      frame: [term.from.x - term.radius, term.from.y - term.radius, term.radius * 2, term.radius * 2],
      style: { fill: "none", stroke: { color: theme.colors.ink!, width: 1, opacity: 0.42 } },
    }));
    nodes.push(line({
      id: `${id}-spoke-${term.n}`,
      from: [term.from.x, term.from.y],
      to: [term.to.x, term.to.y],
      style: { stroke: { color: theme.colors.ink!, width: 1.4, opacity: 0.95 } },
    }));
    nodes.push(ellipse({
      id: `${id}-joint-${term.n}`,
      frame: [term.from.x - 2.8, term.from.y - 2.8, 5.6, 5.6],
      style: { fill: theme.colors.ink!, stroke: "none" },
    }));
    if (index === terms.length - 1 && tipColor) {
      nodes.push(ellipse({
        id: `${id}-tip`,
        frame: [term.to.x - 5, term.to.y - 5, 10, 10],
        style: { fill: tipColor, stroke: "none" },
      }));
    }
  });
  return nodes;
}

function wavePath(id: string, harmonics: readonly number[], color: ColorValue, width: number, extra: AuthorChild[] = []): AuthorChild[] {
  const points = squareWaveTrace({
    harmonics,
    baseRadius: BASE_RADIUS,
    originX: WAVE.originX,
    baselineY: WAVE.baselineY,
    width: WAVE.width,
    samples: WAVE.samples,
  });
  return [
    path({
      id,
      frame: [0, 0, 1200, 800],
      viewBox: { width: 1200, height: 800 },
      commands: polylineCommands(points),
      style: { fill: "none", stroke: { color, width, linecap: "round", linejoin: "round" } },
    }),
    ...extra,
  ];
}

export function epicyclesSlide() {
  const chain = epicycleChain(THETA, CHAIN_CENTER, BASE_RADIUS, SQUARE_HARMONICS);
  const waveX = WAVE.originX + (THETA / TAU) * WAVE.width;
  const exact = exactSquareWave({
    baseRadius: BASE_RADIUS,
    originX: WAVE.originX,
    baselineY: WAVE.baselineY,
    width: WAVE.width,
  });
  const stepAnimation = { effect: "fade" as const, start: "onClick" as const, duration: 460 };

  return plateSlide({
    id: "epicycles",
    page: "05 / 12",
    fig: "04",
    title: "EPICYCLES",
    cnTitle: "本轮",
    phrase: "方波的 3 / 6 / 8 项逼近",
    footerRight: "FASLIDE — CURVA / 04",
    notes: "Three clicks add harmonics to the Fourier series of a square wave: first n = 1, 3, 5; then 7, 9, 11; finally 13, 15. Each term is a circle of radius R/n attached to the tip of the previous one.",
    children: [
      ...platePanel({ id: "epicycles", fill: theme.colors.panel! }),
      line({ id: "epicycles-divider", from: [596, 186], to: [596, 686], style: { stroke: { color: theme.colors.ink!, width: 1, opacity: 0.16, dasharray: "3 6" } } }),
      line({ id: "epicycles-baseline", from: [WAVE.originX, WAVE.baselineY], to: [WAVE.originX + WAVE.width, WAVE.baselineY], style: { stroke: { color: theme.colors.ink!, width: 1, opacity: 0.22 } } }),
      path({
        id: "epicycles-target",
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: polylineCommands(exact),
        style: { fill: "none", stroke: { color: theme.colors.ink!, width: 1.5, opacity: 0.34, dasharray: "7 5" } },
      }),
      text({ id: "epicycles-target-label", frame: [WAVE.originX, 250, 300, 16], text: "TARGET — SQUARE WAVE", textStyle: { base: theme.textStyles.tiny, fontSize: 9.5, color: theme.colors.muted, letterSpacing: 1.6 } }),
      ellipse({ id: "epicycles-center", frame: [CHAIN_CENTER.x - 3.4, CHAIN_CENTER.y - 3.4, 6.8, 6.8], style: { fill: theme.colors.ink!, stroke: "none" } }),

      group({
        id: "epicycles-step-a",
        frame: [0, 0, 1200, 800],
        animation: stepAnimation,
        children: [
          ...chainNodes("epicycles-a", chain.terms.slice(0, 3)),
          ...wavePath("epicycles-wave-3", [1, 3, 5], theme.colors.ultra!, 2.8, [
            text({ id: "epicycles-label-3", frame: [WAVE.originX, 186, 200, 16], text: "N = 3 — ULTRA", textStyle: { base: theme.textStyles.tiny, fontSize: 9.5, color: theme.colors.ultra, letterSpacing: 1.4 } }),
          ]),
        ],
      }),
      group({
        id: "epicycles-step-b",
        frame: [0, 0, 1200, 800],
        animation: stepAnimation,
        children: [
          ...chainNodes("epicycles-b", chain.terms.slice(3, 6)),
          ...wavePath("epicycles-wave-6", [1, 3, 5, 7, 9, 11], theme.colors.vermilion!, 2.4, [
            text({ id: "epicycles-label-6", frame: [WAVE.originX, 204, 200, 16], text: "N = 6 — VERMILION", textStyle: { base: theme.textStyles.tiny, fontSize: 9.5, color: theme.colors.vermilion, letterSpacing: 1.4 } }),
          ]),
        ],
      }),
      group({
        id: "epicycles-step-c",
        frame: [0, 0, 1200, 800],
        animation: stepAnimation,
        children: [
          ...chainNodes("epicycles-c", chain.terms.slice(6, 8), theme.colors.vermilion!),
          ...wavePath("epicycles-wave-8", SQUARE_HARMONICS, theme.colors.ink!, 2.4, [
            text({ id: "epicycles-label-8", frame: [WAVE.originX, 222, 200, 16], text: "N = 8 — INK", textStyle: { base: theme.textStyles.tiny, fontSize: 9.5, color: theme.colors.ink, letterSpacing: 1.4 } }),
          ]),
          line({ id: "epicycles-guide-h", from: [chain.tip.x, chain.tip.y], to: [waveX, chain.tip.y], style: { stroke: { color: theme.colors.ink!, width: 1.1, opacity: 0.55, dasharray: "3 4" } } }),
          line({ id: "epicycles-guide-v", from: [waveX, WAVE.baselineY - 122], to: [waveX, WAVE.baselineY + 122], style: { stroke: { color: theme.colors.ink!, width: 1.1, opacity: 0.38, dasharray: "3 4" } } }),
          ellipse({ id: "epicycles-wave-point", frame: [waveX - 5.6, chain.tip.y - 5.6, 11.2, 11.2], style: { fill: theme.colors.vermilion, stroke: { color: theme.colors.ink!, width: 1.2 } } }),
        ],
      }),
    ],
  });
}
