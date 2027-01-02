import { cell, rect, roundRect, table, text } from "@faslide/sdk";
import theme from "../theme";
import { arcadeSlide, logicalGroup, stagger } from "../ui/frame";

export function stackQueueSlide() {
  return arcadeSlide({
    id: "stack-queue",
    index: "09",
    label: "BONUS LEVEL / DATA STRUCTURES",
    code: "stack.pop() // queue.shift()",
    notes: "栈是后进先出，队列是先进先出。相同的数据，不同的出场顺序。",
    children: [
      text({ id: "structures-title", frame: [48, 88, 1000, 54], text: "数据结构：谁先出？", textStyle: theme.textStyles.title }),
      text({ id: "structures-subtitle", frame: [48, 146, 1000, 28], text: "把 1、2、3 放进两种容器，观察它们的顺序。", textStyle: theme.textStyles.body }),
      logicalGroup({
        id: "stack-panel-group",
        frame: [64, 196, 552, 400],
        animation: stagger(0, 0, 420),
        children: [
          rect({ id: "stack-panel", frame: [64, 196, 552, 400], style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 2 } } }),
          text({ id: "stack-label", frame: [92, 218, 496, 30], text: "STACK / 后进先出", textStyle: { base: theme.textStyles.digital, fontSize: 24, color: theme.colors.red } }),
          text({ id: "stack-rule", frame: [92, 258, 496, 24], text: "PUSH ↑　POP ↓", textStyle: theme.textStyles.code }),
          ...[1, 2, 3].map((value, index) => roundRect({
            id: `stack-block-${value}`,
            frame: [208, 500 - index * 82, 264, 64],
            style: { fill: index === 2 ? theme.colors.red : theme.colors.blue, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 4 },
            textFrame: {
              padding: 8, text: String(value), textStyle: { base: theme.textStyles.digital, fontSize: 26, color: theme.colors.white }, textAlign: "center", verticalAnchor: "middle" },
          })),
          text({ id: "stack-top", frame: [484, 326, 104, 28], text: "TOP", textStyle: { base: theme.textStyles.code, color: theme.colors.red }, textAlign: "right" }),
        ],
      }),
      logicalGroup({
        id: "queue-panel-group",
        frame: [664, 196, 552, 400],
        animation: stagger(1, 180, 420),
        children: [
          rect({ id: "queue-panel", frame: [664, 196, 552, 400], style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 2 } } }),
          text({ id: "queue-label", frame: [692, 218, 496, 30], text: "QUEUE / 先进先出", textStyle: { base: theme.textStyles.digital, fontSize: 24, color: theme.colors.blue } }),
          text({ id: "queue-rule", frame: [692, 258, 496, 24], text: "ENQUEUE →　← DEQUEUE", textStyle: theme.textStyles.code }),
          ...["A", "B", "C"].map((value, index) => roundRect({
            id: `queue-block-${value}`,
            frame: [716 + index * 150, 380, 118, 118],
            style: { fill: index === 0 ? theme.colors.yellow : theme.colors.green, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 4 },
            textFrame: {
              padding: 8, text: value, textStyle: { base: theme.textStyles.digital, fontSize: 40, color: theme.colors.ink }, textAlign: "center", verticalAnchor: "middle" },
          })),
          text({ id: "queue-front", frame: [716, 516, 118, 24], text: "FRONT", textStyle: { base: theme.textStyles.code, color: theme.colors.red }, textAlign: "center" }),
        ],
      }),
      logicalGroup({
        id: "structures-result-group",
        frame: [64, 620, 1152, 26],
        animation: stagger(2, 180, 280),
        children: text({ id: "structures-result", frame: [64, 620, 1152, 26], text: "STACK → 3, 2, 1　　QUEUE → A, B, C", textStyle: { base: theme.textStyles.digital, fontSize: 21, color: theme.colors.ink } }),
      }),
    ],
  });
}

export function leaderboardSlide() {
  const rows = [
    ["算法", "最好", "平均", "最坏", "额外空间"],
    ["冒泡排序", "O(n)", "O(n²)", "O(n²)", "O(1)"],
    ["快速排序", "O(n log n)", "O(n log n)", "O(n²)", "O(log n)"],
    ["二分搜索", "O(1)", "O(log n)", "O(log n)", "O(1)"],
    ["BFS", "O(V + E)", "O(V + E)", "O(V + E)", "O(V)"],
    ["生命游戏", "O(rc)", "O(rc)", "O(rc)", "O(rc)"],
  ];
  return arcadeSlide({
    id: "complexity-leaderboard",
    index: "10",
    label: "HIGH SCORE / COMPLEXITY",
    code: "scoreboard(algorithms)",
    notes: "复杂度排行榜：n 为元素数量，V 为顶点数，E 为边数，r×c 为网格尺寸。",
    children: [
      text({ id: "leaderboard-title", frame: [48, 88, 1000, 54], text: "复杂度排行榜", textStyle: theme.textStyles.title }),
      text({ id: "leaderboard-subtitle", frame: [48, 146, 1000, 28], text: "速度不是感觉，是可比较的增长曲线。", textStyle: theme.textStyles.body }),
      logicalGroup({
        id: "complexity-table-group",
        frame: [64, 204, 1152, 360],
        animation: stagger(0, 0, 420),
        children: table({
          id: "complexity-table",
          frame: [64, 204, 1152, 360],
          columns: [300, 210, 220, 210, 212],
          style: theme.tableStyles.arcade,
          headerRows: 1,
          rowHeights: [56, 60, 60, 60, 60, 60],
          rows: rows.map((row, rowIndex) => row.map((value, columnIndex) => cell({
            text: value,
            textAlign: columnIndex === 0 ? "left" : "center",
            textStyle: {
              fontFamily: columnIndex === 0 ? theme.fonts.body : theme.fonts.digital,
              fontSize: columnIndex === 0 ? 16 : 19,
              fontWeight: rowIndex === 0 ? "bold" : "normal",
              color: rowIndex === 0 ? theme.colors.white : theme.colors.ink,
            },
          }))),
        }),
      }),
      logicalGroup({
        id: "leaderboard-note-group",
        frame: [64, 590, 1152, 52],
        animation: stagger(1, 180, 300),
        children: roundRect({
          id: "leaderboard-note",
          frame: [64, 590, 1152, 52],
          style: { fill: theme.colors.yellow, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 4 },
          textFrame: {
            padding: 10, text: "n = 元素数量　V = 顶点数　E = 边数　r × c = 网格尺寸", textStyle: { base: theme.textStyles.body, fontSize: 15 }, verticalAnchor: "middle" },
        }),
      }),
    ],
  });
}
