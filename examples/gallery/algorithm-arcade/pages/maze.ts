import { paragraph, rect, roundRect, span, text, type AuthorChildren } from "@faslide/sdk";
import { mazePath } from "../lib/algorithms";
import theme from "../theme";
import { arcadeSlide, logicalGroup, stagger } from "../ui/frame";

const MAZE = [
  "###########",
  "#S....#...#",
  "#.##..#.#.#",
  "#.....#.#.#",
  "#.#####.#.#",
  "#.......#E#",
  "###########",
];

export function mazeSlide() {
  const path = mazePath();
  const pathKeys = new Set(path.map((point) => `${point.x},${point.y}`));
  return arcadeSlide({
    id: "maze-bfs",
    index: "06",
    label: "GAME 04 / MAZE RUNNER",
    code: "bfs(maze, start, exit)",
    notes: "广度优先搜索：一层一层扩展，第一次到达终点时得到最短路径。",
    children: [
      text({ id: "maze-title", frame: [48, 88, 980, 54], text: "迷宫寻路：先近后远", style: theme.textStyles.title }),
      text({ id: "maze-subtitle", frame: [48, 146, 1000, 28], text: "BFS 像水波一样扩散，因此第一次碰到终点就是最短路线。", style: theme.textStyles.body }),
      logicalGroup({
        id: "maze-board-group",
        frame: [72, 190, 464, 312],
        animation: stagger(0, 0, 420),
        children: [
      rect({ id: "maze-board", frame: [72, 190, 464, 312], style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 3 } } }),
      ...MAZE.flatMap((row, y) => [...row].map((cell, x) => {
        const key = `${x},${y}`;
        const isPath = pathKeys.has(key);
        const fill = cell === "#"
          ? theme.colors.ink
          : cell === "S"
            ? theme.colors.green
            : cell === "E"
              ? theme.colors.yellow
              : theme.colors.surface;
        return rect({
          id: `maze-cell-${x}-${y}`,
          frame: [84 + x * 40, 202 + y * 40, 36, 36],
          style: { fill, stroke: { color: theme.colors.soft, width: 1 } },
        });
      })),
      ...path.map((point, index) => rect({
        id: `maze-path-${index}`,
        frame: [92 + point.x * 40, 210 + point.y * 40, 20, 20],
        style: { fill: theme.colors.red, stroke: { color: theme.colors.ink, width: 1 }, borderRadius: 3 },
      })),
        ],
      }),
      logicalGroup({
        id: "maze-code-group",
        frame: [584, 190, 616, 312],
        animation: stagger(1, 180, 420),
        children: [
      roundRect({
        id: "maze-code-panel",
        frame: [584, 190, 616, 312],
        style: { fill: theme.colors.ink, stroke: { color: theme.colors.ink, width: 3 }, borderRadius: 4, padding: 24 },
      }),
      text({ id: "maze-code-label", frame: [612, 212, 560, 22], text: "BFS / QUEUE PROTOCOL", style: { base: theme.textStyles.code, color: theme.colors.yellow } }),
      text({
        id: "maze-steps",
        frame: [612, 250, 552, 170],
        text: [
          paragraph({ parts: [span("把起点放入队列", { color: theme.colors.surface })], list: { type: "number" }, style: { base: theme.textStyles.body, color: theme.colors.surface, fontSize: 18 }, spaceAfter: 10 }),
          paragraph({ parts: [span("取出队首，检查四个方向", { color: theme.colors.surface })], list: { type: "number" }, style: { base: theme.textStyles.body, color: theme.colors.surface, fontSize: 18 }, spaceAfter: 10 }),
          paragraph({ parts: [span("第一次到达终点时，回溯父节点", { color: theme.colors.surface })], list: { type: "number" }, style: { base: theme.textStyles.body, color: theme.colors.surface, fontSize: 18 } }),
        ],
      }),
      text({ id: "maze-path-label", frame: [612, 438, 220, 20], text: "SHORTEST PATH", style: { base: theme.textStyles.code, color: theme.colors.yellow } }),
      text({ id: "maze-path-value", frame: [612, 460, 220, 44], text: `${path.length} STEPS`, style: { base: theme.textStyles.metric, color: theme.colors.surface, fontSize: 42 } }),
      text({ id: "maze-complexity", frame: [880, 452, 280, 52], text: "TIME  O(V + E)\nSPACE O(V)", style: { base: theme.textStyles.code, color: theme.colors.surface, fontSize: 18 }, textAlign: "end" }),
        ],
      }),
      text({ id: "maze-legend", frame: [72, 532, 1128, 28], text: "■ 起点　■ 终点　■ 最短路径　■ 墙壁", style: { base: theme.textStyles.body, fontSize: 15, color: theme.colors.muted } }),
      logicalGroup({
        id: "maze-tip-group",
        frame: [72, 576, 1128, 56],
        animation: stagger(2, 180, 300),
        children: roundRect({
          id: "maze-tip",
          frame: [72, 576, 1128, 56],
          style: { fill: theme.colors.yellow, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 4, padding: 12 },
          textFrame: { text: "PRO TIP  /  先标记访问过，再入队，避免同一格被重复探索。", style: { base: theme.textStyles.digital, fontSize: 19, color: theme.colors.ink }, verticalAnchor: "middle" },
        }),
      }),
    ],
  });
}
