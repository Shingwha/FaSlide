import { ellipse, line, path, type AuthorChild, type ColorValue, type PathCommand } from "@faslide/sdk";
import { kochSnowflake } from "./koch";
import { fitTransform, lerp, polylineCommands, smoothCommands, TAU } from "./math";
import { phyllotaxisSeeds } from "./phyllotaxis";
import { stringArtChords, stringArtEnvelopes } from "./stringart";
import { superformulaPoints } from "./superformula";
import { surfaceMesh } from "./surface";

const FRAME: readonly [number, number, number, number] = [0, 0, 1200, 800];
const VIEW = { width: 1200, height: 800 };

const INK = "#141414";
const ULTRA = "#2140FF";
const VERMILION = "#FF4A1F";
const ULTRA_SOFT = "#DCE2FF";
const PAPER = "#F2F4F7";

function strokePath(id: string, commands: PathCommand[], color: ColorValue, width: number, opacity = 1): AuthorChild {
  return path({
    id,
    frame: FRAME,
    viewBox: VIEW,
    commands,
    style: { fill: "none", stroke: { color, width, opacity, linecap: "round", linejoin: "round" } },
  });
}

export function flowGlyph(x: number, y: number, id: string): AuthorChild[] {
  const cy = y + 18;
  return [0, 1, 2, 3, 4].map((index) => {
    const points = [];
    for (let sample = 0; sample <= 60; sample++) {
      const px = x + (220 * sample) / 60;
      const local = px - x;
      points.push({
        x: px,
        y: cy + (index - 2) * 5.2 + 4.6 * Math.sin(local * 0.036 + index * 0.7 + 0.4) + 2 * Math.sin(local * 0.082 - index * 0.5),
      });
    }
    const accent = index === 2;
    const color = accent ? VERMILION : index % 2 === 1 ? ULTRA : INK;
    return strokePath(`${id}-flow-${index}`, smoothCommands(points), color, accent ? 1.5 : 1, accent ? 0.95 : index % 2 === 1 ? 0.85 : 0.6);
  });
}

export function contourGlyph(x: number, y: number, id: string): AuthorChild[] {
  const cx = x + 110;
  const cy = y + 18;
  const rings: readonly { radius: number; color: ColorValue; width: number; opacity: number; phase: number }[] = [
    { radius: 34, color: INK, width: 1.1, opacity: 0.72, phase: 0.2 },
    { radius: 23, color: ULTRA, width: 1.5, opacity: 0.95, phase: 1.1 },
    { radius: 12, color: VERMILION, width: 1.7, opacity: 1, phase: 2.0 },
  ];
  return rings.map((ring, ringIndex) => {
    const points = [];
    for (let sample = 0; sample < 64; sample++) {
      const theta = (TAU * sample) / 64;
      const radius = ring.radius * (1 + 0.16 * Math.sin(2 * theta + ring.phase) + 0.1 * Math.sin(3 * theta + ring.phase * 1.7));
      points.push({ x: cx + radius * Math.cos(theta) * 2.45, y: cy + radius * Math.sin(theta) * 0.4 });
    }
    return strokePath(`${id}-contour-${ringIndex}`, smoothCommands(points, true), ring.color, ring.width, ring.opacity);
  });
}

export function harmonographGlyph(x: number, y: number, id: string): AuthorChild[] {
  const cx = x + 110;
  const cy = y + 18;
  const points = [];
  for (let sample = 0; sample <= 240; sample++) {
    const t = (18 * sample) / 240;
    points.push({
      x: cx + 72 * Math.sin(2 * t + 0.3) * Math.exp(-0.018 * t) + 32 * Math.sin(3.01 * t + 1.1) * Math.exp(-0.03 * t),
      y: cy + 12 * Math.sin(3 * t + 0.8) * Math.exp(-0.018 * t) + 5 * Math.sin(4.02 * t + 2.2) * Math.exp(-0.03 * t),
    });
  }
  return [strokePath(`${id}-harmonograph`, smoothCommands(points), ULTRA, 1.3, 0.92)];
}

export function epicyclesGlyph(x: number, y: number, id: string): AuthorChild[] {
  const cy = y + 18;
  const nodes: AuthorChild[] = [];
  let cursor = { x: x + 36, y: cy };
  for (const n of [1, 3, 5]) {
    const radius = 15 / n;
    const angle = n * 0.9;
    const to = { x: cursor.x + radius * Math.cos(angle), y: cursor.y + radius * Math.sin(angle) };
    nodes.push(ellipse({ id: `${id}-epi-circle-${n}`, frame: [cursor.x - radius, cursor.y - radius, radius * 2, radius * 2], style: { fill: "none", stroke: { color: INK, width: 0.9, opacity: 0.5 } } }));
    nodes.push(line({ id: `${id}-epi-spoke-${n}`, from: [cursor.x, cursor.y], to: [to.x, to.y], style: { stroke: { color: INK, width: 1.1, opacity: 0.9 } } }));
    cursor = to;
  }
  const points = [];
  for (let sample = 0; sample <= 120; sample++) {
    const theta = (TAU * sample) / 120;
    points.push({
      x: x + 72 + (144 * sample) / 120,
      y: cy - 12 * (Math.sin(theta) + Math.sin(3 * theta) / 3 + Math.sin(5 * theta) / 5),
    });
  }
  nodes.push(strokePath(`${id}-epi-wave`, polylineCommands(points), ULTRA, 1.4));
  return nodes;
}

