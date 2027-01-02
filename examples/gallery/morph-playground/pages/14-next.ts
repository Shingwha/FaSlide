import { defineSlide, paragraph, rect, span, type ColorValue } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

interface RowSpec {
  number: string;
  size: number;
  fill: ColorValue;
}

const specs: RowSpec[] = [
  { number: "01", size: 36, fill: theme.colors.blue! },
  { number: "02", size: 16, fill: theme.colors.ink! },
  { number: "03", size: 36, fill: theme.colors.coral! },
  { number: "04", size: 16, fill: theme.colors.ink! },
  { number: "05", size: 36, fill: theme.colors.yellow! },
  { number: "06", size: 16, fill: theme.colors.ink! },
  { number: "07", size: 36, fill: theme.colors.mint! },
  { number: "08", size: 16, fill: theme.colors.ink! },
];

const row = specs.map((spec, index) => {
  const centerX = 140 + (index * 1000) / 7;
  return castNode({
    id: `next-p${spec.number}`,
    name: `!!p${spec.number}`,
    frame: [Math.round((centerX - spec.size / 2) * 10) / 10, 620 - spec.size / 2, spec.size, spec.size],
    geometry: { kind: "ellipse" },
    fill: spec.fill,
  });
});

export function nextSlide() {
  return defineSlide({
    id: "next",
    transition: { effect: "morph", duration: 1400 },
    notes:
      "13 页。8 个圆点从波浪落成一条底部横线，右上蓝圆放大；大字“下一页”入场，下一帧它会缩小并飞到第一行。",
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
        frame: [1060, 150, 160, 160],
        geometry: { kind: "ellipse" },
        fill: theme.colors.blue!,
      }),
      typeNode(theme, {
        id: "word-next",
        name: "!!next",
        frame: [64, 200, 1000, 380],
        text: [
          paragraph({
            parts: [
              span("下", { color: theme.colors.ink! }),
              span("一", { color: theme.colors.blue! }),
              span("页", { color: theme.colors.coral! }),
            ],
          }),
        ],
        fontSize: 300,
        color: theme.colors.ink!,
      }),
      ...row,
    ],
  });
}
