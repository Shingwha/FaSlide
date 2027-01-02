import { defineSlide, type Slide, text } from "@faslide/sdk";
import { box, dot } from "../lib/draw";
import { renderIcon } from "../lib/icons";
import theme from "../theme";
import { footerNodes } from "../ui/frame";

function pill(id: string, x: number, label: string, width: number) {
  return [
    box(`${id}-bg`, x, 604, width, 40, { fill: theme.colors.surface, stroke: theme.colors.line, width: 1.5, radius: 20 }),
    text({
      id: `${id}-text`,
      frame: [x, 615, width, 18],
      text: label,
      textStyle: { fontFamily: theme.fonts.display, fontSize: 13, lineHeight: 1.2, color: theme.colors.ink, letterSpacing: 1.2 },
      textAlign: "center",
    }),
  ];
}

export function coverSlide(): Slide {
  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.background,
    notes: [
      "SHAPE SYSTEM — cover.",
      "Twelve modern shots made entirely from native PowerPoint shapes and text: icons, icon construction, shape language, workspace illustration, music player, weather UI, finance dashboard, UI kit, logo marks, inverted icon set and colophon.",
      "Fonts: Liter, MiSans (SIL OFL / free commercial use).",
    ].join("\n"),
    children: [
      dot("cover-halo", 800, 492, 272, 272, "#E8EEF7"),
      dot("cover-ring", 884, 272, 66, 66, "none", { stroke: theme.colors.mint!, width: 26 }),
      dot("cover-blue", 716, 404, 140, 140, theme.colors.blue!, { stroke: theme.colors.surface!, width: 14 }),
      box("cover-coral", 760, 420, 230, 230, { fill: theme.colors.coral!, stroke: theme.colors.surface!, width: 14, radius: 60 }),
      box("cover-amber", 620, 642, 300, 100, { fill: theme.colors.amber!, stroke: theme.colors.surface!, width: 14, radius: 50 }),
      dot("cover-ink", 912, 690, 44, 44, theme.colors.ink!, { stroke: theme.colors.surface!, width: 10 }),
      ...renderIcon("plus", { id: "cover-plus", x: 588, y: 248, size: 56, line: theme.colors.ink!, fill: theme.colors.surface!, accent: theme.colors.coral!, accent2: theme.colors.amber! }),
      box("cover-toolbar", 616, 758, 328, 84, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 26 }),
      ...renderIcon("sun", { id: "cover-tool-sun", x: 640, y: 778, size: 44, line: theme.colors.ink!, fill: theme.colors.surface!, accent: theme.colors.amber!, accent2: theme.colors.coral! }),
      ...renderIcon("camera", { id: "cover-tool-camera", x: 700, y: 778, size: 44, line: theme.colors.ink!, fill: theme.colors.surface!, accent: theme.colors.blue!, accent2: theme.colors.coral! }),
      ...renderIcon("chat", { id: "cover-tool-chat", x: 760, y: 778, size: 44, line: theme.colors.ink!, fill: theme.colors.surface!, accent: theme.colors.mint!, accent2: theme.colors.blue! }),
      ...renderIcon("heart", { id: "cover-tool-heart", x: 820, y: 778, size: 44, line: theme.colors.ink!, fill: theme.colors.surface!, accent: theme.colors.coral!, accent2: theme.colors.amber! }),
      ...renderIcon("pin", { id: "cover-tool-pin", x: 880, y: 778, size: 44, line: theme.colors.ink!, fill: theme.colors.surface!, accent: theme.colors.coral!, accent2: theme.colors.blue! }),

      text({ id: "cover-kicker", frame: [64, 76, 520, 18], text: "FASLIDE / SHAPE STUDY / 2026", textStyle: theme.textStyles.labelStrong }),
      text({ id: "cover-title", frame: [56, 128, 540, 216], text: "SHAPE\nSYSTEM", textStyle: theme.textStyles.display }),
      text({ id: "cover-cjk", frame: [64, 362, 420, 64], text: "形状系统", textStyle: { fontFamily: theme.fonts.body, fontSize: 46, lineHeight: 1.2, color: theme.colors.ink, fontWeight: "bold" } }),
      text({ id: "cover-sub", frame: [64, 438, 460, 36], text: "用最少的形状，画最多的东西。", textStyle: { fontFamily: theme.fonts.body, fontSize: 22, lineHeight: 1.4, color: theme.colors.ink } }),
      text({
        id: "cover-desc",
        frame: [64, 492, 460, 88],
        text: "12 张画面：图标、构造、插画、界面与组件。全部由原生形状与文字拼成，可在 PowerPoint 里逐个编辑。",
        textStyle: theme.textStyles.body,
      }),
      ...pill("cover-pill-a", 64, "12 SHOTS", 108),
      ...pill("cover-pill-b", 184, "1080 × 1080", 146),
      ...pill("cover-pill-c", 342, "0 IMAGES", 112),
      text({ id: "cover-meta", frame: [64, 672, 520, 18], text: "ICONS · ILLUSTRATION · UI · COMPONENTS", textStyle: { base: theme.textStyles.label, fontSize: 12, letterSpacing: 1.6 } }),
      ...footerNodes("cover"),
    ],
  });
}
