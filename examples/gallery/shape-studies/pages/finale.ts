import { rect, text } from "@faslide/sdk";
import { config, palette } from "../lib/config";
import theme from "../theme";
import { StudySlide } from "../ui/frame";

const SWATCH_COLORS: Record<string, typeof theme.colors.cobalt> = {
  cobalt: theme.colors.cobalt!,
  vermilion: theme.colors.vermilion!,
  emerald: theme.colors.emerald!,
  violet: theme.colors.violet!,
  blush: theme.colors.blush!,
  aqua: theme.colors.aqua!,
};

export function finaleSlide() {
  return StudySlide({
    id: "colophon",
    index: "00",
    title: "Colophon",
    page: "12",
    background: theme.colors.ice,
    notes: "结尾：SHAPE 标题、色板与制作说明。",
    children: [
      text({ id: "finale-title", frame: [64, 112, 920, 220], text: "SHAPE", textStyle: { base: theme.textStyles.display, fontSize: 170, lineHeight: 0.86, letterSpacing: -6 } }),
      text({ id: "finale-subtitle", frame: [72, 330, 480, 80], text: config.subtitle, textStyle: { base: theme.textStyles.lead, fontSize: 18, lineHeight: 1.5, color: theme.colors.muted } }),
      ...palette.map((color, i) => rect({
        id: `finale-swatch-${color.name}`,
        frame: [72 + i * 84, 470, 64, 64],
        style: { fill: SWATCH_COLORS[color.name]!, stroke: "none" },
      })),
      ...palette.map((color, i) => text({
        id: `finale-swatch-label-${color.name}`,
        frame: [72 + i * 84, 548, 76, 14],
        text: color.name.toUpperCase(),
        textStyle: { base: theme.textStyles.mono, fontSize: 8, letterSpacing: 0.8 },
      })),
      text({ id: "finale-meta", frame: [72, 612, 600, 14], text: config.meta.join("  /  "), textStyle: { base: theme.textStyles.label, color: theme.colors.ink!, letterSpacing: 1.6 } }),
      text({ id: "finale-colophon", frame: [72, 640, 600, 14], text: config.colophon, textStyle: theme.textStyles.mono }),
    ],
  });
}
