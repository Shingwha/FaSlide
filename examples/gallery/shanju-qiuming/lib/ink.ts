import { ellipse, group, line, path, rect, text, type AnimationSpec, type AuthorChild, type ColorValue, type PathCommand } from "@faslide/sdk";
import theme from "../theme";

export const W = 720;
export const H = 1280;

export const K = {
  ink: "#1C2521",
  inkSoft: "#44524B",
  inkMist: "#7C8A82",
  mist: "#CBD3C8",
  moss: "#5E7463",
  mossLight: "#8FA38E",
  water: "#A9BFC4",
  waterDeep: "#6E8E96",
  moon: "#E8D9A8",
  moonGlow: "#F3E9C9",
  vermilion: "#B5432F",
  ochre: "#B58B4C",
  blossom: "#D9A0A0",
  coral: "#C97B63",
  paper: "#EEF4F1",
} as const;

export function inkPath(
  id: string,
  commands: readonly PathCommand[],
  fill: ColorValue,
  opacity = 1,
  options: { animation?: AnimationSpec; stroke?: { color: ColorValue; width: number; opacity?: number } } = {},
): AuthorChild {
  return path({
    id,
    frame: [0, 0, W, H],
    viewBox: { width: W, height: H },
    commands,
    style: {
      fill,
      stroke: options.stroke ? { color: options.stroke.color, width: options.stroke.width, opacity: options.stroke.opacity ?? 1, linecap: "round" } : "none",
    },
    ...(opacity < 1 ? { opacity } : {}),
    ...(options.animation ? { animation: options.animation } : {}),
  });
}

export function inkStroke(
  id: string,
  commands: readonly PathCommand[],
  color: ColorValue,
  width: number,
  opacity = 1,
  animation?: AnimationSpec,
): AuthorChild {
  return path({
    id,
    frame: [0, 0, W, H],
    viewBox: { width: W, height: H },
    commands,
    style: { fill: "none", stroke: { color, width, opacity, linecap: "round" } },
    ...(animation ? { animation } : {}),
  });
}

export function localPath(
  id: string,
  width: number,
  height: number,
  commands: readonly PathCommand[],
  fill: ColorValue,
  opacity = 1,
): AuthorChild {
  return path({
    id,
    frame: [0, 0, width, height],
    viewBox: { width, height },
    commands,
    style: { fill, stroke: "none" },
    ...(opacity < 1 ? { opacity } : {}),
  });
}

export function mistBand(id: string, cx: number, cy: number, rx: number, ry: number, opacity = 0.6, animation?: AnimationSpec): AuthorChild {
  return ellipse({
    id,
    frame: [cx - rx, cy - ry, rx * 2, ry * 2],
    style: { fill: K.mist, stroke: "none" },
    opacity,
    ...(animation ? { animation } : {}),
  });
}

export function moonGroup(id: string, cx: number, cy: number, radius: number, animation?: AnimationSpec): AuthorChild {
  const size = radius * 4;
  return group({
    id,
    frame: [cx - radius * 2, cy - radius * 2, size, size],
    ...(animation ? { animation } : {}),
    children: [
      ellipse({ id: `${id}-glow-a`, frame: [size * 0.02, size * 0.02, size * 0.96, size * 0.96], style: { fill: K.moonGlow, stroke: "none" }, opacity: 0.28 }),
      ellipse({ id: `${id}-glow-b`, frame: [size * 0.16, size * 0.16, size * 0.68, size * 0.68], style: { fill: K.moonGlow, stroke: "none" }, opacity: 0.42 }),
      ellipse({ id: `${id}-disc`, frame: [size * 0.25, size * 0.25, size * 0.5, size * 0.5], style: { fill: K.moon, stroke: "none" } }),
    ],
  });
}

export function leafNode(
  id: string,
  x: number,
  y: number,
  length: number,
  angleDegrees: number,
  width: number,
  color: ColorValue,
  opacity = 1,
  animation?: AnimationSpec,
): AuthorChild {
  const angle = (angleDegrees * Math.PI) / 180;
  const tipX = x + Math.cos(angle) * length;
  const tipY = y + Math.sin(angle) * length;
  const normalX = -Math.sin(angle) * width;
  const normalY = Math.cos(angle) * width;
  const midX = x + Math.cos(angle) * length * 0.45;
  const midY = y + Math.sin(angle) * length * 0.45;
  return inkPath(id, [
    { type: "M", x, y },
    { type: "Q", cx: midX + normalX, cy: midY + normalY, x: tipX, y: tipY },
    { type: "Q", cx: midX - normalX, cy: midY - normalY, x, y },
    { type: "Z" },
  ], color, opacity, animation ? { animation } : {});
}

export function sealNode(id: string, x: number, y: number, size: number, char: string): AuthorChild[] {
  return [
    rect({ id: `${id}-bg`, frame: [x, y, size, size], style: { fill: K.vermilion, stroke: "none" } }),
    text({
      id: `${id}-char`,
      frame: [x, y + size * 0.12, size, size * 0.78],
      text: char,
      style: { base: theme.textStyles.seal, fontSize: size * 0.58 },
      textAlign: "center",
      verticalAnchor: "middle",
    }),
  ];
}

