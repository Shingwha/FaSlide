import { rect, defineSlide, type Slide, text } from "@faslide/sdk";
import { COLORS } from "../data/colors";
import { MARGIN, pageChrome, sealNode } from "../ui/frame";
import theme, { paletteHex } from "../theme";

const CHIP_W = 216;
const CHIP_H = 168;
const GAP_X = 24;
const GAP_Y = 22;
const LABEL_H = 30;
const GRID_Y = 548;

export function coverSlide(): Slide {
  const chips = COLORS.flatMap((entry, index) => {
    const column = index % 4;
    const row = Math.floor(index / 4);
    const x = MARGIN + column * (CHIP_W + GAP_X);
    const y = GRID_Y + row * (CHIP_H + LABEL_H + GAP_Y);
    return [
      rect({ id: `cover-chip-${entry.id}`, frame: [x, y, CHIP_W, CHIP_H], style: { fill: entry.hex, stroke: { color: paletteHex.ink, width: 1, opacity: 0.16 } } }),
      text({ id: `cover-name-${entry.id}`, frame: [x, y + CHIP_H + 8, 120, 24], text: entry.name, textStyle: { base: theme.textStyles.chipName, fontSize: 20 } }),
      text({ id: `cover-hex-${entry.id}`, frame: [x + 120, y + CHIP_H + 10, CHIP_W - 120, 20], text: entry.hex, textStyle: { base: theme.textStyles.latinSmall, fontSize: 12, color: paletteHex.muted }, textAlign: "right" }),
    ];
  });

  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.paper,
    notes: [
      "传统色 — 十二种中国传统色：月白、柳色、翠色、碧色、苍色、黛色、玄色、胭脂、朱红、橙黄、鹅黄、松花。",
      "每色一页：色名、英文名、参考色值、对应古诗文、说明与浓淡五阶。",
      "所有色块与文字均为原生可编辑对象。",
      "字体：思源宋体（标题）、Hedvig Letters Sans（西文）、MiSans（正文）、霞鹜文楷（引文）。",
    ].join("\n"),
    children: [
      ...pageChrome("cover", {
        left: "FASLIDE / COLOR STUDIES / VOL. 01",
        right: "十二色 · 1080×1350",
        footerLeft: "传统色 · 十二色",
        footerRight: "FASLIDE / 2026",
      }),
      text({ id: "cover-title", frame: [MARGIN - 6, 120, 800, 260], text: "传统色", textStyle: theme.textStyles.cover }),
      text({ id: "cover-latin", frame: [MARGIN, 430, 860, 40], text: "CHINESE TRADITIONAL COLORS", textStyle: { base: theme.textStyles.latin, letterSpacing: 8 } }),
      text({ id: "cover-lead", frame: [MARGIN, 478, 860, 44], text: "十二种传统色 · 色名 · 色值 · 古诗 · 浓淡五阶", textStyle: theme.textStyles.note }),
      ...chips,
      ...sealNode("cover-seal", MARGIN, 1208, 40, "色"),
      text({ id: "cover-seal-note", frame: [MARGIN + 54, 1214, 520, 44], text: "取意于传统色名与古诗文", textStyle: theme.textStyles.note }),
    ],
  });
}
