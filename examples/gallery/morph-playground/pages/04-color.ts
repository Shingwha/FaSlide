import { defineSlide, rect } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function colorSlide() {
  return defineSlide({
    id: "color",
    transition: { effect: "morph", duration: 1200 },
    notes:
      "03 色。背景由浅色翻入墨黑，圆角方由钴蓝换成暖黄；色字由蓝变白，方字缩到左下角；右下角出现珊瑚色小号 MORPH，下一帧逐字放大。",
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
        frame: [700, 130, 460, 460],
        geometry: { kind: "roundRect", radius: 145 },
        fill: theme.colors.yellow!,
      }),
      typeNode(theme, {
        id: "word-color",
        name: "!!wordC",
        frame: [64, 190, 500, 340],
        text: "色",
        fontSize: 230,
        color: theme.colors.coolWhite!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "word-square",
        name: "!!wordB",
        frame: [64, 600, 90, 60],
        text: "方",
        fontSize: 40,
        color: theme.colors.softInk!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "wordmark",
        name: "!!wordmark",
        frame: [930, 618, 230, 42],
        text: "MORPH",
        fontSize: 28,
        color: theme.colors.coral!,
        textAlign: "right",
        lineHeight: 1.0,
        letterSpacing: 1.2,
      }),
    ],
  });
}
