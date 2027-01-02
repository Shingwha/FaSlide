import { defineSlide, rect, type ColorValue } from "@faslide/sdk";
import theme from "../theme";
import { polarFrame } from "../lib/geometry";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

const CENTER_X = 880;
const CENTER_Y = 360;
const RADIUS = 230;

interface DotSpec {
  number: string;
  angle: number;
  size: number;
  fill: ColorValue;
}

const dots: DotSpec[] = [
  { number: "01", angle: 270, size: 92, fill: theme.colors.blue! },
  { number: "02", angle: 315, size: 34, fill: theme.colors.coolWhite! },
  { number: "03", angle: 0, size: 92, fill: theme.colors.coral! },
  { number: "04", angle: 45, size: 34, fill: theme.colors.coolWhite! },
  { number: "05", angle: 90, size: 92, fill: theme.colors.yellow! },
  { number: "06", angle: 135, size: 34, fill: theme.colors.coolWhite! },
  { number: "07", angle: 180, size: 92, fill: theme.colors.mint! },
  { number: "08", angle: 225, size: 34, fill: theme.colors.coolWhite! },
];

const ring = dots.map((dot) =>
  castNode({
    id: `scatter-p${dot.number}`,
    name: `!!p${dot.number}`,
    frame: polarFrame(CENTER_X, CENTER_Y, RADIUS, dot.angle, dot.size, dot.size),
    geometry: { kind: "ellipse" },
    fill: dot.fill,
  }),
);

export function scatterSlide() {
  return defineSlide({
    id: "scatter",
    transition: { effect: "morph", duration: 1700 },
    notes:
      "11 散。背景翻黑，花环从半径 110 展开成 230 的大环；四个大点换色，四个小点由墨黑变白，圆心由墨黑变白。文字“聚”和“散”互换大小与位置。",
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
        frame: [820, 300, 120, 120],
        geometry: { kind: "ellipse" },
        fill: theme.colors.coolWhite!,
      }),
      typeNode(theme, {
        id: "word-scatter",
        name: "!!v2",
        frame: [64, 220, 480, 360],
        text: "散",
        fontSize: 300,
        color: theme.colors.yellow!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "word-gather",
        name: "!!v1",
        frame: [64, 600, 100, 54],
        text: "聚",
        fontSize: 42,
        color: theme.colors.softInk!,
      }),
      ...ring,
    ],
  });
}
