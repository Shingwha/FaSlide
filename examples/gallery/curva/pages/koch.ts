import { path, text, type ColorValue } from "@faslide/sdk";
import { kochSnowflake } from "../lib/koch";
import { fitTransform, polylineCommands } from "../lib/math";
import theme from "../theme";
import { PLATE, plateSlide } from "../ui/frame";
import { platePanel } from "../ui/marks";

const CY = 418;

interface Stage {
  key: string;
  order: number;
  cx: number;
  color: ColorValue;
  width: number;
  opacity: number;
  label: string;
}

const STAGES: readonly Stage[] = [
  { key: "order-1", order: 1, cx: 236, color: theme.colors.vermilion!, width: 2.6, opacity: 0.95, label: "ORDER 1 · 12 SEGMENTS" },
  { key: "order-2", order: 2, cx: 600, color: theme.colors.ink!, width: 2.0, opacity: 0.9, label: "ORDER 2 · 48 SEGMENTS" },
  { key: "order-4", order: 4, cx: 964, color: theme.colors.ultra!, width: 1.7, opacity: 0.92, label: "ORDER 4 · 768 SEGMENTS" },
];

export function kochSlide() {
  const stages = STAGES.map((stage) => {
    const points = kochSnowflake(stage.order);
    const fit = fitTransform(points, { width: 280, height: 322, centerX: stage.cx, centerY: CY });
    return { ...stage, commands: polylineCommands(points.map(fit), true) };
  });

  return plateSlide({
    id: "koch",
    page: "07 / 12",
    fig: "06",
    title: "KOCH",
    cnTitle: "科赫雪花",
    phrase: "每轮把每条边折成四条",
    footerRight: "FASLIDE — CURVA / 06",
    notes: "Three stages of the Koch snowflake: every round replaces each segment with four, so 3 sides become 12, 48 and 768 segments at orders 1, 2 and 4.",
    children: [
      ...platePanel({ id: "koch", fill: theme.colors.panel! }),
      ...stages.map((stage) => path({
        id: `koch-${stage.key}`,
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: stage.commands,
        style: { fill: "none", stroke: { color: stage.color, width: stage.width, opacity: stage.opacity, linecap: "round", linejoin: "round" } },
      })),
      ...stages.map((stage) => text({
        id: `koch-label-${stage.key}`,
        frame: [stage.cx - 110, 640, 220, 16],
        text: stage.label,
        textStyle: { base: theme.textStyles.tiny, fontSize: 9.5, color: theme.colors.muted, letterSpacing: 1.2 },
        textAlign: "center",
      })),
      text({ id: "koch-caption", frame: [PLATE.x + 16, PLATE.y + PLATE.height - 26, 480, 16], text: "EVERY ROUND REPLACES EACH SEGMENT WITH FOUR", textStyle: { base: theme.textStyles.tiny, fontSize: 9.5, color: theme.colors.muted, letterSpacing: 1.3 } }),
    ],
  });
}
