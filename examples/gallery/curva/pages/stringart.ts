import { ellipse, path, rect, text, type PathCommand } from "@faslide/sdk";
import { polylineCommands, smoothCommands } from "../lib/math";
import { squareCorners, stringArtChords, stringArtEnvelopes } from "../lib/stringart";
import theme from "../theme";
import { plateSlide } from "../ui/frame";
import { platePanel } from "../ui/marks";

const CENTER = { x: 600, y: 436 };
const SIDE = 464;
const PER_CORNER = 28;

function chordsCommands(predicate: (corner: number, index: number) => boolean): PathCommand[] {
  const commands: PathCommand[] = [];
  for (const chord of stringArtChords(CENTER, SIDE, PER_CORNER)) {
    if (!predicate(chord.corner, chord.index)) continue;
    commands.push({ type: "M", x: Math.round(chord.a.x * 100) / 100, y: Math.round(chord.a.y * 100) / 100 });
    commands.push({ type: "L", x: Math.round(chord.b.x * 100) / 100, y: Math.round(chord.b.y * 100) / 100 });
  }
  return commands;
}

function envelopeCommands(): PathCommand[] {
  const arcs = stringArtEnvelopes(CENTER, SIDE, 44);
  const commands: PathCommand[] = [];
  for (const arc of arcs) commands.push(...polylineCommands(arc));
  return commands;
}

function starFillCommands(): PathCommand[] {
  const arcs = stringArtEnvelopes(CENTER, SIDE, 44);
  const outline = [...arcs[0]!.slice(0, -1), ...arcs[1]!.slice(0, -1), ...arcs[2]!.slice(0, -1), ...arcs[3]!.slice(0, -1)];
  return smoothCommands(outline, true);
}

export function stringArtSlide() {
  const corners = squareCorners(CENTER, SIDE);
  const half = SIDE / 2;

  return plateSlide({
    id: "string-art",
    page: "06 / 12",
    fig: "05",
    title: "STRING ART",
    cnTitle: "弦线包络",
    phrase: "28 根弦包出一条抛物线",
    footerRight: "FASLIDE — CURVA / 05",
    notes: "Curve stitching: on each corner, points spaced s along one edge are joined to points spaced L minus s along the adjacent edge. The family of chords envelopes the parabola root x plus root y equals root L. Four corners produce a rounded square built from four parabolic arcs.",
    children: [
      ...platePanel({ id: "string-art", fill: theme.colors.panel! }),
      path({
        id: "string-art-star-fill",
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: starFillCommands(),
        style: { fill: theme.colors.ultraSoft, stroke: "none" },
      }),
      rect({
        id: "string-art-frame",
        frame: [CENTER.x - half, CENTER.y - half, SIDE, SIDE],
        style: { fill: "none", stroke: { color: theme.colors.ink!, width: 1, opacity: 0.38, dasharray: "5 5" } },
      }),
      path({
        id: "string-art-chords",
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: chordsCommands((_corner, index) => !(index % 5 === 2)),
        style: { fill: "none", stroke: { color: theme.colors.ink!, width: 0.95, opacity: 0.44, linecap: "round" } },
      }),
      path({
        id: "string-art-chords-accent",
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: chordsCommands((_corner, index) => index % 5 === 2),
        style: { fill: "none", stroke: { color: theme.colors.vermilion!, width: 1.35, opacity: 0.92, linecap: "round" } },
      }),
      path({
        id: "string-art-envelope",
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: envelopeCommands(),
        style: { fill: "none", stroke: { color: theme.colors.ultra!, width: 2.7, linecap: "round", linejoin: "round" } },
      }),
      ...corners.map((corner, index) => ellipse({
        id: `string-art-corner-${index}`,
        frame: [corner.x - 5.5, corner.y - 5.5, 11, 11],
        style: { fill: theme.colors.vermilion, stroke: "none" },
      })),
      ...[
        { x: CENTER.x, y: CENTER.y - half },
        { x: CENTER.x + half, y: CENTER.y },
        { x: CENTER.x, y: CENTER.y + half },
        { x: CENTER.x - half, y: CENTER.y },
      ].map((point, index) => ellipse({
        id: `string-art-mid-${index}`,
        frame: [point.x - 4, point.y - 4, 8, 8],
        style: { fill: theme.colors.ink, stroke: { color: theme.colors.white!, width: 1 } },
      })),
      text({ id: "string-art-label-s", frame: [476, 176, 30, 16], text: "s", textStyle: { base: theme.textStyles.caption, color: theme.colors.ultra } }),
      text({ id: "string-art-label-l", frame: [318, 282, 46, 16], text: "L − s", textStyle: { base: theme.textStyles.caption, fontSize: 11, color: theme.colors.ultra } }),
    ],
  });
}
