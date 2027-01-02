import { ellipse, rect, roundRect, defineSlide, type Slide, text } from "@faslide/sdk";
import { PLATES } from "../data/plates";
import { penroseNodes } from "../lib/illusions";
import theme from "../theme";

const DOT_COLORS = [theme.colors.red!, theme.colors.yellow!, theme.colors.blue!];

export function coverSlide(): Slide {
  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.paper!,
    notes: "封面：ILLUSION / 视错觉实验室。九张经典视错觉图版，放映时点击可揭晓机关。",
    children: [
      text({ id: "cover-head-label", frame: [64, 40, 760, 20], text: "FASLIDE / OPTICAL STUDIES / VOL. 01", textStyle: theme.textStyles.label }),
      rect({ id: "cover-head-rule", frame: [64, 68, 1072, 2], style: { fill: theme.colors.ink!, stroke: "none" } }),
      text({ id: "cover-title", frame: [56, 96, 1090, 190], text: "ILLUSION", textStyle: theme.textStyles.hero }),
      rect({ id: "cover-accent", frame: [64, 320, 18, 18], style: { fill: theme.colors.red!, stroke: "none" } }),
      text({ id: "cover-cjk", frame: [96, 302, 560, 66], text: "视错觉实验室", textStyle: theme.textStyles.titleCjk }),
      text({
        id: "cover-lede",
        frame: [64, 392, 460, 120],
        text: "九张经典视错觉图版：先看，再猜，然后翻开藏在图里的机关。",
        textStyle: theme.textStyles.bodySoft,
      }),
      ellipse({ id: "cover-hero-disc", frame: [638, 470, 444, 444], style: { fill: theme.colors.soft!, stroke: "none" } }),
      ...penroseNodes("cover-penrose", 860, 692, 400),
      rect({ id: "cover-foot-rule", frame: [64, 1088, 1072, 2], style: { fill: theme.colors.ink!, stroke: "none" } }),
      text({ id: "cover-foot-left", frame: [64, 1104, 520, 20], text: "FASLIDE — ILLUSION / VOL. 01", textStyle: theme.textStyles.labelMuted }),
    ],
  });
}

const STEPS = [
  { key: "look", no: "1", label: "LOOK / 先看", copy: "盯住主图看 3 秒，别急着找答案。", color: theme.colors.red! },
  { key: "click", no: "2", label: "CLICK / 再点", copy: "放映时点击一次，答案才会出现。", color: theme.colors.yellow! },
  { key: "read", no: "3", label: "READ / 读机关", copy: "看右侧的小图，验证你的猜测。", color: theme.colors.blue! },
];

export function indexSlide(): Slide {
  return defineSlide({
    id: "index",
    transition: { effect: "fade" },
    background: theme.colors.paper!,
    notes: "目录与玩法：先看、再点、读机关。九张图版分别对应九种视觉机制。",
    children: [
      text({ id: "index-head-label", frame: [64, 38, 760, 20], text: "ILLUSION / INDEX", textStyle: theme.textStyles.labelCjk }),
      text({ id: "index-head-page", frame: [936, 38, 200, 20], text: "02 / 12", textStyle: theme.textStyles.labelMuted, textAlign: "right" }),
      rect({ id: "index-head-rule", frame: [64, 68, 1072, 2], style: { fill: theme.colors.ink!, stroke: "none" } }),
      text({ id: "index-title", frame: [64, 84, 1000, 56], text: "今天，你的眼睛会骗你九次", textStyle: theme.textStyles.titleCjk }),
      ...STEPS.flatMap((step, index) => {
        const x = 64 + index * 364;
        return [
          roundRect({ id: `index-step-${step.key}-bg`, frame: [x, 176, 344, 86], style: { fill: theme.colors.white!, stroke: { color: theme.colors.ink!, width: 2 }, borderRadius: 12 } }),
          ellipse({ id: `index-step-${step.key}-no-bg`, frame: [x + 18, 195, 48, 48], style: { fill: step.color, stroke: { color: theme.colors.ink!, width: 2 } }, textFrame: { text: step.no, textStyle: { fontFamily: theme.fonts.serif, fontSize: 26, color: theme.colors.ink! }, textAlign: "center", verticalAnchor: "middle" } }),
          text({ id: `index-step-${step.key}-label`, frame: [x + 82, 190, 244, 18], text: step.label, textStyle: theme.textStyles.labelCjk }),
          text({ id: `index-step-${step.key}-copy`, frame: [x + 82, 212, 248, 44], text: step.copy, textStyle: { base: theme.textStyles.small, fontSize: 14, color: theme.colors.inkSoft! } }),
        ];
      }),
      ...PLATES.flatMap((plate, index) => {
        const col = index % 3;
        const row = Math.floor(index / 3);
        const x = 64 + col * 364;
        const y = 286 + row * 260;
        const color = DOT_COLORS[index % 3]!;
        return [
          roundRect({ id: `index-card-${plate.no}-bg`, frame: [x, y, 344, 240], style: { fill: theme.colors.white!, stroke: { color: theme.colors.ink!, width: 2 }, borderRadius: 12 } }),
          text({ id: `index-card-${plate.no}-no`, frame: [x + 20, y + 14, 90, 58], text: plate.no, textStyle: theme.textStyles.num }),
          ellipse({ id: `index-card-${plate.no}-dot`, frame: [x + 102, y + 36, 16, 16], style: { fill: color, stroke: { color: theme.colors.ink!, width: 1.5 } } }),
          text({ id: `index-card-${plate.no}-tag`, frame: [x + 126, y + 32, 200, 18], text: plate.tag, textStyle: { base: theme.textStyles.labelMuted, fontSize: 10.5 }, textAlign: "right" }),
          text({ id: `index-card-${plate.no}-zh`, frame: [x + 20, y + 122, 304, 38], text: plate.zh, textStyle: { base: theme.textStyles.plateCjk, fontSize: 28 } }),
          text({ id: `index-card-${plate.no}-en`, frame: [x + 20, y + 164, 304, 30], text: plate.en, textStyle: { base: theme.textStyles.plateLatin, fontSize: 20 } }),
          text({ id: `index-card-${plate.no}-insight`, frame: [x + 20, y + 204, 304, 20], text: plate.insight, textStyle: { base: theme.textStyles.small, fontSize: 13 } }),
        ];
      }),
    ],
  });
}
