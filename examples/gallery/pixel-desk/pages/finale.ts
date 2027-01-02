import { rect, defineSlide, type Slide, text, type AuthorChild } from "@faslide/sdk";
import { floppyRows, PIXEL_PALETTE } from "../lib/art";
import { pixelArt } from "../lib/pixel";
import theme from "../theme";
import { pageMark } from "../ui/chrome";

const palette = [
  { name: "INK", hex: "#17202A", color: theme.colors.ink! },
  { name: "PAPER", hex: "#FBF5E6", color: theme.colors.paper! },
  { name: "TEAL", hex: "#2B7A78", color: theme.colors.teal! },
  { name: "SKY", hex: "#8FD3E8", color: theme.colors.sky! },
  { name: "CORAL", hex: "#E76F51", color: theme.colors.coral! },
  { name: "YELLOW", hex: "#F4C95D", color: theme.colors.yellow! },
  { name: "GREEN", hex: "#5FB878", color: theme.colors.green! },
  { name: "BLUE", hex: "#3F6FD1", color: theme.colors.blue! },
];

export function finaleSlide(): Slide {
  const swatches: AuthorChild[] = palette.flatMap((entry, index) => {
    const x = 48 + index * 76;
    return [
      rect({ id: `finale-swatch-edge-${index}`, frame: [x, 512, 56, 56], style: { fill: theme.colors.ink, stroke: "none" } }),
      rect({ id: `finale-swatch-${index}`, frame: [x + 3, 515, 50, 50], style: { fill: entry.color, stroke: "none" } }),
      text({ id: `finale-swatch-name-${index}`, frame: [x, 574, 72, 24], text: entry.name, textStyle: { base: theme.textStyles.small, color: theme.colors.ink! } }),
      text({ id: `finale-swatch-hex-${index}`, frame: [x, 598, 72, 24], text: entry.hex, textStyle: { base: theme.textStyles.small, color: theme.colors.greyDark!, fontSize: 16 } }),
    ];
  });

  return defineSlide({
    id: "finale",
    transition: { effect: "fade" },
    background: theme.colors.background,
    notes: [
      "Colophon. All artwork is native shapes and text; no screenshots or bitmaps.",
      "Fonts: 寒蝉点阵体 (SIL OFL 1.1) and BoutiqueBitmap9x9 1.9 (SIL OFL 1.1).",
      "Made with FaSlide.",
    ].join("\n"),
    children: [
      text({ id: "finale-kicker", frame: [48, 40, 520, 24], text: "PIXEL DESK / END OF SESSION", textStyle: theme.textStyles.uiLabel }),
      pageMark({ id: "finale-page", index: "12" }),
      text({ id: "finale-title", frame: [40, 84, 700, 104], text: "THANK YOU", textStyle: theme.textStyles.display }),
      text({ id: "finale-sub", frame: [48, 196, 560, 32], text: "FOR USING PIXEL DESK", textStyle: { base: theme.textStyles.ui, color: theme.colors.coral! } }),
      text({ id: "finale-cjk", frame: [48, 244, 560, 64], text: "再会，记得保存。", textStyle: theme.textStyles.displayCjk }),
      text({
        id: "finale-desc",
        frame: [48, 328, 560, 120],
        text: "12 个画面，全部由原生矩形、点阵文字和少量点击动画组成。没有截图，也没有位图。",
        textStyle: theme.textStyles.body,
      }),

      rect({ id: "finale-floppy-shadow", frame: [724, 116, 192, 192], style: { fill: theme.colors.paperShade, stroke: "none" } }),
      ...pixelArt({ id: "finale-floppy", rows: floppyRows(), palette: PIXEL_PALETTE, x: 716, y: 108, cell: 12 }),
      text({ id: "finale-floppy-label", frame: [692, 316, 240, 24], text: "KEEP THIS DISK", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.teal! }, textAlign: "center" }),
      text({ id: "finale-floppy-sub", frame: [672, 342, 280, 24], text: "12 PAGES · 1024×768 · 4:3", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.greyDark! }, textAlign: "center" }),

      text({ id: "finale-palette-label", frame: [48, 478, 440, 24], text: "SYSTEM PALETTE / KEY COLORS", textStyle: theme.textStyles.uiLabel }),
      ...swatches,

      rect({ id: "finale-rule", frame: [48, 650, 928, 2], style: { fill: theme.colors.ink, stroke: "none" } }),
      text({ id: "finale-stat-1", frame: [48, 668, 340, 32], text: "0 IMAGES · 100% NATIVE", textStyle: theme.textStyles.ui }),
      text({ id: "finale-stat-2", frame: [410, 668, 220, 32], text: "2 PIXEL FONTS", textStyle: { base: theme.textStyles.ui, color: theme.colors.teal! } }),
      text({ id: "finale-stat-3", frame: [660, 668, 316, 32], text: "MADE WITH FASLIDE", textStyle: { base: theme.textStyles.ui, color: theme.colors.coral! }, textAlign: "right" }),
      text({
        id: "finale-colophon",
        frame: [48, 716, 928, 24],
        text: "Fonts: 寒蝉点阵体 · BoutiqueBitmap9x9 1.9 (SIL OFL 1.1) · Every pixel is an editable PowerPoint rectangle.",
        textStyle: { base: theme.textStyles.small, color: theme.colors.greyDark! },
      }),
    ],
  });
}
