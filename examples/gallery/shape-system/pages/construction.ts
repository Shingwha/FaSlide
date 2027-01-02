import { text } from "@faslide/sdk";
import { box, dot } from "../lib/draw";
import { renderIcon } from "../lib/icons";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

export function constructionSlide() {
  const gridX = 84;
  const gridY = 290;
  const cell = 12;
  const size = cell * 48;
  const grid: ReturnType<typeof box>[] = [];
  for (let index = 2; index < 48; index += 2) {
    const major = index % 4 === 0;
    grid.push(box(`grid-v-${index}`, gridX + index * cell, gridY, 1, size, { fill: major ? "#D7DFEA" : "#E9EEF5" }));
    grid.push(box(`grid-h-${index}`, gridX, gridY + index * cell, size, 1, { fill: major ? "#D7DFEA" : "#E9EEF5" }));
  }
  const cx = gridX + size / 2;
  const cy = gridY + size / 2;

  const specs: readonly (readonly [string, string])[] = [
    ["STROKE", "2.4 px · round caps"],
    ["CORNER", "6 px radius"],
    ["KEYLINES", "circle · square · rect"],
    ["FILL", "solid + one accent"],
    ["PARTS", "11 native shapes"],
  ];

  return shotSlide({
    id: "construction",
    index: "03",
    kicker: "02 / CONSTRUCTION",
    title: "How an icon is built",
    subtitle: "48 × 48 网格、2.4px 圆头线宽、统一圆角与三条关键线。",
    notes: [
      "Icon anatomy sheet: a 48×48 grid with 4-cell major lines, keyline circle and square, and the camera icon at 480px.",
      "All grid lines, keylines and the icon are native shapes; no images.",
    ].join("\n"),
    children: [
      box("anatomy-panel", 64, 218, 616, 764, { fill: theme.colors.surface, stroke: theme.colors.line, width: 1.5, radius: 36 }),
      text({ id: "anatomy-grid-label", frame: [84, 250, 360, 18], text: "48 × 48 GRID / 12 PX PER CELL", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.4 } }),
      ...grid,
      box("anatomy-grid-frame", gridX, gridY, size, size, { stroke: theme.colors.ink, width: 2, radius: 4 }),
      // keylines
      dot("keyline-circle", cx, cy, 240, 240, "none", { stroke: theme.colors.blue, width: 2, opacity: 0.55 }),
      box("keyline-square", cx - 240, cy - 240, 480, 480, { stroke: theme.colors.coral, width: 2, radius: 0, opacity: 0.55, dasharray: "10 8" }),
      box("keyline-rect", cx - 192, cy - 240, 384, 480, { stroke: theme.colors.mint, width: 2, radius: 0, opacity: 0.55, dasharray: "10 8" }),
      // icon at 480px
      ...renderIcon("camera", {
        id: "anatomy-camera",
        x: gridX + 48,
        y: gridY + 18,
        size: 480,
        line: theme.colors.ink!,
        fill: theme.colors.surface!,
        accent: theme.colors.blue!,
        accent2: theme.colors.coral!,
      }),
      text({ id: "anatomy-caption-a", frame: [84, 882, 576, 24], text: "CAMERA / 11 NATIVE SHAPES", textStyle: { base: theme.textStyles.label, fontSize: 12, color: theme.colors.ink, letterSpacing: 1.6 }, textAlign: "center" }),
      text({ id: "anatomy-caption-b", frame: [84, 912, 576, 26], text: "同一个 48 网格，可以放大到任意尺寸而保持清晰。", textStyle: { base: theme.textStyles.small, color: theme.colors.muted }, textAlign: "center" }),

      // right column cards
      box("spec-grid", 724, 218, 292, 132, { fill: theme.colors.surface, stroke: theme.colors.line, width: 1.5, radius: 28 }),
      text({ id: "spec-grid-label", frame: [748, 238, 240, 18], text: "GRID", textStyle: theme.textStyles.label }),
      text({ id: "spec-grid-value", frame: [748, 258, 244, 52], text: "48 × 48", textStyle: { base: theme.textStyles.metric, fontSize: 46 } }),
      text({ id: "spec-grid-note", frame: [748, 314, 244, 20], text: "24 × 24 pt base · scales cleanly", textStyle: { base: theme.textStyles.tiny } }),

      box("spec-list", 724, 366, 292, 252, { fill: theme.colors.surface, stroke: theme.colors.line, width: 1.5, radius: 28 }),
      ...specs.flatMap(([label, value], index) => {
        const y = 386 + index * 44;
        return [
          ...(index > 0 ? [box(`spec-rule-${index}`, 748, y - 10, 244, 1, { fill: theme.colors.line })] : []),
          text({ id: `spec-label-${index}`, frame: [748, y, 244, 16], text: label, textStyle: { base: theme.textStyles.label, fontSize: 10, letterSpacing: 1.4 } }),
          text({ id: `spec-value-${index}`, frame: [748, y + 14, 244, 22], text: value, textStyle: { base: theme.textStyles.body, fontSize: 14, lineHeight: 1.4 } }),
        ];
      }),

      box("reuse-card", 724, 634, 292, 250, { fill: theme.colors.surface, stroke: theme.colors.line, width: 1.5, radius: 28 }),
      text({ id: "reuse-label", frame: [748, 654, 244, 18], text: "REUSED IN", textStyle: theme.textStyles.label }),
      ...(["camera", "chat", "bell", "pin"] as const).flatMap((name, index) => {
        const x = 748 + index * 58;
        return [
          box(`reuse-tile-${index}`, x, 686, 50, 50, { fill: theme.colors.tint, radius: 16 }),
          ...renderIcon(name, {
            id: `reuse-icon-${name}`,
            x: x + 9,
            y: 695,
            size: 32,
            line: theme.colors.ink!,
            fill: theme.colors.tint!,
            accent: index % 2 === 0 ? theme.colors.blue! : theme.colors.coral!,
            accent2: index % 2 === 0 ? theme.colors.amber! : theme.colors.mint!,
          }),
        ];
      }),
      text({ id: "reuse-text", frame: [748, 760, 244, 96], text: "同一套图标库贯穿整本画册：网格、天气、面板与组件页都会再次用到它们。", textStyle: theme.textStyles.small }),

      box("scale-card", 724, 900, 292, 82, { fill: theme.colors.tint, radius: 28 }),
      text({ id: "scale-label", frame: [748, 916, 240, 16], text: "SCALES TO ANY SIZE", textStyle: { base: theme.textStyles.label, fontSize: 10, letterSpacing: 1.4 } }),
      ...renderIcon("camera", { id: "scale-24", x: 748, y: 940, size: 24, line: theme.colors.ink!, fill: theme.colors.tint!, accent: theme.colors.blue!, accent2: theme.colors.coral! }),
      ...renderIcon("camera", { id: "scale-32", x: 792, y: 936, size: 32, line: theme.colors.ink!, fill: theme.colors.tint!, accent: theme.colors.blue!, accent2: theme.colors.coral! }),
      ...renderIcon("camera", { id: "scale-44", x: 846, y: 930, size: 44, line: theme.colors.ink!, fill: theme.colors.tint!, accent: theme.colors.blue!, accent2: theme.colors.coral! }),
      ...renderIcon("camera", { id: "scale-56", x: 912, y: 922, size: 56, line: theme.colors.ink!, fill: theme.colors.tint!, accent: theme.colors.blue!, accent2: theme.colors.coral! }),
    ],
  });
}
