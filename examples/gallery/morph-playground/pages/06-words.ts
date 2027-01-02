import { defineSlide, rect } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function wordsSlide() {
  return defineSlide({
    id: "words",
    transition: { effect: "morph", duration: 1300 },
    notes:
      "05 词。四个大字“平 滑 变 形”以 2×2 铺开，中心是一颗钴蓝圆点；下一帧“平 滑”缩到左上，“变 形”放大占据页面。",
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
        frame: [616, 336, 48, 48],
        geometry: { kind: "ellipse" },
        fill: theme.colors.blue!,
      }),
      typeNode(theme, {
        id: "char-ping",
        name: "!!t1",
        frame: [80, 90, 520, 280],
        text: "平",
        fontSize: 230,
        color: theme.colors.ink!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "char-hua",
        name: "!!t2",
        frame: [680, 90, 520, 280],
        text: "滑",
        fontSize: 230,
        color: theme.colors.blue!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "char-bian",
        name: "!!t3",
        frame: [80, 380, 520, 280],
        text: "变",
        fontSize: 230,
        color: theme.colors.coral!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "char-xing",
        name: "!!t4",
        frame: [680, 380, 520, 280],
        text: "形",
        fontSize: 230,
        color: theme.colors.ink!,
        textAlign: "center",
      }),
    ],
  });
}
