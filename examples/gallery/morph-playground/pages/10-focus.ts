import { defineSlide, rect } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

const seedDots = Array.from({ length: 8 }, (_, index) => {
  const number = String(index + 1).padStart(2, "0");
  return castNode({
    id: `seed-${number}`,
    name: `!!p${number}`,
    frame: [64 + index * 26, 652, 12, 12],
    geometry: { kind: "ellipse" },
    fill: theme.colors.blue!,
  });
});

export function focusSlide() {
  return defineSlide({
    id: "focus",
    transition: { effect: "morph", duration: 1300 },
    notes:
      "09 会变。“文 字”缩到左上角，“会 变”放大成主视觉；底部出现 8 个钴蓝小圆点，下一帧将收成花环。",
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
        frame: [64, 80, 130, 110],
        text: "文",
        fontSize: 72,
        color: theme.colors.ink!,
      }),
      typeNode(theme, {
        id: "char-zi",
        name: "!!u2",
        frame: [196, 80, 130, 110],
        text: "字",
        fontSize: 72,
        color: theme.colors.blue!,
      }),
      typeNode(theme, {
        id: "char-hui",
        name: "!!u3",
        frame: [100, 280, 520, 380],
        text: "会",
        fontSize: 300,
        color: theme.colors.ink!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "char-bian",
        name: "!!t3",
        frame: [620, 280, 520, 380],
        text: "变",
        fontSize: 300,
        color: theme.colors.coral!,
        textAlign: "center",
      }),
      ...seedDots,
    ],
  });
}
