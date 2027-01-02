import { rect, defineSlide, type Slide, text } from "@faslide/sdk";
import { COLORS } from "../data/colors";
import { MARGIN, pageChrome } from "../ui/frame";
import theme, { paletteHex } from "../theme";

const COL_W = 444;
const COL_GAP = 48;
const ROW_H = 144;
const LIST_Y = 300;

export function overviewSlide(): Slide {
  const items = COLORS.flatMap((entry, index) => {
    const column = index < 6 ? 0 : 1;
    const row = index % 6;
    const x = MARGIN + column * (COL_W + COL_GAP);
    const y = LIST_Y + row * ROW_H;
    const page = String(index + 3).padStart(2, "0");
    return [
      rect({ id: `overview-chip-${entry.id}`, frame: [x, y, 84, 84], style: { fill: entry.hex, stroke: { color: paletteHex.ink, width: 1, opacity: 0.16 } } }),
      text({ id: `overview-name-${entry.id}`, frame: [x + 108, y - 2, 160, 44], text: entry.name, textStyle: { base: theme.textStyles.chipName, fontSize: 34 } }),
      text({ id: `overview-latin-${entry.id}`, frame: [x + 108, y + 48, 220, 20], text: entry.latin, textStyle: { base: theme.textStyles.latinSmall, fontSize: 13, color: paletteHex.muted } }),
      text({ id: `overview-hex-${entry.id}`, frame: [x + 108, y + 70, 140, 20], text: entry.hex, textStyle: { base: theme.textStyles.latinSmall, fontSize: 13, color: paletteHex.muted } }),
      text({ id: `overview-page-${entry.id}`, frame: [x + COL_W - 100, y, 100, 24], text: `P.${page}`, textStyle: theme.textStyles.micro, textAlign: "right" }),
    ];
  });

  return defineSlide({
    id: "overview",
    transition: { effect: "fade" },
    background: theme.colors.paper,
    notes: "卷首索引：十二种传统色按色系排列，每色一页（P.03–P.14）。",
    children: [
      ...pageChrome("overview", {
        left: "传统色 / CHINESE TRADITIONAL COLORS",
        right: "卷首 · 索引",
        footerLeft: "十二色 · 索引",
        footerRight: "FASLIDE / 2026",
      }),
      text({ id: "overview-title", frame: [MARGIN - 4, 96, 560, 110], text: "十二色", textStyle: theme.textStyles.indexTitle }),
      text({ id: "overview-lead", frame: [MARGIN, 210, 880, 44], text: "按色系排列，每色一页：色名、色值、对应古诗与浓淡五阶。", textStyle: theme.textStyles.note }),
      ...items,
    ],
  });
}
