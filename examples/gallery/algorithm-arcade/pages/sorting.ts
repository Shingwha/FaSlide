import { rect, roundRect, text, type AuthorChildren } from "@faslide/sdk";
import { bubbleFrames, quickFrames, type QuickFrame } from "../lib/algorithms";
import theme from "../theme";
import { arcadeSlide, logicalGroup, stagger } from "../ui/frame";

const INPUT = [7, 2, 9, 4, 1, 8, 3, 6, 5];

function Bars({ id, values, pivot = -1, sortedFrom = -1, delay = 0, originX }: { id: string; values: readonly number[]; pivot?: number; sortedFrom?: number; delay?: number; originX: number }): AuthorChildren {
  const baseline = 468;
  const maxHeight = 176;
  return values.map((value, index) => {
    const height = (value / 9) * maxHeight;
    const color = index === pivot
      ? theme.colors.yellow
      : sortedFrom >= 0 && index >= sortedFrom
        ? theme.colors.green
        : index % 2 === 0
          ? theme.colors.blue
          : theme.colors.red;
    return [
      rect({
        id: `${id}-bar-${index}`,
        frame: [originX + 24 + index * 25, baseline - height, 18, height],
        style: { fill: color, stroke: { color: theme.colors.ink, width: 1 } },
      }),
      text({
        id: `${id}-value-${index}`,
        frame: [originX + 20 + index * 25, baseline + 8, 26, 20],
        text: String(value),
        style: { base: theme.textStyles.digital, fontSize: 15 },
        textAlign: "center",
      }),
    ];
  });
}

function FramePanel({ id, x, label, values, pivot, sortedFrom, delay }: { id: string; x: number; label: string; values: readonly number[]; pivot?: number; sortedFrom?: number; delay: number }): AuthorChildren {
  return [
    rect({ id: `${id}-panel`, frame: [x, 196, 272, 330], style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 2 } } }),
    text({ id: `${id}-label`, frame: [x + 18, 212, 236, 22], text: label, style: theme.textStyles.code }),
    ...Bars({ id, values, pivot, sortedFrom, delay, originX: x }),
  ];
}

export function bubbleSlide() {
  const frames = bubbleFrames(INPUT);
  const picks = [frames[0]!, frames[2]!, frames[4]!, frames[frames.length - 1]!];
  return arcadeSlide({
    id: "bubble-sort",
    index: "03",
    label: "GAME 01 / SORTING RACE",
    code: "bubbleSort([7,2,9,4,1,8,3,6,5])",
    notes: "冒泡排序：每轮把当前最大值推向右侧。绿色表示已经排好的尾部。",
    children: [
      text({ id: "bubble-title", frame: [48, 88, 900, 54], text: "冒泡排序：把大的推到右边", style: theme.textStyles.title }),
      text({ id: "bubble-subtitle", frame: [48, 146, 980, 28], text: "每一轮只做一件事：比较相邻元素，顺序不对就交换。", style: theme.textStyles.body }),
      ...picks.map((values, index) => logicalGroup({
        id: `bubble-frame-group-${index}`,
        frame: [64 + index * 296, 196, 272, 330],
        animation: stagger(index, 140, 360),
        children: FramePanel({
          id: `bubble-frame-${index}`,
          x: 64 + index * 296,
          label: index === 0 ? "ROUND 00 / START" : index === 3 ? "ROUND 08 / CLEAR" : `ROUND 0${index * 2}`,
          values,
          sortedFrom: index === 3 ? 0 : index === 0 ? -1 : values.length - index * 2,
          delay: index * 140,
        }),
      })),
      logicalGroup({
        id: "bubble-rule-group",
        frame: [64, 552, 1152, 72],
        animation: stagger(4, 140, 320),
        children: roundRect({
          id: "bubble-rule",
          frame: [64, 552, 1152, 72],
          style: { fill: theme.colors.yellow, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 4, padding: 14 },
          textFrame: {
            text: "RULE 01  /  相邻比较 → 交换 → 本轮最大值归位",
            style: { base: theme.textStyles.digital, fontSize: 22, color: theme.colors.ink },
            verticalAnchor: "middle",
          },
        },
        ),
      }),
    ],
  });
}

export function quickSlide() {
  const frames = quickFrames(INPUT);
  const picks: QuickFrame[] = [frames[0]!, frames[2]!, frames[4]!, frames[frames.length - 1]!];
  return arcadeSlide({
    id: "quicksort",
    index: "04",
    label: "GAME 02 / SORTING RACE",
    code: "quickSort([7,2,9,4,1,8,3,6,5])",
    notes: "快速排序：选择基准值，把较小元素放到左侧，再递归处理两侧。黄色是当前基准值。",
    children: [
      text({ id: "quick-title", frame: [48, 88, 900, 54], text: "快速排序：选一个裁判", style: theme.textStyles.title }),
      text({ id: "quick-subtitle", frame: [48, 146, 980, 28], text: "基准值归位后，左边都比它小，右边都比它大。", style: theme.textStyles.body }),
      ...picks.map((frame, index) => logicalGroup({
        id: `quick-frame-group-${index}`,
        frame: [64 + index * 296, 196, 272, 330],
        animation: stagger(index, 140, 360),
        children: FramePanel({
          id: `quick-frame-${index}`,
          x: 64 + index * 296,
          label: index === 0 ? "PIVOT / READY" : index === 3 ? "RECURSION / CLEAR" : `PARTITION 0${index}`,
          values: frame.values,
          pivot: frame.pivot,
          sortedFrom: index === 3 ? 0 : -1,
          delay: index * 140,
        }),
      })),
      logicalGroup({
        id: "quick-rule-group",
        frame: [64, 552, 1152, 72],
        animation: stagger(4, 140, 320),
        children: roundRect({
          id: "quick-rule",
          frame: [64, 552, 1152, 72],
          style: { fill: theme.colors.blue, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 4, padding: 14 },
          textFrame: {
            text: "RULE 02  /  选基准 → 分区 → 递归左右两边",
            style: { base: theme.textStyles.digital, fontSize: 22, color: theme.colors.white },
            verticalAnchor: "middle",
          },
        },
        ),
      }),
    ],
  });
}
