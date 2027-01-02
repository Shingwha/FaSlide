import { defineSlide, type Slide, text, type AuthorChild } from "@faslide/sdk";
import { box, dot } from "../lib/draw";
import { renderIcon } from "../lib/icons";
import theme from "../theme";
import { footerNodes } from "../ui/frame";

const palette: readonly { hex: string; color: `#${string}`; stroke?: `#${string}` }[] = [
  { hex: "#2F6BFF", color: "#2F6BFF" },
  { hex: "#FF6B4A", color: "#FF6B4A" },
  { hex: "#FFB020", color: "#FFB020" },
  { hex: "#16C79A", color: "#16C79A" },
  { hex: "#8B7CFF", color: "#8B7CFF" },
  { hex: "#0E1726", color: "#0E1726", stroke: "#24324D" },
  { hex: "#FFFFFF", color: "#FFFFFF" },
  { hex: "#F4F6F8", color: "#F4F6F8" },
];

export function finaleSlide(): Slide {
  const stats: readonly (readonly [string, string])[] = [
    ["12", "SHOTS"],
    ["0", "IMAGES"],
    ["100%", "NATIVE"],
    ["1080", "PX WIDE"],
  ];
  const paletteNodes: AuthorChild[] = palette.flatMap((entry, index) => {
    const x = 64 + index * 58;
    return [
      box(`finale-swatch-${index}`, x, 690, 40, 40, { fill: entry.color, stroke: entry.stroke, width: 1.5, radius: 12 }),
      text({ id: `finale-swatch-hex-${index}`, frame: [x - 4, 738, 56, 14], text: entry.hex, textStyle: { fontFamily: theme.fonts.display, fontSize: 9, lineHeight: 1.2, color: theme.colors.lightMuted!, letterSpacing: 0.6 } }),
    ];
  });

  return defineSlide({
    id: "finale",
    transition: { effect: "fade" },
    background: theme.colors.ink,
    notes: [
      "Colophon. Twelve shots, zero images: every icon, illustration, app UI and component is made from native PowerPoint shapes and text.",
      "Fonts: Liter, MiSans. Built with FaSlide.",
    ].join("\n"),
    children: [
      dot("finale-halo", 810, 480, 262, 262, "#132038"),
      dot("finale-ring", 892, 268, 66, 66, "none", { stroke: theme.colors.mint!, width: 26 }),
      dot("finale-blue", 730, 400, 140, 140, theme.colors.blue!, { stroke: theme.colors.ink!, width: 14 }),
      box("finale-coral", 770, 420, 230, 230, { fill: theme.colors.coral!, stroke: theme.colors.ink!, width: 14, radius: 60 }),
      box("finale-amber", 630, 640, 300, 100, { fill: theme.colors.amber!, stroke: theme.colors.ink!, width: 14, radius: 50 }),
      dot("finale-dot", 912, 690, 44, 44, theme.colors.surface!, { stroke: theme.colors.ink!, width: 10 }),
      ...renderIcon("plus", { id: "finale-plus", x: 588, y: 248, size: 56, line: theme.colors.lightMuted!, fill: theme.colors.ink!, accent: theme.colors.lightMuted!, accent2: theme.colors.lightMuted! }),
      ...([[588, 796], [620, 796], [652, 796], [588, 828], [620, 828], [652, 828]] as const).flatMap(([x, y], index) => [dot(`finale-grid-${index}`, x, y, 5, 5, "#2A3A58")]),

      text({ id: "finale-kicker", frame: [64, 78, 520, 18], text: "11 / COLOPHON", textStyle: { base: theme.textStyles.label, fontSize: 12, color: theme.colors.lightMuted! } }),
      text({ id: "finale-title", frame: [56, 124, 640, 220], text: "MADE FROM\nSHAPES.", textStyle: { base: theme.textStyles.display, fontSize: 104, color: "#FFFFFF" } }),
      text({ id: "finale-cjk", frame: [64, 372, 560, 52], text: "没有一个像素是图片。", textStyle: { fontFamily: theme.fonts.body, fontSize: 34, lineHeight: 1.3, color: theme.colors.lightText!, fontWeight: "bold" } }),
      text({ id: "finale-desc", frame: [64, 444, 470, 92], text: "12 张画面：图标、构造、插画、界面与组件。全部由原生形状与文字拼成，可在 PowerPoint 中逐个编辑。", textStyle: { fontFamily: theme.fonts.body, fontSize: 17, lineHeight: 1.7, color: theme.colors.lightMuted! } }),

      ...stats.flatMap(([value, label], index) => {
        const x = 64 + index * 136;
        return [
          text({ id: `finale-stat-${index}`, frame: [x, 552, 130, 48], text: value, textStyle: { fontFamily: theme.fonts.display, fontSize: 40, lineHeight: 1.1, color: "#FFFFFF" } }),
          text({ id: `finale-stat-label-${index}`, frame: [x, 602, 130, 16], text: label, textStyle: { base: theme.textStyles.label, fontSize: 10, color: theme.colors.lightMuted!, letterSpacing: 1.4 } }),
        ];
      }),

      text({ id: "finale-palette-label", frame: [64, 664, 300, 16], text: "PALETTE", textStyle: { base: theme.textStyles.label, fontSize: 10, color: theme.colors.lightMuted!, letterSpacing: 1.4 } }),
      ...paletteNodes,
      text({ id: "finale-fonts-label", frame: [64, 790, 300, 16], text: "FONTS", textStyle: { base: theme.textStyles.label, fontSize: 10, color: theme.colors.lightMuted!, letterSpacing: 1.4 } }),
      text({ id: "finale-fonts", frame: [64, 812, 460, 22], text: "Liter · MiSans", textStyle: { fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 1.4, color: theme.colors.lightText! } }),
      text({ id: "finale-made", frame: [64, 846, 460, 18], text: "MADE WITH FASLIDE · 2026", textStyle: { base: theme.textStyles.label, fontSize: 11, color: theme.colors.lightMuted!, letterSpacing: 1.6 } }),
      ...footerNodes("finale", true),
    ],
  });
}