export function rippleGroup(id: string, x: number, y: number, width: number, color: ColorValue, opacity = 0.6): AuthorChild[] {
  const nodes: AuthorChild[] = [];
  for (let index = 0; index < 3; index++) {
    const yy = index * 14;
    const ww = width * (1 - index * 0.18);
    const xx = x + (width - ww) / 2;
    nodes.push(inkStroke(`${id}-${index}`, [
      { type: "M", x: xx, y: y + yy },
      { type: "Q", cx: xx + ww * 0.25, cy: y + yy - 5, x: xx + ww * 0.5, y: y + yy },
      { type: "Q", cx: xx + ww * 0.75, cy: y + yy + 5, x: xx + ww, y: y + yy },
    ], color, 2, opacity * (1 - index * 0.2)));
  }
  return nodes;
}

export function pineTree(id: string, x: number, baseY: number, height: number, color: ColorValue, opacity = 0.92, mirror = 1, animation?: AnimationSpec): AuthorChild {
  const topX = x + mirror * height * 0.06;
  const topY = baseY - height;
  const trunk = inkStroke(`${id}-trunk`, [
    { type: "M", x, y: baseY },
    { type: "Q", cx: x - mirror * height * 0.04, cy: baseY - height * 0.45, x: topX, y: topY },
  ], color, Math.max(5, height * 0.04), opacity);
  const nodes: AuthorChild[] = [trunk];
  const branches = [0.36, 0.52, 0.66, 0.78, 0.9];
  branches.forEach((ratio, index) => {
    const direction = (index % 2 === 0 ? 1 : -1) * mirror;
    const bx = x + mirror * height * 0.02 + mirror * height * 0.04 * ratio;
    const by = baseY - height * ratio;
    const reach = height * (0.2 - index * 0.022) * direction;
    const rise = height * 0.06;
    const tipX = bx + reach;
    const tipY = by - rise;
    nodes.push(inkStroke(`${id}-branch-${index}`, [
      { type: "M", x: bx, y: by },
      { type: "Q", cx: bx + reach * 0.55, cy: by - rise * 0.2, x: tipX, y: tipY },
    ], color, Math.max(3, height * 0.018), opacity));
    for (let needle = 0; needle < 4; needle++) {
      const offset = (needle - 1.5) * height * 0.045;
      const needleWidth = height * 0.105;
      const needleHeight = height * 0.05;
      const needleX = Math.min(W - needleWidth, Math.max(0, tipX + offset - needleWidth / 2));
      const needleY = Math.min(H - needleHeight, Math.max(0, tipY - height * 0.03 + (needle % 2) * height * 0.014));
      nodes.push(ellipse({
        id: `${id}-needles-${index}-${needle}`,
        frame: [needleX, needleY, needleWidth, needleHeight],
        style: { fill: color, stroke: "none" },
        opacity: opacity * 0.82,
      }));
    }
  });
  for (let needle = 0; needle < 3; needle++) {
    const needleWidth = height * 0.095;
    const needleHeight = height * 0.048;
    nodes.push(ellipse({
      id: `${id}-crown-${needle}`,
      frame: [
        Math.min(W - needleWidth, Math.max(0, topX + (needle - 1) * height * 0.035 - needleWidth / 2)),
        Math.max(0, topY - height * 0.012 + (needle % 2) * height * 0.012),
        needleWidth,
        needleHeight,
      ],
      style: { fill: color, stroke: "none" },
      opacity: opacity * 0.84,
    }));
  }
  return group({
    id,
    frame: [0, 0, W, H],
    ...(animation ? { animation } : {}),
    children: nodes,
  });
}

export function bambooStalk(id: string, x: number, baseY: number, height: number, color: ColorValue, opacity = 0.85, lean = 0): AuthorChild[] {
  const nodes: AuthorChild[] = [];
  const segments = 5;
  for (let index = 0; index < segments; index++) {
    const y0 = baseY - (height / segments) * index;
    const y1 = baseY - (height / segments) * (index + 1);
    const x0 = x + lean * index * 0.4;
    const x1 = x + lean * (index + 1) * 0.4;
    nodes.push(line({ id: `${id}-seg-${index}`, from: [x0, y0], to: [x1, y1], style: { stroke: { color, width: 9, opacity } } }));
    nodes.push(line({ id: `${id}-node-${index}`, from: [x1 - 7, y1 + 2], to: [x1 + 7, y1 + 2], style: { stroke: { color: K.paper, width: 2.5, opacity: 0.8 } } }));
  }
  return nodes;
}

export function waterBand(id: string, y: number, height: number, color: ColorValue, opacity = 0.5, animation?: AnimationSpec): AuthorChild {
  return inkPath(id, [
    { type: "M", x: 0, y },
    { type: "C", c1x: 180, c1y: y - 26, c2x: 360, c2y: y + 22, x: 540, y: y - 6 },
    { type: "C", c1x: 620, c1y: y - 16, c2x: 680, c2y: y - 4, x: 720, y: y - 10 },
    { type: "L", x: 720, y: y + height },
    { type: "C", c1x: 560, c1y: y + height + 18, c2x: 300, c2y: y + height - 18, x: 120, y: y + height + 6 },
    { type: "C", c1x: 70, c1y: y + height + 2, c2x: 30, c2y: y + height + 8, x: 0, y: y + height + 4 },
    { type: "Z" },
  ], color, opacity, animation ? { animation } : {});
}
