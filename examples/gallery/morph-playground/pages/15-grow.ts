import { defineSlide, paragraph, rect, span } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function growSlide() {
  return defineSlide({
    id: "grow",
    transition: { effect: "morph", duration: 1600 },
    notes:
      "14 收尾。“下一页”从满版缩小并移到第一行，第二行“从这一页长出来。”淡入；8 个圆点淡出，蓝色圆心长成右侧的大黄圆。全篇只使用 Morph 转场。",
    children: [
      rect({
        id: "backdrop",
        name: "!!backdrop",
        frame: [0, 0, 1280, 720],
        style: { fill: theme.colors.ink! },
      }),
      castNode({
        id: "cast-hero",
        name: "!!hero",
        frame: [950, 310, 270, 270],
        geometry: { kind: "ellipse" },
        fill: theme.colors.yellow!,
      }),
      typeNode(theme, {
        id: "word-next",
        name: "!!next",
        frame: [64, 150, 620, 140],
        text: [
          paragraph({
            parts: [
              span("下", { color: theme.colors.coolWhite! }),
              span("一", { color: theme.colors.yellow! }),
              span("页", { color: theme.colors.coolWhite! }),
            ],
          }),
        ],
        fontSize: 104,
        color: theme.colors.coolWhite!,
      }),
      typeNode(theme, {
        id: "word-grow",
        name: "!!grow",
        frame: [64, 272, 920, 140],
        text: [
          paragraph({
            parts: ["从这一页", span("长出来", { color: theme.colors.yellow! }), "。"],
          }),
        ],
        fontSize: 104,
        color: theme.colors.coolWhite!,
      }),
    ],
  });
}
