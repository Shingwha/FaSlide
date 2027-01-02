import { defineSlide, rect } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function squareSlide() {
  return defineSlide({
    id: "square",
    transition: { effect: "morph", duration: 1300 },
    notes:
      "02 方。钴蓝圆变成同色圆角方（squircle），曲率连续；方字变大到左侧并保持珊瑚色，圆字缩到左下角；右下角小字“色”等待接棒。",
    children: [
      rect({
        id: "backdrop",
        name: "!!backdrop",
        frame: [0, 0, 1280, 720],
        style: { fill: theme.colors.background! },
      }),
      castNode({
        id: "cast-hero",
        name: "!!hero",
        frame: [700, 130, 460, 460],
        geometry: { kind: "roundRect", radius: 145 },
        fill: theme.colors.blue!,
      }),
      typeNode(theme, {
        id: "word-square",
        name: "!!wordB",
        frame: [64, 190, 500, 340],
        text: "方",
        fontSize: 230,
        color: theme.colors.coral!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "word-circle",
        name: "!!wordA",
        frame: [64, 600, 90, 60],
        text: "圆",
        fontSize: 40,
        color: theme.colors.muted!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "word-color",
        name: "!!wordC",
        frame: [1090, 600, 90, 60],
        text: "色",
        fontSize: 40,
        color: theme.colors.blue!,
        textAlign: "center",
      }),
    ],
  });
}
