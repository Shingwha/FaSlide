import { line, rect, text, type AuthorChild } from "@faslide/sdk";
import {
  contourGlyph,
  epicyclesGlyph,
  flowGlyph,
  harmonographGlyph,
  kochGlyph,
  phyllotaxisGlyph,
  ribbonGlyph,
  stringArtGlyph,
  surfaceGlyph,
  superformulaGlyph,
} from "../lib/glyphs";
import theme from "../theme";
import { plateSlide } from "../ui/frame";

interface Row {
  number: string;
  title: string;
  cn: string;
  glyph: (x: number, y: number, id: string) => AuthorChild[];
}

const ROWS: readonly Row[] = [
  { number: "01", title: "FLOW FIELD", cn: "流场", glyph: flowGlyph },
  { number: "02", title: "CONTOUR", cn: "等高线", glyph: contourGlyph },
  { number: "03", title: "HARMONOGRAPH", cn: "谐振仪", glyph: harmonographGlyph },
  { number: "04", title: "EPICYCLES", cn: "本轮", glyph: epicyclesGlyph },
  { number: "05", title: "STRING ART", cn: "弦线包络", glyph: stringArtGlyph },
  { number: "06", title: "KOCH", cn: "科赫雪花", glyph: kochGlyph },
  { number: "07", title: "PHYLLOTAXIS", cn: "叶序", glyph: phyllotaxisGlyph },
  { number: "08", title: "SUPERFORMULA", cn: "超公式", glyph: superformulaGlyph },
  { number: "09", title: "RIBBON", cn: "波带", glyph: ribbonGlyph },
  { number: "10", title: "SURFACE", cn: "曲面", glyph: surfaceGlyph },
];

const GRID = { colX: [56, 616], colWidth: 528, startY: 196, rowHeight: 88 };
const SWATCHES: readonly [`#${string}`, string][] = [
  ["#F2F4F7", "GROUND"],
  ["#111214", "INK"],
  ["#2140FF", "ULTRA"],
  ["#FF4A1F", "VERMILION"],
  ["#0D0F13", "NIGHT"],
];

function footerStrip(): AuthorChild[] {
  const nodes: AuthorChild[] = [
    line({ id: "index-strip-rule", from: [56, 660], to: [1144, 660], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
  ];
  SWATCHES.forEach(([color], index) => {
    nodes.push(rect({
      id: `index-swatch-${index}`,
      frame: [56 + index * 26, 676, 18, 18],
      style: { fill: color, stroke: { color: theme.colors.line!, width: 0.9 } },
    }));
  });
  nodes.push(text({ id: "index-palette", frame: [206, 678, 520, 14], text: "PALETTE — GROUND · INK · ULTRA · VERMILION · NIGHT", textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.4 } }));
  nodes.push(text({ id: "index-type", frame: [744, 678, 400, 14], text: "HEDVIG LETTERS SANS + MISANS · 1200 × 800", textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.4 }, textAlign: "right" }));
  return nodes;
}

export function indexSlide() {
  const items: AuthorChild[] = [];
  ROWS.forEach((row, index) => {
    const x0 = GRID.colX[index % 2]!;
    const y = GRID.startY + Math.floor(index / 2) * GRID.rowHeight;
    items.push(text({ id: `index-no-${row.number}`, frame: [x0, y + 8, 34, 16], text: row.number, textStyle: theme.textStyles.figLabel }));
    items.push(text({ id: `index-title-${row.number}`, frame: [x0 + 38, y + 3, 214, 26], text: row.title, textStyle: { base: theme.textStyles.caption, fontSize: 18, color: theme.colors.ink, letterSpacing: 0.5 } }));
    items.push(text({ id: `index-cn-${row.number}`, frame: [x0 + 38, y + 31, 214, 16], text: row.cn, textStyle: { base: theme.textStyles.tiny, fontSize: 11, color: theme.colors.muted, letterSpacing: 1.2 } }));
    items.push(...row.glyph(x0 + 252, y + 14, `index-glyph-${row.number}`));
    items.push(line({ id: `index-rule-${row.number}`, from: [x0, y + GRID.rowHeight], to: [x0 + GRID.colWidth, y + GRID.rowHeight], style: { stroke: { color: theme.colors.line!, width: 1 } } }));
  });

  return plateSlide({
    id: "index",
    page: "12 / 12",
    footerRight: "FASLIDE — CURVA / INDEX",
    notes: "Index of the ten curve systems with a miniature code-drawn glyph for each plate, plus a single palette and type strip.",
    children: [
      text({ id: "index-heading", frame: [54, 66, 420, 64], text: "INDEX", textStyle: theme.textStyles.display }),
      text({ id: "index-subtitle", frame: [56, 134, 600, 22], text: "十个系统 · 曲线图鉴", textStyle: { base: theme.textStyles.subtitle, fontSize: 14, color: theme.colors.muted, letterSpacing: 1.2 } }),
      ...items,
      ...footerStrip(),
    ],
  });
}
