import { defineSlide, rect } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function hierarchySlide() {
  return defineSlide({
    id: "hierarchy",
    transition: { effect: "morph", duration: 1400 },
    notes:
      "06 变形。“平 滑”缩到左上角，“变 形”放大占据页面下半部；钴蓝圆点变成右上角的钴蓝圆角方。",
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
        frame: [1010, 64, 200, 200],
        geometry: { kind: "roundRect", radius: 62 },
        fill: theme.colors.blue!,
      }),
      typeNode(theme, {
        id: "char-ping",
        name: "!!t1",
        frame: [64, 64, 150, 110],
        text: "平",
        fontSize: 84,
        color: theme.colors.ink!,
      }),
      typeNode(theme, {
        id: "char-hua",
        name: "!!t2",
        frame: [220, 64, 150, 110],
        text: "滑",
        fontSize: 84,
        color: theme.colors.blue!,
      }),
      typeNode(theme, {
        id: "char-bian",
        name: "!!t3",
        frame: [80, 270, 500, 360],
        text: "变",
        fontSize: 300,
        color: theme.colors.coral!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "char-xing",
        name: "!!t4",
        frame: [620, 270, 500, 360],
        text: "形",
        fontSize: 300,
        color: theme.colors.ink!,
        textAlign: "center",
      }),
    ],
  });
}
