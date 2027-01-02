import { defineSlide, rect } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function swapSlide() {
  return defineSlide({
    id: "swap",
    transition: { effect: "morph", duration: 1400 },
    notes:
      "07 形变。“变”和“形”左右互换，读法从“变形”变成“形变”，两个都是真实词语；背景翻黑，两字换色，右上圆角方缩成右下角珊瑚圆点。",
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
        frame: [1120, 570, 64, 64],
        geometry: { kind: "ellipse" },
        fill: theme.colors.coral!,
      }),
      typeNode(theme, {
        id: "char-xing",
        name: "!!t4",
        frame: [80, 270, 500, 360],
        text: "形",
        fontSize: 300,
        color: theme.colors.yellow!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "char-bian",
        name: "!!t3",
        frame: [620, 270, 500, 360],
        text: "变",
        fontSize: 300,
        color: theme.colors.coolWhite!,
        textAlign: "center",
      }),
    ],
  });
}
