import { paragraph, rect, roundRect, span, text, type AuthorChildren } from "@faslide/sdk";
import { lifeFrames } from "../lib/algorithms";
import theme from "../theme";
import { arcadeSlide, logicalGroup, stagger } from "../ui/frame";

function GenerationGrid({ id, grid, previous, delay, originX, originY }: { id: string; grid: boolean[][]; previous?: boolean[][]; delay: number; originX: number; originY: number }): AuthorChildren {
  const rows = grid.length;
  const columns = grid[0]!.length;
  const palette = [theme.colors.blue, theme.colors.red, theme.colors.green, theme.colors.ink];
  return grid.flatMap((row, y) => row.map((alive, x) => {
    const newborn = alive && previous !== undefined && !previous[y]?.[x];
    return rect({
      id: `${id}-cell-${x}-${y}`,
        frame: [originX + 20 + x * 16, originY + 58 + y * 16, 13, 13],
      style: {
        fill: !alive ? theme.colors.soft : newborn ? theme.colors.red : palette[Math.min(delay / 300, 3)]!,
        stroke: { color: theme.colors.surface, width: 1 },
      },
    });
  }));
}

export function lifeSlide() {
  const frames = lifeFrames(8, 14, 4);
  return arcadeSlide({
    id: "game-of-life",
    index: "05",
    label: "GAME 03 / CELLULAR AUTOMATA",
    code: "life({ rule: 'B3/S23', generations: 4 })",
    notes: "康威生命游戏：活细胞周围有 2 或 3 个活邻居时存活，死细胞周围恰好有 3 个活邻居时诞生。",
    children: [
      text({ id: "life-title", frame: [48, 88, 980, 54], text: "生命游戏：简单规则，复杂剧情", style: theme.textStyles.title }),
      text({ id: "life-subtitle", frame: [48, 146, 1000, 28], text: "没有玩家操作，只有下一代对上一代的响应。", style: theme.textStyles.body }),
      ...frames.map((grid, index) => logicalGroup({
        id: `life-generation-group-${index}`,
        frame: [64 + index * 296, 196, 272, 268],
        animation: stagger(index, 180, 380),
        children: [
          rect({ id: `life-panel-${index}`, frame: [64 + index * 296, 196, 272, 268], style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 2 } } }),
          text({ id: `life-label-${index}`, frame: [84 + index * 296, 210, 232, 22], text: index === 0 ? "GEN 00 / SEED" : `GEN 0${index}`, style: theme.textStyles.code }),
          ...GenerationGrid({ id: `life-grid-${index}`, grid, previous: frames[index - 1], delay: index * 300, originX: 64 + index * 296, originY: 196 }),
        ],
      })),
      logicalGroup({
        id: "life-rule-group",
        frame: [64, 500, 1152, 116],
        animation: stagger(4, 180, 320),
        children: roundRect({
          id: "life-rule",
          frame: [64, 500, 1152, 116],
          style: { fill: theme.colors.ink, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 4, padding: 18 },
          textFrame: {
            text: [
              paragraph({
                parts: [span("B3 / S23", { fontFamily: theme.fonts.digital, fontSize: 30, color: theme.colors.yellow, fontWeight: "bold" })],
                style: theme.textStyles.body,
              }),
              paragraph({
                parts: [span("诞生：3 个邻居　·　存活：2 或 3 个邻居　·　其他：死亡", { fontFamily: theme.fonts.body, fontSize: 17, color: theme.colors.surface })],
                style: theme.textStyles.body,
                spaceBefore: 8,
              }),
            ],
          },
        },
        ),
      }),
    ],
  });
}
