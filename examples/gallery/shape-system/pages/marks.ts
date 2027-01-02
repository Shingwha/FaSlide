import { path, text, type AuthorChild, type PathCommand } from "@faslide/sdk";
import { box, dot, iPath } from "../lib/draw";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

interface MarkSpec {
  id: string;
  name: string;
  caption: string;
  build: (x: number, y: number) => AuthorChild[];
}

function ellipseArcCommands(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotationDeg: number,
  startDeg: number,
  endDeg: number,
): PathCommand[] {
  const rotation = (rotationDeg * Math.PI) / 180;
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const point = (degrees: number): [number, number] => {
    const t = (degrees * Math.PI) / 180;
    const x = rx * Math.cos(t);
    const y = ry * Math.sin(t);
    return [cx + x * cosR - y * sinR, cy + x * sinR + y * cosR];
  };
  const derivative = (degrees: number): [number, number] => {
    const t = (degrees * Math.PI) / 180;
    const dx = -rx * Math.sin(t);
    const dy = ry * Math.cos(t);
    return [dx * cosR - dy * sinR, dx * sinR + dy * cosR];
  };
  const total = endDeg - startDeg;
  const steps = Math.max(1, Math.ceil(Math.abs(total) / 90));
  const step = total / steps;
  const [startX, startY] = point(startDeg);
  const commands: PathCommand[] = [{ type: "M", x: startX, y: startY }];
  for (let index = 0; index < steps; index++) {
    const a0 = startDeg + index * step;
    const a1 = a0 + step;
    const k = (4 / 3) * Math.tan(((step * Math.PI) / 180) / 4);
    const [x0, y0] = point(a0);
    const [x1, y1] = point(a1);
    const [dx0, dy0] = derivative(a0);
    const [dx1, dy1] = derivative(a1);
    commands.push({
      type: "C",
      c1x: x0 + k * dx0,
      c1y: y0 + k * dy0,
      c2x: x1 - k * dx1,
      c2y: y1 - k * dy1,
      x: x1,
      y: y1,
    });
  }
  if (Math.abs(total) >= 359.9) commands.push({ type: "Z" });
  return commands;
}

function waveCommands(baseline: number): PathCommand[] {
  return [
    { type: "M", x: 30, y: baseline },
    { type: "C", c1x: 48, c1y: baseline - 19, c2x: 66, c2y: baseline - 19, x: 84, y: baseline },
    { type: "C", c1x: 102, c1y: baseline + 19, c2x: 120, c2y: baseline + 19, x: 138, y: baseline },
  ];
}

