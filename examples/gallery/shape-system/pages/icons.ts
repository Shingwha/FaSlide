import { text } from "@faslide/sdk";
import { box } from "../lib/draw";
import { renderIcon, type IconName } from "../lib/icons";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

const grid: readonly { icon: IconName; label: string; accent: "blue" | "coral" | "amber" | "mint" | "lilac"; accent2: "blue" | "coral" | "amber" | "mint" | "lilac" }[] = [
  { icon: "sun", label: "Sun", accent: "amber", accent2: "coral" },
  { icon: "cloud", label: "Cloud", accent: "blue", accent2: "amber" },
  { icon: "moon", label: "Moon", accent: "lilac", accent2: "amber" },
  { icon: "camera", label: "Camera", accent: "blue", accent2: "coral" },
  { icon: "music", label: "Music", accent: "coral", accent2: "amber" },
  { icon: "coffee", label: "Coffee", accent: "coral", accent2: "blue" },
  { icon: "rocket", label: "Rocket", accent: "blue", accent2: "coral" },
  { icon: "plant", label: "Plant", accent: "coral", accent2: "mint" },
  { icon: "laptop", label: "Laptop", accent: "blue", accent2: "amber" },
  { icon: "phone", label: "Phone", accent: "blue", accent2: "coral" },
  { icon: "headphones", label: "Headphones", accent: "mint", accent2: "blue" },
  { icon: "heart", label: "Heart", accent: "coral", accent2: "amber" },
  { icon: "star", label: "Star", accent: "amber", accent2: "blue" },
  { icon: "bookmark", label: "Bookmark", accent: "blue", accent2: "coral" },
  { icon: "bell", label: "Bell", accent: "amber", accent2: "coral" },
  { icon: "calendar", label: "Calendar", accent: "blue", accent2: "coral" },
  { icon: "chat", label: "Chat", accent: "mint", accent2: "blue" },
  { icon: "pin", label: "Pin", accent: "coral", accent2: "blue" },
  { icon: "lock", label: "Lock", accent: "blue", accent2: "amber" },
  { icon: "bulb", label: "Bulb", accent: "amber", accent2: "blue" },
];

export function iconGridSlide() {
  const cards = grid.flatMap((entry, index) => {
    const column = index % 5;
    const row = Math.floor(index / 5);
    const x = 64 + column * 194;
    const y = 222 + row * 192;
    return [
      box(`icon-card-${index}`, x, y, 176, 176, { fill: theme.colors.surface, stroke: theme.colors.line, width: 1.5, radius: 32 }),
      ...renderIcon(entry.icon, {
        id: `icon-${entry.icon}`,
        x: x + 46,
        y: y + 24,
        size: 84,
        line: theme.colors.ink!,
        fill: theme.colors.surface!,
        accent: theme.colors[entry.accent]!,
        accent2: theme.colors[entry.accent2]!,
      }),
      text({
        id: `icon-label-${index}`,
        frame: [x, y + 130, 176, 22],
        text: entry.label,
        textStyle: { base: theme.textStyles.small, color: theme.colors.muted },
        textAlign: "center",
      }),
    ];
  });

  return shotSlide({
    id: "icon-grid",
    index: "02",
    kicker: "01 / ICON GRID",
    title: "One grid, twenty icons",
    subtitle: "同一套圆角、线宽与配色规则，拼出二十个日常物件。",
    notes: [
      "Twenty icons drawn on one 48×48 grid with a 4-unit round stroke and a shared accent palette.",
      "Every icon is built from native ellipses, rounded rectangles, lines and paths.",
    ].join("\n"),
    children: cards,
  });
}
