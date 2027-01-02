import { text, type AuthorChild } from "@faslide/sdk";
import { box } from "../lib/draw";
import { renderIcon, type IconName } from "../lib/icons";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

const night: readonly { icon: IconName; label: string; accent: "blue" | "coral" | "amber" | "mint" | "lilac"; accent2: "blue" | "coral" | "amber" | "mint" | "lilac" }[] = [
  { icon: "sun", label: "Sun", accent: "amber", accent2: "coral" },
  { icon: "moon", label: "Moon", accent: "lilac", accent2: "amber" },
  { icon: "cloud", label: "Cloud", accent: "blue", accent2: "amber" },
  { icon: "star", label: "Star", accent: "amber", accent2: "coral" },
  { icon: "compass", label: "Compass", accent: "mint", accent2: "coral" },
  { icon: "pin", label: "Pin", accent: "coral", accent2: "blue" },
  { icon: "headphones", label: "Headphones", accent: "mint", accent2: "blue" },
  { icon: "camera", label: "Camera", accent: "blue", accent2: "coral" },
  { icon: "rocket", label: "Rocket", accent: "blue", accent2: "coral" },
  { icon: "bulb", label: "Bulb", accent: "amber", accent2: "blue" },
  { icon: "wifi", label: "Wifi", accent: "mint", accent2: "blue" },
  { icon: "heart", label: "Heart", accent: "coral", accent2: "amber" },
];

export function nightSlide() {
  const tiles = night.flatMap((entry, index) => {
    const column = index % 4;
    const row = Math.floor(index / 4);
    const x = 85 + column * 232;
    const y = 258 + row * 232;
    return [
      box(`night-tile-${index}`, x, y, 214, 214, { fill: theme.colors.darkSurface!, stroke: theme.colors.darkLine!, width: 1.5, radius: 28 }),
      ...renderIcon(entry.icon, {
        id: `night-icon-${entry.icon}`,
        x: x + 61,
        y: y + 32,
        size: 92,
        line: theme.colors.lightText!,
        fill: theme.colors.darkSurface!,
        accent: theme.colors[entry.accent]!,
        accent2: theme.colors[entry.accent2]!,
      }),
      text({ id: `night-label-${index}`, frame: [x, y + 144, 214, 22], text: entry.label, textStyle: { base: theme.textStyles.small, color: theme.colors.lightMuted! }, textAlign: "center" }),
    ];
  });

  const nodes: AuthorChild[] = [
    box("night-panel", 64, 218, 952, 764, { fill: theme.colors.ink!, radius: 44 }),
    ...tiles,
    text({ id: "night-caption", frame: [104, 944, 620, 18], text: "NIGHT ICONS / SAME GRID · SAME STROKE", textStyle: { base: theme.textStyles.label, fontSize: 11, color: theme.colors.lightMuted! } }),
    text({ id: "night-caption-right", frame: [780, 944, 200, 18], text: "ICON SET 02", textStyle: { base: theme.textStyles.label, fontSize: 11, color: theme.colors.lightMuted! }, textAlign: "right" }),
  ];

  return shotSlide({
    id: "night",
    index: "11",
    kicker: "10 / INVERTED",
    title: "The same system at night",
    subtitle: "同一套图标换到深色底上：浅色描边 + 霓虹强调色。",
    notes: "Inverted icon set: twelve icons from the same 48×48 grid rendered on dark tiles with light strokes and neon accents.",
    children: nodes,
  });
}
