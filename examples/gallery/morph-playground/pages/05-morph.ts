import { defineSlide, paragraph, rect, span } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function morphSlide() {
  return defineSlide({
    id: "morph",
    transition: { effect: "morph", duration: 1500, by: "character" },
    notes:
      "04 字。暖黄底上，珊瑚色小号 MORPH 逐字放大成墨色 MORPH，字母 O 为钴蓝；本页切换使用 by: character。暖黄圆角方缩成 H 后面的珊瑚色圆点。",
    children: [
      rect({
        id: "backdrop",
        name: "!!backdrop",
        frame: [0, 0, 1280, 720],
        style: { fill: theme.colors.yellow! },
      }),
      typeNode(theme, {
        id: "wordmark",
        name: "!!wordmark",
        frame: [56, 150, 1190, 390],
        text: [
          paragraph({
            parts: [
              span("M", { color: theme.colors.ink! }),
              span("O", { color: theme.colors.blue! }),
              span("RPH", { color: theme.colors.ink! }),
            ],
          }),
        ],
        fontSize: 340,
        color: theme.colors.ink!,
        lineHeight: 0.9,
      }),
      castNode({
        id: "cast-hero",
        name: "!!hero",
        frame: [1016, 226, 54, 54],
        geometry: { kind: "ellipse" },
        fill: theme.colors.coral!,
      }),
    ],
  });
}
