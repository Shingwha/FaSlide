import { defineSlide, rect, type ColorValue } from "@faslide/sdk";
import theme from "../theme";
import { polarFrame } from "../lib/geometry";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

const CENTER_X = 880;
const CENTER_Y = 360;
const RADIUS = 110;

interface DotSpec {
  number: string;
  angle: number;
  size: number;
  fill: ColorValue;
}

const dots: DotSpec[] = [
  { number: "01", angle: 270, size: 52, fill: theme.colors.blue! },
  { number: "02", angle: 315, size: 22, fill: theme.colors.ink! },
  { number: "03", angle: 0, size: 52, fill: theme.colors.coral! },
  { number: "04", angle: 45, size: 22, fill: theme.colors.ink! },
  { number: "05", angle: 90, size: 52, fill: theme.colors.yellow! },
  { number: "06", angle: 135, size: 22, fill: theme.colors.ink! },
  { number: "07", angle: 180, size: 52, fill: theme.colors.mint! },
  { number: "08", angle: 225, size: 22, fill: theme.colors.ink! },
];

const cluster = dots.map((dot) =>
  castNode({
    id: `gather-p${dot.number}`,
    name: `!!p${dot.number}`,
    frame: polarFrame(CENTER_X, CENTER_Y, RADIUS, dot.angle, dot.size, dot.size),
    geometry: { kind: "ellipse" },
    fill: dot.fill,
  }),
);

export function gatherSlide() {
  return defineSlide({
    id: "gather",
    transition: { effect: "morph", duration: 1600 },
    notes:
      "10 聚。8 个圆点从底部直线收成半径 110 的紧凑花环，墨黑圆心由 !!hero 占据。文字“聚”大字与“散”小字将在下一帧互换。",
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
        frame: [832, 312, 96, 96],
        geometry: { kind: "ellipse" },
        fill: theme.colors.ink!,
      }),
      typeNode(theme, {
        id: "word-gather",
        name: "!!v1",
        frame: [64, 220, 440, 360],
        text: "聚",
        fontSize: 300,
        color: theme.colors.ink!,
        textAlign: "center",
      }),
      typeNode(theme, {
        id: "word-scatter",
        name: "!!v2",
        frame: [64, 600, 100, 54],
        text: "散",
        fontSize: 42,
        color: theme.colors.blue!,
      }),
      ...cluster,
    ],
  });
}
