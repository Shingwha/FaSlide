import { defineSlide, rect, type ColorValue } from "@faslide/sdk";
import theme from "../theme";
import { castNode } from "../ui/cast";
import { typeNode } from "../ui/type";

interface WaveSpec {
  number: string;
  size: number;
  fill: ColorValue;
}

const specs: WaveSpec[] = [
  { number: "01", size: 64, fill: theme.colors.blue! },
  { number: "02", size: 28, fill: theme.colors.ink! },
  { number: "03", size: 64, fill: theme.colors.coral! },
  { number: "04", size: 28, fill: theme.colors.ink! },
  { number: "05", size: 64, fill: theme.colors.yellow! },
  { number: "06", size: 28, fill: theme.colors.ink! },
  { number: "07", size: 64, fill: theme.colors.mint! },
  { number: "08", size: 28, fill: theme.colors.ink! },
];

const wave = specs.map((spec, index) => {
  const centerX = 140 + (index * 1000) / 7;
  const centerY = 500 + 70 * Math.sin(index * 0.9);
  return castNode({
    id: `order-p${spec.number}`,
    name: `!!p${spec.number}`,
    frame: [
      Math.round((centerX - spec.size / 2) * 10) / 10,
      Math.round((centerY - spec.size / 2) * 10) / 10,
      spec.size,
      spec.size,
    ],
    geometry: { kind: "ellipse" },
    fill: spec.fill,
  });
});

export function orderSlide() {
  return defineSlide({
    id: "order",
    transition: { effect: "morph", duration: 1600 },
    notes:
      "12 序。8 个圆点从圆环排成正弦波浪，大小交替、颜色交替；蓝色圆心移到右上角。文字变为“序”。",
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
        frame: [1080, 96, 120, 120],
        geometry: { kind: "ellipse" },
        fill: theme.colors.blue!,
      }),
      typeNode(theme, {
        id: "word-order",
        name: "!!v3",
        frame: [64, 96, 440, 350],
        text: "序",
        fontSize: 300,
        color: theme.colors.ink!,
        textAlign: "center",
      }),
      ...wave,
    ],
  });
}
