import { rect, defineSlide, type Slide, text, type AuthorChild, type ColorValue } from "@faslide/sdk";
import { landscapeRows, PIXEL_PALETTE } from "../lib/art";
import { pixelArt } from "../lib/pixel";
import theme from "../theme";
import { pixelCursor, pixelWindow } from "../ui/chrome";

function spark(id: string, x: number, y: number, color: ColorValue, arm = 8, thickness = 4): AuthorChild[] {
  return [
    rect({ id: `${id}-v`, frame: [x + arm - thickness / 2, y, thickness, arm * 2], style: { fill: color, stroke: "none" } }),
    rect({ id: `${id}-h`, frame: [x, y + arm - thickness / 2, arm * 2, thickness], style: { fill: color, stroke: "none" } }),
  ];
}

function keyboard(): AuthorChild[] {
  const nodes: AuthorChild[] = [
    rect({ id: "cover-kb-shadow", frame: [592, 560, 336, 64], style: { fill: theme.colors.paperShade, stroke: "none" } }),
    rect({ id: "cover-kb-edge", frame: [584, 552, 336, 64], style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: "cover-kb-face", frame: [588, 556, 328, 56], style: { fill: theme.colors.paper, stroke: "none" } }),
  ];
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 12; column++) {
      const accent = (row === 0 && column === 0) || (row === 2 && column === 11);
      const color = row === 0 && column === 0 ? theme.colors.coral : row === 2 && column === 11 ? theme.colors.yellow : theme.colors.white;
      nodes.push(rect({
        id: `cover-key-${row}-${column}`,
        frame: [610 + column * 24, 562 + row * 16, 20, 10],
        style: { fill: color, stroke: accent ? { color: theme.colors.ink!, width: 1 } : "none" },
      }));
    }
  }
  return nodes;
}

export function coverSlide(): Slide {
  const screen = pixelWindow({
    id: "cover-mini",
    frame: [728, 278, 190, 106],
    title: "PIXEL DESK",
    shadow: false,
    buttons: false,
  });

  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.background,
    notes: [
      "PIXEL DESK — cover.",
      "A fictional 1990s desktop operating system drawn entirely with native PowerPoint rectangles and pixel fonts.",
      "Fonts: 寒蝉点阵体 (SIL OFL 1.1) and BoutiqueBitmap9x9 1.9 (SIL OFL 1.1).",
      "No screenshots or raster images are used.",
    ].join("\n"),
    children: [
      ...spark("cover-spark-a", 520, 92, theme.colors.coral!, 7, 4),
      ...spark("cover-spark-b", 980, 132, theme.colors.teal!, 5, 4),
      ...spark("cover-spark-c", 514, 644, theme.colors.yellow!, 6, 4),
      ...spark("cover-spark-d", 976, 652, theme.colors.coral!, 8, 4),

      text({ id: "cover-kicker", frame: [48, 40, 520, 24], text: "FASLIDE / PIXEL SYSTEM / V1.0", textStyle: theme.textStyles.uiLabel }),
      text({ id: "cover-title-a", frame: [40, 88, 500, 104], text: "PIXEL", textStyle: theme.textStyles.display }),
      text({ id: "cover-title-b", frame: [40, 186, 500, 104], text: "DESK", textStyle: theme.textStyles.display }),
      text({ id: "cover-cjk", frame: [48, 312, 420, 64], text: "像素桌面", textStyle: theme.textStyles.displayCjk }),
      rect({ id: "cover-rule", frame: [48, 398, 96, 8], style: { fill: theme.colors.coral, stroke: "none" } }),
      text({
        id: "cover-desc",
        frame: [48, 426, 440, 112],
        text: "只用原生形状和点阵字搭出的复古操作系统。12 个画面，从开机到关机。",
        textStyle: theme.textStyles.body,
      }),
      text({ id: "cover-meta", frame: [48, 566, 440, 24], text: "12 PAGES · 1024×768 · 4:3", textStyle: theme.textStyles.uiSmall }),
      text({ id: "cover-meta-2", frame: [48, 594, 440, 24], text: "NATIVE SHAPES · ZERO IMAGES", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.teal } }),
      text({ id: "cover-cta", frame: [48, 668, 440, 24], text: "CLICK TO BOOT →", textStyle: { base: theme.textStyles.uiLabel, color: theme.colors.coral } }),

      rect({ id: "cover-monitor-shadow", frame: [560, 152, 400, 330], style: { fill: theme.colors.paperShade, stroke: "none" } }),
      rect({ id: "cover-monitor-body", frame: [552, 144, 400, 330], style: { fill: theme.colors.ink, stroke: "none" } }),
      rect({ id: "cover-screen", frame: [572, 164, 360, 260], style: { fill: theme.colors.sky, stroke: "none" } }),
      ...pixelArt({ id: "cover-landscape", rows: landscapeRows(5), palette: PIXEL_PALETTE, x: 572, y: 164, cell: 10 }),
      ...screen.nodes,
      text({ id: "cover-mini-text", frame: [screen.client.x + 12, screen.client.y + 12, 140, 24], text: "HELLO!", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.ink! } }),
      ...pixelCursor({ id: "cover-cursor", x: 862, y: 358, cell: 2 }),
      text({ id: "cover-bezel-label", frame: [588, 438, 160, 24], text: "PIXEL FD-1024", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.paper } }),
      rect({ id: "cover-led", frame: [900, 444, 12, 12], style: { fill: theme.colors.coral, stroke: "none" } }),
      rect({ id: "cover-vent-a", frame: [844, 438, 24, 4], style: { fill: theme.colors.inkSoft, stroke: "none" } }),
      rect({ id: "cover-vent-b", frame: [844, 446, 24, 4], style: { fill: theme.colors.inkSoft, stroke: "none" } }),
      rect({ id: "cover-vent-c", frame: [844, 454, 24, 4], style: { fill: theme.colors.inkSoft, stroke: "none" } }),

      rect({ id: "cover-stand", frame: [712, 474, 80, 34], style: { fill: theme.colors.ink, stroke: "none" } }),
      rect({ id: "cover-base", frame: [648, 508, 208, 18], style: { fill: theme.colors.ink, stroke: "none" } }),
      ...keyboard(),
      text({ id: "cover-caption", frame: [552, 632, 400, 24], text: "MODEL FD-1024 / 16 COLORS / 4:3", textStyle: theme.textStyles.uiSmall, textAlign: "center" }),
    ],
  });
}
