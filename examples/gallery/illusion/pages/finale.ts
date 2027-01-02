import { cell, ellipse, rect, roundRect, defineSlide, type Slide, table, text } from "@faslide/sdk";
import { PLATES } from "../data/plates";
import theme from "../theme";

const PRINCIPLES = [
  { key: "shortcut", no: "01", label: "SHORTCUTS / 走捷径", copy: "大脑不逐像素读取世界，而是用经验快速猜测；猜得快，偶尔也会猜错。", color: theme.colors.red! },
  { key: "relative", no: "02", label: "RELATIVE / 比相对", copy: "亮度、大小、角度都靠比较得出；改变周围，结论就跟着改变。", color: theme.colors.yellow! },
  { key: "complete", no: "03", label: "COMPLETION / 补缺口", copy: "断开的边缘会被自动补全，空白处也能“长出”并不存在的图形。", color: theme.colors.blue! },
];

export function finaleSlide(): Slide {
  return defineSlide({
    id: "finale",
    transition: { effect: "fade" },
    background: theme.colors.paper!,
    notes: "终页：视错觉不是眼睛的故障，而是大脑预测机制的副产品。表格汇总九张图版的机制与启示。",
    children: [
      text({ id: "finale-head-label", frame: [64, 38, 760, 20], text: "ILLUSION / FINALE", textStyle: theme.textStyles.labelCjk }),
      text({ id: "finale-head-page", frame: [936, 38, 200, 20], text: "12 / 12", textStyle: theme.textStyles.labelMuted, textAlign: "right" }),
      rect({ id: "finale-head-rule", frame: [64, 68, 1072, 2], style: { fill: theme.colors.ink!, stroke: "none" } }),
      text({ id: "finale-title", frame: [64, 84, 1040, 56], text: "眼睛不是相机，是预测机器", textStyle: theme.textStyles.titleCjk }),
      ...PRINCIPLES.flatMap((principle, index) => {
        const x = 64 + index * 364;
        return [
          roundRect({ id: `finale-card-${principle.key}-bg`, frame: [x, 164, 344, 152], style: { fill: theme.colors.white!, stroke: { color: theme.colors.ink!, width: 2 }, borderRadius: 12 } }),
          ellipse({ id: `finale-card-${principle.key}-no-bg`, frame: [x + 20, 182, 46, 46], style: { fill: principle.color, stroke: { color: theme.colors.ink!, width: 2 } } }),
          text({ id: `finale-card-${principle.key}-no`, frame: [x + 20, 182, 46, 46], text: principle.no, textStyle: { fontFamily: theme.fonts.serif, fontSize: 22, color: theme.colors.ink! }, textAlign: "center", verticalAnchor: "middle" }),
          text({ id: `finale-card-${principle.key}-label`, frame: [x + 80, 194, 250, 22], text: principle.label, textStyle: theme.textStyles.labelCjk }),
          text({ id: `finale-card-${principle.key}-copy`, frame: [x + 20, 240, 304, 66], text: principle.copy, textStyle: { base: theme.textStyles.small, fontSize: 14, color: theme.colors.inkSoft! } }),
        ];
      }),
      table({
        id: "finale-table",
        frame: [64, 372, 1072, 568],
        columns: [76, 262, 330, 404],
        rowHeights: [46, 58, 58, 58, 58, 58, 58, 58, 58, 58],
        style: {
          header: { fill: theme.colors.ink!, textStyle: { fontFamily: theme.fonts.body, fontSize: 12, color: theme.colors.paper!, fontWeight: "bold", letterSpacing: 1.2 } },
          body: { fill: theme.colors.white!, textStyle: { fontFamily: theme.fonts.body, fontSize: 14, color: theme.colors.ink! }, stripeFill: theme.colors.soft!, stripeRows: true },
          border: { color: theme.colors.line!, width: 1 },
          padding: { top: 8, right: 14, bottom: 8, left: 14 },
        },
        rows: [
          [cell({ text: "NO." }), cell({ text: "ILLUSION / 错觉" }), cell({ text: "MECHANISM / 机制" }), cell({ text: "WHAT IT SHOWS / 它说明了什么" })],
          ...PLATES.map((plate) => [
            cell({ text: plate.no, textStyle: { fontFamily: theme.fonts.serif, fontSize: 18, color: theme.colors.red! } }),
            cell({ text: plate.zh }),
            cell({ text: plate.tagZh }),
            cell({ text: plate.insight }),
          ]),
        ],
      }),
      rect({ id: "finale-foot-rule", frame: [64, 1088, 1072, 2], style: { fill: theme.colors.ink!, stroke: "none" } }),
      text({ id: "finale-foot-left", frame: [64, 1104, 520, 20], text: "FASLIDE — ILLUSION / VOL. 01", textStyle: theme.textStyles.labelMuted }),
    ],
  });
}