export function stringArtGlyph(x: number, y: number, id: string): AuthorChild[] {
  const cy = y + 18;
  const nodes: AuthorChild[] = [];
  [x + 36, x + 110, x + 184].forEach((cx, centerIndex) => {
    const center = { x: cx, y: cy };
    const chordCommands: PathCommand[] = [];
    for (const chord of stringArtChords(center, 34, 8)) {
      chordCommands.push({ type: "M", x: Math.round(chord.a.x * 100) / 100, y: Math.round(chord.a.y * 100) / 100 });
      chordCommands.push({ type: "L", x: Math.round(chord.b.x * 100) / 100, y: Math.round(chord.b.y * 100) / 100 });
    }
    nodes.push(strokePath(`${id}-string-chords-${centerIndex}`, chordCommands, INK, 0.8, 0.68));
    const envelopeCommands: PathCommand[] = [];
    for (const arc of stringArtEnvelopes(center, 34, 14)) envelopeCommands.push(...polylineCommands(arc));
    nodes.push(strokePath(`${id}-string-envelope-${centerIndex}`, envelopeCommands, ULTRA, 1.2));
  });
  return nodes;
}

export function kochGlyph(x: number, y: number, id: string): AuthorChild[] {
  const specs: readonly [number, number, ColorValue, number][] = [
    [x + 40, 1, VERMILION, 1.3],
    [x + 110, 2, INK, 1.2],
    [x + 180, 3, ULTRA, 1.15],
  ];
  return specs.map(([cx, order, color, width], index) => {
    const fit = fitTransform(kochSnowflake(order), { width: 30, height: 28, centerX: cx, centerY: y + 18 });
    return strokePath(`${id}-koch-${index}`, polylineCommands(kochSnowflake(order).map(fit), true), color, width, 0.95);
  });
}

export function phyllotaxisGlyph(x: number, y: number, id: string): AuthorChild[] {
  const cy = y + 18;
  const nodes: AuthorChild[] = [];
  const discs: readonly [number, ColorValue, string][] = [
    [x + 56, VERMILION, "a"],
    [x + 164, ULTRA, "b"],
  ];
  for (const [cx, color, key] of discs) {
    nodes.push(ellipse({ id: `${id}-phyllo-disc-${key}`, frame: [cx - 15, cy - 15, 30, 30], style: { fill: color, stroke: "none" } }));
    const seeds = phyllotaxisSeeds({ cx, cy, count: 44, maxRadius: 13.5 });
    seeds.forEach((seed) => {
      const radius = lerp(1.8, 0.85, seed.t);
      nodes.push(ellipse({
        id: `${id}-phyllo-seed-${key}-${seed.n}`,
        frame: [seed.x - radius, seed.y - radius, radius * 2, radius * 2],
        style: { fill: PAPER, stroke: "none" },
      }));
    });
  }
  return nodes;
}

export function superformulaGlyph(x: number, y: number, id: string): AuthorChild[] {
  const cy = y + 18;
  const first = superformulaPoints(x + 70, cy, 15, { m: 5, n1: 0.4, n2: 7, n3: 7 }, 140);
  const second = superformulaPoints(x + 150, cy, 15, { m: 8, n1: 0.8, n2: 7, n3: 7 }, 140);
  return [
    strokePath(`${id}-super-a`, polylineCommands(first, true), ULTRA, 1.4),
    path({
      id: `${id}-super-b`,
      frame: FRAME,
      viewBox: VIEW,
      commands: polylineCommands(second, true),
      style: { fill: ULTRA_SOFT, stroke: { color: INK, width: 1.2, linejoin: "round" } },
    }),
  ];
}

export function ribbonGlyph(x: number, y: number, id: string): AuthorChild[] {
  const bands: readonly [ColorValue, number][] = [
    [ULTRA, 0.72],
    [VERMILION, 0.62],
    [INK, 0.32],
  ];
  return bands.map(([color, opacity], index) => {
    const top = [];
    const bottom = [];
    for (let sample = 0; sample <= 36; sample++) {
      const px = x + (220 * sample) / 36;
      const local = px - x;
      const py = y + 7 + index * 9.5 + 3.2 * Math.sin(local * 0.05 + index * 1.3) + 1.2 * Math.sin(local * 0.11 - index * 0.8);
      top.push({ x: px, y: py });
      bottom.push({ x: px, y: py + 7.5 });
    }
    return path({
      id: `${id}-ribbon-${index}`,
      frame: FRAME,
      viewBox: VIEW,
      commands: polylineCommands([...top, ...bottom.reverse()], true),
      style: { fill: { color, opacity }, stroke: "none" },
    });
  });
}

export function surfaceGlyph(x: number, y: number, id: string): AuthorChild[] {
  const mesh = surfaceMesh({ extent: 7.4, zScale: 2.7, yaw: 0.55, pitch: 0.95, lines: 11, samples: 18 });
  const all = [...mesh.xLines.flat(), ...mesh.yLines.flat()];
  const fit = fitTransform(all, { width: 196, height: 30, centerX: x + 110, centerY: y + 18 });
  const family = (lines: readonly (readonly { x: number; y: number }[])[]) => lines.flatMap((line) => polylineCommands(line.map(fit)));
  return [
    strokePath(`${id}-surface-y`, family(mesh.yLines), INK, 0.75, 0.35),
    strokePath(`${id}-surface-x`, family(mesh.xLines.filter((_, index) => index % 3 !== 0)), INK, 0.85, 0.55),
    strokePath(`${id}-surface-hi`, family(mesh.xLines.filter((_, index) => index % 3 === 0)), ULTRA, 1.15, 0.95),
  ];
}
