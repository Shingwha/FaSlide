import { defineSlide, rect } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function coverSlide() {
  return defineSlide({
    id: "cover",
    transition: { effect: "morph", duration: 1200 },
    notes:
      "封面。只保留 MORPH 与一个暖黄圆，没有副标题。全篇只使用 Morph 转场，无页内动画。",
    children: [
      rect({
        id: "backdrop",
        name: "!!backdrop",
        frame: [0, 0, 1280, 720],
        style: { fill: theme.colors.blue! },
      }),
      typeNode(theme, {
        id: "cover-title",
        frame: [52, 124, 760, 270],
        text: "MORPH",
        fontSize: 236,
        color: theme.colors.coolWhite!,
        lineHeight: 0.9,
      }),
      castNode({
        id: "cast-hero",
        name: "!!hero",
        frame: [850, 180, 350, 350],
        geometry: { kind: "ellipse" },
        fill: theme.colors.yellow!,
      }),
    ],
  });
}
