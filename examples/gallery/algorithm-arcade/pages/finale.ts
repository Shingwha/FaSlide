import { rect, roundRect, text } from "@faslide/sdk";
import theme from "../theme";
import { arcadeSlide, logicalGroup, PixelButton, stagger } from "../ui/frame";

const SCORES = [
  { label: "SORT", value: "009600", color: theme.colors.red },
  { label: "LIFE", value: "007200", color: theme.colors.blue },
  { label: "MAZE", value: "008400", color: theme.colors.green },
  { label: "SEARCH", value: "010000", color: theme.colors.yellow },
  { label: "TREE", value: "012800", color: theme.colors.ink },
];

export function codeCabinetSlide() {
  const lines = [
    ["SORT", "if (a[i] > a[i + 1]) swap(a[i], a[i + 1])"],
    ["LIFE", "next = neighbors === 3 || (alive && neighbors === 2)"],
    ["MAZE", "queue.push(start) → visit → parent[next] = current"],
    ["SEARCH", "mid = (low + high) >> 1"],
    ["TREE", "grow(left) + grow(right)"],
  ] as const;
  return arcadeSlide({
    id: "code-cabinet",
    index: "11",
    label: "BEHIND THE CABINET / SOURCE CODE",
    code: "TypeScript → Scene → native PPTX",
    notes: "源码柜：页面背后只是普通 TypeScript 函数，没有图片拼贴。",
    children: [
      text({ id: "cabinet-title", frame: [48, 88, 1000, 54], text: "打开街机的后盖", textStyle: theme.textStyles.title }),
      text({ id: "cabinet-subtitle", frame: [48, 146, 1000, 28], text: "你看到的是原生对象，不是截图；改一行代码，就能改整页。", textStyle: theme.textStyles.body }),
      logicalGroup({
        id: "cabinet-panel-group",
        frame: [64, 196, 1152, 420],
        animation: stagger(0, 0, 480),
        children: [
          rect({ id: "cabinet-panel", frame: [64, 196, 1152, 420], style: { fill: theme.colors.ink, stroke: { color: theme.colors.ink, width: 3 } } }),
          ...lines.flatMap(([label, code], index) => [
            rect({ id: `cabinet-row-${index}`, frame: [88, 220 + index * 74, 1104, 58], style: { fill: index % 2 === 0 ? "#232323" : "#1B1B1B", stroke: "none" } }),
            text({ id: `cabinet-label-${index}`, frame: [108, 236 + index * 74, 120, 24], text: label, textStyle: { base: theme.textStyles.code, color: theme.colors.yellow, fontSize: 17 } }),
            text({ id: `cabinet-code-${index}`, frame: [250, 234 + index * 74, 900, 28], text: code, textStyle: { base: theme.textStyles.code, color: theme.colors.surface, fontSize: 18 } }),
          ]),
        ],
      }),
    ],
  });
}

export function finaleSlide() {
  return arcadeSlide({
    id: "high-score",
    index: "12",
    label: "LEVEL CLEAR / HIGH SCORE",
    code: "thanksForPlaying()",
    notes: "终章：五个关卡全部完成。FaSlide 把 TypeScript 变成原生、可编辑、可播放的 PowerPoint。",
    children: [
      text({ id: "finale-kicker", frame: [48, 96, 1000, 26], text: "ALL LEVELS COMPLETE", textStyle: theme.textStyles.label }),
      text({ id: "finale-title", frame: [48, 142, 1000, 92], text: "LEVEL CLEAR!", textStyle: { base: theme.textStyles.display, fontSize: 88, color: theme.colors.ink } }),
      text({ id: "finale-subtitle", frame: [48, 246, 1000, 36], text: "算法不只是复杂度表，也可以是一台好玩的街机。", textStyle: theme.textStyles.body }),
      logicalGroup({
        id: "finale-card-bases-group",
        frame: [48, 322, 1192, 166],
        animation: stagger(0, 0, 300),
        children: SCORES.map((_score, index) => rect({
          id: `finale-base-${index}`,
          frame: [56 + index * 240, 330, 224, 150],
          style: { fill: theme.colors.ink, stroke: "none" },
        })),
      }),
      ...SCORES.map((score, index) => logicalGroup({
        id: `finale-card-content-group-${index}`,
        frame: [48 + index * 240, 322, 224, 150],
        animation: stagger(index + 1, 0, 340),
        children: [
          roundRect({
            id: `finale-card-${index}`,
            frame: [48 + index * 240, 322, 224, 150],
            style: { fill: score.color, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 4 },
            textFrame: {
              padding: 14,
              text: `${score.label}\n${score.value}`,
              textStyle: { base: theme.textStyles.digital, fontSize: 22, color: score.color === theme.colors.yellow ? theme.colors.ink : theme.colors.white },
              textAlign: "center",
              verticalAnchor: "middle",
            },
          }),
        ],
      })),
      logicalGroup({
        id: "finale-bottom-group",
        frame: [48, 520, 704, 88],
        animation: stagger(6, 0, 340),
        children: [
          ...PixelButton({
            id: "finale-restart",
            frame: [48, 520, 300, 72],
            label: "RUN AGAIN",
            fill: "red",
          }),
          text({ id: "finale-score-label", frame: [392, 532, 300, 22], text: "TOTAL HIGH SCORE", textStyle: theme.textStyles.code }),
          text({ id: "finale-score", frame: [392, 556, 360, 52], text: "055600", textStyle: { base: theme.textStyles.metric, color: theme.colors.blue, fontSize: 52 } }),
        ],
      }),
      logicalGroup({
        id: "finale-native-group",
        frame: [840, 540, 376, 60],
        animation: stagger(7, 0, 280),
        children: text({ id: "finale-native", frame: [840, 540, 376, 60], text: "12 PAGES\n100% NATIVE", textStyle: { base: theme.textStyles.digital, fontSize: 24 }, textAlign: "right" }),
      }),
    ],
  });
}
