import { defineSlide, rect } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function circleSlide() {
  return defineSlide({
    id: "circle",
    transition: { effect: "morph", duration: 900 },
    notes:
      "01 圆。暖黄圆变成左侧的钴蓝大圆。右侧大字“圆”，右下角小字“方”——下一帧两字互换，圆变成圆角方。",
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
        frame: [120, 150, 440, 440],
        geometry: { kind: "ellipse" },
        fill: theme.colors.blue!,
      }),
      typeNode(theme, {
        id: "word-circle",
        name: "!!wordA",
        frame: [720, 190, 460, 340],
        text: "圆",
        fontSize: 230,
        color: theme.colors.ink!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "word-square",
        name: "!!wordB",
        frame: [1090, 600, 90, 60],
        text: "方",
        fontSize: 40,
        color: theme.colors.coral!,
        textAlign: "center",
      }),
    ],
  });
}
