import { rect, roundRect, text } from "@faslide/sdk";
import { libraryIcon } from "@faslide/sdk/icons";
import theme from "../theme";
import { arcadeSlide, logicalGroup, stagger } from "../ui/frame";

const GAMES = [
  { id: "sort", icon: "shuffle", title: "SORTING", zh: "排序赛跑", desc: "比较、交换、分区", color: theme.colors.red },
  { id: "life", icon: "grid-2x2", title: "LIFE", zh: "生命游戏", desc: "规则诞生复杂形态", color: theme.colors.blue },
  { id: "maze", icon: "map", title: "MAZE", zh: "迷宫寻路", desc: "一层一层找到出口", color: theme.colors.green },
  { id: "binary", icon: "search", title: "SEARCH", zh: "二分搜索", desc: "每次排除一半", color: theme.colors.yellow },
  { id: "tree", icon: "git-branch", title: "RECURSION", zh: "递归分支", desc: "把问题拆成自己", color: theme.colors.ink },
] as const;

export function introSlide() {
  return arcadeSlide({
    id: "arcade-map",
    index: "02",
    label: "SELECT YOUR LEVEL",
    code: "select(level)",
    notes: "关卡地图：五个算法小游戏，覆盖排序、细胞自动机、图搜索、二分搜索和递归。",
    children: [
      text({ id: "intro-title", frame: [48, 88, 1000, 54], text: "选择你的关卡", textStyle: theme.textStyles.title }),
      text({ id: "intro-subtitle", frame: [48, 146, 1000, 28], text: "每个关卡都由 TypeScript 生成，所有元素都是原生可编辑对象。", textStyle: theme.textStyles.body }),
      logicalGroup({
        id: "intro-card-bases-group",
        frame: [48, 196, 1192, 402],
        animation: stagger(0, 0, 300),
        children: GAMES.map((game, index) => rect({
          id: `intro-base-${game.id}`,
          frame: [56 + index * 240, 204, 224, 386],
          style: { fill: theme.colors.ink, stroke: "none" },
        })),
      }),
      ...GAMES.map((game, index) => {
        const x = 48 + index * 240;
        return logicalGroup({
          id: `intro-card-content-group-${game.id}`,
          frame: [x, 196, 224, 386],
          animation: stagger(index + 1, 0, 360),
          children: [
            roundRect({
              id: `intro-card-${game.id}`,
              frame: [x, 196, 224, 386],
              style: { fill: index === 0 ? game.color : theme.colors.surface, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 6 },
            }),
            text({ id: `intro-number-${game.id}`, frame: [x + 18, 214, 188, 44], text: `0${index + 1}`, textStyle: { base: theme.textStyles.metric, color: index === 0 ? theme.colors.surface : game.color, fontSize: 40 } }),
            libraryIcon({
              icon: game.icon,
              frame: [x + 64, 286, 96, 96],
              style: { stroke: { color: index === 0 ? theme.colors.surface : theme.colors.ink, width: 1.6 } },
            }),
            text({ id: `intro-en-${game.id}`, frame: [x + 18, 414, 188, 30], text: game.title, textStyle: { base: theme.textStyles.digital, fontSize: 20, color: index === 0 ? theme.colors.surface : theme.colors.ink }, textAlign: "center" }),
            text({ id: `intro-zh-${game.id}`, frame: [x + 18, 452, 188, 32], text: game.zh, textStyle: { base: theme.textStyles.body, fontSize: 19, fontWeight: "bold", color: index === 0 ? theme.colors.surface : theme.colors.ink }, textAlign: "center" }),
            text({ id: `intro-desc-${game.id}`, frame: [x + 18, 506, 188, 48], text: game.desc, textStyle: { base: theme.textStyles.small, color: index === 0 ? theme.colors.surface : theme.colors.muted }, textAlign: "center" }),
          ],
        });
      }),
      text({ id: "intro-hint", frame: [48, 616, 1128, 26], text: "PRESS START  /  从排序赛跑开始，一路打到递归分支。", textStyle: { base: theme.textStyles.digital, fontSize: 19, color: theme.colors.red } }),
    ],
  });
}