const marks: readonly MarkSpec[] = [
  {
    id: "orbit",
    name: "Orbit",
    caption: "一个圆、一条轨道、一颗卫星。",
    build: (x, y) => [
      path({
        id: "mark-orbit-ring-back",
        frame: [x + 29, y + 28, 168, 168],
        viewBox: { width: 168, height: 168 },
        commands: ellipseArcCommands(84, 84, 64, 22, -20, 0, 360),
        style: { fill: "none", stroke: { color: theme.colors.coral!, width: 5, linecap: "round" } },
      }),
      dot("mark-orbit-planet", x + 113, y + 112, 36, 36, theme.colors.blue!),
      dot("mark-orbit-shine", x + 100, y + 99, 9, 9, "#5E8DFF"),
      path({
        id: "mark-orbit-ring-front",
        frame: [x + 29, y + 28, 168, 168],
        viewBox: { width: 168, height: 168 },
        commands: ellipseArcCommands(84, 84, 64, 22, -20, 0, 180),
        style: { fill: "none", stroke: { color: theme.colors.coral!, width: 5, linecap: "round" } },
      }),
      dot("mark-orbit-moon", x + 158, y + 82, 8, 8, theme.colors.amber!, { stroke: theme.colors.surface!, width: 3 }),
    ],
  },
  {
    id: "quattro",
    name: "Quattro",
    caption: "两个圆角方与两个圆，错位排列。",
    build: (x, y) => [
      box("mark-quattro-a", x + 58, y + 58, 48, 48, { fill: theme.colors.blue!, radius: 14 }),
      dot("mark-quattro-b", x + 142, y + 82, 24, 24, theme.colors.coral!),
      dot("mark-quattro-c", x + 82, y + 142, 24, 24, theme.colors.amber!),
      box("mark-quattro-d", x + 120, y + 118, 48, 48, { fill: theme.colors.mint!, radius: 14 }),
    ],
  },
  {
    id: "bloom",
    name: "Bloom",
    caption: "四个圆叠成一朵花，中心留白。",
    build: (x, y) => [
      dot("mark-bloom-a", x + 113, y + 86, 27, 27, theme.colors.blue!),
      dot("mark-bloom-b", x + 139, y + 112, 27, 27, theme.colors.coral!),
      dot("mark-bloom-c", x + 113, y + 138, 27, 27, theme.colors.amber!),
      dot("mark-bloom-d", x + 87, y + 112, 27, 27, theme.colors.mint!),
      dot("mark-bloom-core", x + 113, y + 112, 14, 14, theme.colors.surface!),
      dot("mark-bloom-dot", x + 113, y + 112, 5, 5, theme.colors.ink!),
    ],
  },
  {
    id: "stack",
    name: "Stack",
    caption: "三条胶囊，依次缩短。",
    build: (x, y) => [
      box("mark-stack-a", x + 63, y + 64, 100, 24, { fill: theme.colors.ink!, radius: 12 }),
      box("mark-stack-b", x + 73, y + 100, 80, 24, { fill: theme.colors.blue!, radius: 12 }),
      box("mark-stack-c", x + 83, y + 136, 60, 24, { fill: theme.colors.coral!, radius: 12 }),
      dot("mark-stack-dot", x + 155, y + 148, 6, 6, theme.colors.amber!),
    ],
  },
  {
    id: "wave",
    name: "Wave",
    caption: "三道起伏的波纹，向同一方向流动。",
    build: (x, y) => [
      path({
        id: "mark-wave-a",
        frame: [x + 29, y + 28, 168, 168],
        viewBox: { width: 168, height: 168 },
        commands: waveCommands(60),
        style: { fill: "none", stroke: { color: theme.colors.blue!, width: 10, linecap: "round" } },
      }),
      path({
        id: "mark-wave-b",
        frame: [x + 29, y + 28, 168, 168],
        viewBox: { width: 168, height: 168 },
        commands: waveCommands(84),
        style: { fill: "none", stroke: { color: theme.colors.mint!, width: 10, linecap: "round" } },
      }),
      path({
        id: "mark-wave-c",
        frame: [x + 29, y + 28, 168, 168],
        viewBox: { width: 168, height: 168 },
        commands: waveCommands(108),
        style: { fill: "none", stroke: { color: theme.colors.coral!, width: 10, linecap: "round" } },
      }),
      dot("mark-wave-dot", x + 163, y + 72, 8, 8, theme.colors.amber!),
    ],
  },
  {
    id: "prism",
    name: "Prism",
    caption: "三角、圆与方，白边叠印。",
    build: (x, y) => [
      iPath("mark-prism-tri", x + 54, y + 54, 118, [
        { type: "M", x: 24, y: 5 },
        { type: "L", x: 44, y: 40 },
        { type: "L", x: 4, y: 40 },
        { type: "Z" },
      ], { fill: theme.colors.amber!, stroke: theme.colors.surface!, width: 2 }),
      dot("mark-prism-circle", x + 136, y + 126, 28, 28, theme.colors.blue!, { stroke: theme.colors.surface!, width: 5 }),
      box("mark-prism-square", x + 72, y + 116, 46, 46, { fill: theme.colors.coral!, stroke: theme.colors.surface!, width: 5, radius: 12 }),
    ],
  },
  {
    id: "mosaic",
    name: "Mosaic",
    caption: "九宫格，三点着色。",
    build: (x, y) => {
      const colors: readonly ("ink" | "blue" | "coral" | "mint")[] = ["ink", "ink", "blue", "ink", "coral", "ink", "mint", "ink", "ink"];
      return colors.flatMap((tone, index) => {
        const col = index % 3;
        const row = Math.floor(index / 3);
        return [box(`mark-mosaic-${index}`, x + 69 + col * 32, y + 69 + row * 32, 24, 24, { fill: theme.colors[tone]!, radius: 8 })];
      });
    },
  },
  {
    id: "loop",
    name: "Loop",
    caption: "两枚圆环，彼此相扣。",
    build: (x, y) => [
      dot("mark-loop-a", x + 94, y + 112, 34, 34, "none", { stroke: theme.colors.blue!, width: 12 }),
      dot("mark-loop-b", x + 132, y + 112, 34, 34, "none", { stroke: theme.colors.coral!, width: 12 }),
      dot("mark-loop-dot", x + 113, y + 112, 8, 8, theme.colors.amber!),
    ],
  },
];

export function marksSlide() {
  const nodes: AuthorChild[] = [];
  marks.forEach((mark, index) => {
    const column = index % 4;
    const row = Math.floor(index / 4);
    const x = 64 + column * 242;
    const y = 218 + row * 380;
    nodes.push(box(`mark-card-${mark.id}`, x, y, 226, 360, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 30 }));
    nodes.push(box(`mark-stage-${mark.id}`, x + 29, y + 28, 168, 168, { fill: theme.colors.tint!, radius: 44 }));
    nodes.push(...mark.build(x, y));
    nodes.push(text({ id: `mark-index-${mark.id}`, frame: [x + 170, y + 22, 32, 16], text: `0${index + 1}`, textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.2 }, textAlign: "right" }));
    nodes.push(text({ id: `mark-name-${mark.id}`, frame: [x + 24, y + 216, 178, 30], text: mark.name, textStyle: { fontFamily: theme.fonts.display, fontSize: 20, lineHeight: 1.2, color: theme.colors.ink! } }));
    nodes.push(text({ id: `mark-caption-${mark.id}`, frame: [x + 24, y + 250, 178, 44], text: mark.caption, textStyle: { base: theme.textStyles.small, fontSize: 13, color: theme.colors.muted! } }));
  });

  return shotSlide({
    id: "marks",
    index: "10",
    kicker: "09 / MARKS",
    title: "Eight little logos",
    subtitle: "只用圆、方、胶囊与弧线，做一组几何标志。",
    notes: "Eight geometric logo studies: Orbit, Quattro, Bloom, Stack, Wave, Prism, Mosaic and Loop. Each mark uses three to ten native shapes.",
    children: nodes,
  });
}
