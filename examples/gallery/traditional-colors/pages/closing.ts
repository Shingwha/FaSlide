import { rect, defineSlide, type Slide, text } from "@faslide/sdk";
import { COLORS } from "../data/colors";
import { CONTENT_W, MARGIN, pageChrome, sealNode } from "../ui/frame";
import theme, { paletteHex } from "../theme";

const GAP = 10;

export function closingSlide(): Slide {
  const chipW = (CONTENT_W - GAP * (COLORS.length - 1)) / COLORS.length;
  const stripY = 880;
  const chips = COLORS.flatMap((entry, index) => {
    const x = MARGIN + index * (chipW + GAP);
    return [
      rect({
        id: `closing-chip-${entry.id}`,
        frame: [x, stripY, chipW, 130],
        style: { fill: entry.hex, stroke: { color: paletteHex.ink, width: 1, opacity: 0.16 } },
      }),
      text({
        id: `closing-name-${entry.id}`,
        frame: [x - 6, stripY + 144, chipW + 12, 24],
        text: entry.name,
        textStyle: { base: theme.textStyles.chipName, fontSize: 15, letterSpacing: 1 },
        textAlign: "center",
      }),
    ];
  });

  return defineSlide({
    id: "colophon",
    transition: { effect: "fade" },
    background: theme.colors.paper,
    notes: [
      "卷尾：传统色 · 十二色。",
      "色值：页面所标 HEX / RGB 为 sRGB 参考近似值，供屏幕与数字设计参考。",
      "色名：取自古代织物、矿物、颜料与自然物象的传统称谓。",
      "诗句：每页配一句与颜色相应的古诗文，诗句中均含该色名或色字，出处见页面标注。",
      "字体：思源宋体（标题）、Hedvig Letters Sans（西文）、MiSans（正文）、霞鹜文楷（引文）。",
      "FaSlide · 15 pages · 1080×1350 · 4:5",
    ].join("\n"),
    children: [
      ...pageChrome("colophon", {
        left: "传统色 / CHINESE TRADITIONAL COLORS",
        right: "卷尾",
        footerLeft: "传统色 · 十二色",
        footerRight: "FASLIDE / 2026",
      }),
      text({ id: "closing-title", frame: [MARGIN - 6, 200, 800, 260], text: "传统色", textStyle: theme.textStyles.cover }),
      text({ id: "closing-latin", frame: [MARGIN, 500, 860, 40], text: "CHINESE TRADITIONAL COLORS", textStyle: { base: theme.textStyles.latin, letterSpacing: 8 } }),
      text({ id: "closing-line", frame: [MARGIN, 552, 860, 44], text: "十二色，取意于传统色名与古诗文。", textStyle: theme.textStyles.note }),
      ...sealNode("closing-seal", MARGIN, 660, 56, "色"),
      ...chips,
    ],
  });
}
