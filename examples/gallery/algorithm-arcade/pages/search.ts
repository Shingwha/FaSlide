import { rect, roundRect, text, type AuthorChild } from "@faslide/sdk";
import { binarySteps } from "../lib/algorithms";
import theme from "../theme";
import { arcadeSlide, logicalGroup, stagger } from "../ui/frame";

const VALUES = [3, 8, 12, 17, 21, 26, 34, 41, 55, 68];
const TARGET = 26;

function StepCard({ id, x, step, index }: { id: string; x: number; step: ReturnType<typeof binarySteps>[number]; index: number }): AuthorChild {
  const decision = step.found ? "FOUND / 命中" : step.value < TARGET ? "TOO SMALL / 向右" : "TOO LARGE / 向左";
  return [
    rect({ id: `${id}-panel`, frame: [x, 356, 352, 236], style: { fill: step.found ? theme.colors.yellow : theme.colors.surface, stroke: { color: theme.colors.ink, width: 2 } } }),
    text({ id: `${id}-label`, frame: [x + 20, 374, 312, 22], text: `STEP 0${index + 1}`, textStyle: theme.textStyles.code }),
    text({ id: `${id}-range`, frame: [x + 20, 410, 312, 28], text: `RANGE  [${step.low} … ${step.high}]`, textStyle: { base: theme.textStyles.digital, fontSize: 21 } }),
    text({ id: `${id}-mid`, frame: [x + 20, 452, 150, 60], text: String(step.value), textStyle: { base: theme.textStyles.metric, color: step.found ? theme.colors.ink : theme.colors.blue, fontSize: 54 } }),
    text({ id: `${id}-mid-label`, frame: [x + 172, 468, 150, 24], text: `MID / ${step.mid}`, textStyle: theme.textStyles.code }),
    text({ id: `${id}-decision`, frame: [x + 20, 536, 312, 26], text: decision, textStyle: { base: theme.textStyles.digital, fontSize: 18, color: step.found ? theme.colors.ink : theme.colors.red } }),
  ];
}

export function binarySlide() {
  const steps = binarySteps(VALUES, TARGET);
  return arcadeSlide({
    id: "binary-search",
    index: "07",
    label: "GAME 05 / BINARY SEARCH",
    code: "binarySearch(sorted, target = 26)",
    notes: "二分搜索：每次比较中间元素，并排除一半不可能包含目标的区间。",
    children: [
      text({ id: "binary-title", frame: [48, 88, 980, 54], text: "二分搜索：每次砍掉一半", textStyle: theme.textStyles.title }),
      text({ id: "binary-subtitle", frame: [48, 146, 1000, 28], text: `目标值 ${TARGET} 藏在有序数组里。黄色胶囊是当前中点。`, textStyle: theme.textStyles.body }),
      logicalGroup({
        id: "binary-capsules-group",
        frame: [64, 226, 1120, 76],
        animation: stagger(0, 0, 380),
        children: VALUES.map((value, index) => {
        const isMid = steps.some((step) => step.mid === index);
        return roundRect({
          id: `binary-value-${index}`,
          frame: [64 + index * 112, 226, 92, 76],
          style: {
            fill: isMid ? theme.colors.yellow : theme.colors.surface,
            stroke: { color: theme.colors.ink, width: 2 },
            borderRadius: 38,

          },
          textFrame: {
            padding: 8, text: String(value), textStyle: { base: theme.textStyles.digital, fontSize: 26 }, textAlign: "center", verticalAnchor: "middle" },
        });
        }),
      }),
      ...steps.map((step, index) => logicalGroup({
        id: `binary-step-group-${index}`,
        frame: [64 + index * 384, 356, 352, 236],
        animation: stagger(index + 1, 160, 360),
        children: StepCard({ id: `binary-step-${index}`, x: 64 + index * 384, step, index }),
      })),
      logicalGroup({
        id: "binary-result-group",
        frame: [64, 616, 1128, 26],
        animation: stagger(4, 160, 280),
        children: text({ id: "binary-result", frame: [64, 616, 1128, 26], text: "RESULT  /  3 次比较找到 26，而线性搜索最坏需要 10 次。", textStyle: { base: theme.textStyles.digital, fontSize: 19, color: theme.colors.green } }),
      }),
    ],
  });
}
