import { defineSlide, rect } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

export function sentenceSlide() {
  return defineSlide({
    id: "sentence",
    transition: { effect: "morph", duration: 1300 },
    notes:
      "08 句。“变”从上一页的右侧飞入这一行末尾，成为“文字会变”的最后一个字；“文 字 会”淡入，“形”淡出。",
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
        frame: [1120, 572, 72, 72],
        geometry: { kind: "ellipse" },
        fill: theme.colors.blue!,
      }),
      typeNode(theme, {
        id: "char-wen",
        name: "!!u1",
        frame: [64, 205, 260, 310],
        text: "文",
        fontSize: 230,
        color: theme.colors.ink!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "char-zi",
        name: "!!u2",
        frame: [330, 205, 260, 310],
        text: "字",
        fontSize: 230,
        color: theme.colors.blue!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "char-hui",
        name: "!!u3",
        frame: [596, 205, 260, 310],
        text: "会",
        fontSize: 230,
        color: theme.colors.ink!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "char-bian",
        name: "!!t3",
        frame: [862, 205, 300, 310],
        text: "变",
        fontSize: 230,
        color: theme.colors.coral!,
        textAlign: "center",
      }),
    ],
  });
}
