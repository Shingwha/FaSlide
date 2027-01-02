import { roundRect, text } from "@faslide/sdk";
import { palette, plates } from "../lib/config";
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

export function indexSlide() {
  return StudySlide({
    id: "index",
    index: "00",
    title: "Index",
    page: "02",
    notes: "目录：九张构图研究与六个主色。",
    children: [
      text({ id: "index-statement", frame: [72, 128, 580, 190], text: "Nine studies in geometry, color, and negative space.", textStyle: { base: theme.textStyles.title, fontSize: 48, lineHeight: 1.05 } }),
      text({ id: "index-copy", frame: [74, 330, 390, 64], text: "A quiet study of form, light, and proportion — built entirely from native PowerPoint shapes.", textStyle: { base: theme.textStyles.body, fontSize: 14, lineHeight: 1.55, color: theme.colors.muted } }),
      ...plates.flatMap((plate, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 72 + col * 258;
        const y = 420 + row * 40;
        return [
          text({ id: `index-num-${plate.id}`, frame: [x, y + 4, 28, 14], text: plate.index, textStyle: theme.textStyles.mono }),
          text({ id: `index-title-${plate.id}`, frame: [x + 32, y - 4, 220, 30], text: plate.title, textStyle: { base: theme.textStyles.title, fontSize: 22, lineHeight: 1, letterSpacing: -0.5 } }),
        ];
      }),
      ...palette.flatMap((color, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = 760 + col * 150;
        const y = 140 + row * 180;
        return [
          roundRect({ id: `index-swatch-${color.name}`, frame: [x, y, 130, 130], style: { fill: SWATCH_COLORS[color.name]!, stroke: "none", borderRadius: 0 } }),
          text({ id: `index-swatch-label-${color.name}`, frame: [x, y + 138, 130, 14], text: `${color.name.toUpperCase()}  ${color.hex}`, textStyle: { base: theme.textStyles.mono, fontSize: 8, letterSpacing: 0.8 } }),
        ];
      }),
      text({ id: "index-metric", frame: [760, 508, 220, 100], text: "09", textStyle: { base: theme.textStyles.metric, fontSize: 96, lineHeight: 0.9 } }),
      text({ id: "index-metric-label", frame: [982, 566, 200, 14], text: "STUDIES", textStyle: { base: theme.textStyles.label, letterSpacing: 2 } }),
    ],
  });
}
