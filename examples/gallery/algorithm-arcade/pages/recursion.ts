import { equation, line, rect, roundRect, text } from "@faslide/sdk";
import { recursionSegments } from "../lib/algorithms";
import theme from "../theme";
import { arcadeSlide, logicalGroup, stagger } from "../ui/frame";

export function recursionSlide() {
  const segments = recursionSegments(5);
  const colors = [theme.colors.ink, theme.colors.blue, theme.colors.red, theme.colors.green, theme.colors.ink];
  return arcadeSlide({
    id: "recursion-tree",
    index: "08",
    label: "BONUS LEVEL / RECURSION",
    code: "grow(depth = 5, length = 132)",
    notes: "递归：把大问题拆成结构相同的小问题，直到达到终止条件。",
    children: [
      text({ id: "recursion-title", frame: [48, 88, 980, 54], text: "递归树：自己调用自己", textStyle: theme.textStyles.title }),
      text({ id: "recursion-subtitle", frame: [48, 146, 1000, 28], text: "每一次分支，都是同一个函数处理一个更小的问题。", textStyle: theme.textStyles.body }),
      logicalGroup({
        id: "recursion-tree-group",
        frame: [536, 190, 664, 430],
        animation: stagger(1, 180, 480),
        children: [
      rect({ id: "recursion-panel", frame: [536, 190, 664, 430], style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 2 } } }),
      ...segments.map((segment, index) => line({
        id: `recursion-branch-${index}`,
        from: [860 + segment.x1, 586 + segment.y1],
        to: [860 + segment.x2, 586 + segment.y2],
        style: { stroke: { color: colors[segment.depth - 1] ?? theme.colors.ink, width: 10 - segment.depth, linecap: "round" } },
      })),
      roundRect({ id: "recursion-root", frame: [846, 572, 28, 28], style: { fill: theme.colors.yellow, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 14 } }),
        ],
      }),
      logicalGroup({
        id: "recursion-stack-group",
        frame: [64, 190, 432, 430],
        animation: stagger(0, 0, 420),
        children: [
      rect({ id: "recursion-info-panel", frame: [64, 190, 432, 430], style: { fill: theme.colors.ink, stroke: { color: theme.colors.ink, width: 2 } } }),
      text({ id: "recursion-info-label", frame: [92, 214, 376, 22], text: "CALL STACK / DEPTH 05", textStyle: { base: theme.textStyles.code, color: theme.colors.yellow } }),
      equation({ id: "recursion-equation", frame: [92, 254, 376, 72], latex: "T(n)=2T(n-1)+O(1)", fontSize: 30, color: theme.colors.surface }),
      ...Array.from({ length: 5 }, (_, index) => roundRect({
        id: `recursion-call-${index}`,
        frame: [92 + index * 18, 356 + index * 42, 320 - index * 36, 32],
        style: { fill: index === 4 ? theme.colors.red : theme.colors.blue, stroke: { color: theme.colors.surface, width: 1 }, borderRadius: 4 },
        textFrame: {
          padding: 6, text: `grow(${5 - index})`, textStyle: { base: theme.textStyles.code, color: theme.colors.surface, fontSize: 15 }, verticalAnchor: "middle" },
      })),
      text({ id: "recursion-base", frame: [92, 576, 376, 24], text: "BASE CASE  /  depth > 5 → return", textStyle: { base: theme.textStyles.code, color: theme.colors.yellow, fontSize: 15 } }),
        ],
      }),
    ],
  });
}
