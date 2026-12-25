import { ellipse, group, line, path, rect, type AuthorChild, type AuthorNode, type ColorValue, type PathCommand } from "@faslide/sdk";
import { seeded } from "./random";

const W = 772;
const H = 430;

const C = {
  cloud: "#FDFBF5",
  white: "#FFFFFF",
  shade: "#C6D3D4",
  slate: "#8CA2AA",
  dark: "#6C858F",
  storm: "#526B76",
  rain: "#5E7F8C",
  sage: "#9CAF96",
  sageDark: "#7F9680",
  ochre: "#C49A52",
  sun: "#E8C87A",
} as const;

function sky(top: `#${string}`, bottom: `#${string}`): AuthorChild {
  return rect({
    id: "sky",
    frame: [0, 0, W, H],
    style: {
      fill: {
        kind: "linearGradient",
        angle: 90,
        stops: [
          { position: 0, color: top },
          { position: 1, color: bottom },
        ],
      },
      stroke: "none",
    },
  });
}

function ell(id: string, cx: number, cy: number, rx: number, ry: number, color: ColorValue, opacity = 1): AuthorChild {
  return ellipse({
    id,
    frame: [cx - rx, cy - ry, rx * 2, ry * 2],
    style: { fill: color, stroke: "none" },
    ...(opacity < 1 ? { opacity } : {}),
  });
}

function curve(id: string, commands: readonly PathCommand[], color: ColorValue, width: number, opacity = 1): AuthorChild {
  return path({
    id,
    frame: [0, 0, W, H],
    viewBox: { width: W, height: H },
    commands,
    style: { fill: "none", stroke: { color, width, opacity, linecap: "round" } },
  });
}

function fillPath(id: string, commands: readonly PathCommand[], color: ColorValue, opacity = 1): AuthorChild {
  return path({
    id,
    frame: [0, 0, W, H],
    viewBox: { width: W, height: H },
    commands,
    style: { fill: color, stroke: "none" },
    ...(opacity < 1 ? { opacity } : {}),
  });
}

function horizon(prefix: string, tone: "light" | "storm" = "light"): AuthorChild[] {
  const far = tone === "storm" ? "#7C9186" : C.sage;
  const near = tone === "storm" ? "#5F766D" : C.sageDark;
  const trees = tone === "storm" ? "#4E645C" : C.sageDark;
  const nodes: AuthorChild[] = [
    fillPath(`${prefix}-hill-far`, [
      { type: "M", x: 0, y: 356 },
      { type: "C", c1x: 120, c1y: 322, c2x: 220, c2y: 348, x: 330, y: 338 },
      { type: "C", c1x: 450, c1y: 326, c2x: 560, c2y: 350, x: 772, y: 334 },
      { type: "L", x: 772, y: 430 },
      { type: "L", x: 0, y: 430 },
      { type: "Z" },
    ], far, 0.55),
    fillPath(`${prefix}-hill-near`, [
      { type: "M", x: 0, y: 394 },
      { type: "C", c1x: 140, c1y: 360, c2x: 260, c2y: 388, x: 400, y: 378 },
      { type: "C", c1x: 540, c1y: 368, c2x: 660, c2y: 394, x: 772, y: 376 },
      { type: "L", x: 772, y: 430 },
      { type: "L", x: 0, y: 430 },
      { type: "Z" },
    ], near, 0.8),
  ];
  for (const [index, x] of [[0, 118], [1, 134], [2, 650], [3, 668], [4, 686]] as const) {
    nodes.push(fillPath(`${prefix}-tree-${index}`, [
      { type: "M", x, y: 366 },
      { type: "L", x: x + 9, y: 342 },
      { type: "L", x: x + 18, y: 366 },
      { type: "Z" },
    ], trees, 0.85));
  }
  return nodes;
}

function cirrusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#C4DCE3", "#F4FAF9")];
  nodes.push(ell("veil-a", 390, 130, 310, 62, C.cloud, 0.22));
  nodes.push(ell("veil-b", 500, 250, 230, 46, C.cloud, 0.16));
  for (let index = 0; index < 8; index++) {
    const y = 96 + index * 27 + (random() - 0.5) * 14;
    const x0 = 46 + random() * 150;
    const length = 210 + random() * 300;
    const lift = 22 + random() * 38;
    const bend = 0.34 + random() * 0.3;
    const width = 4 + random() * 4;
    nodes.push(curve(`cirrus-streak-${index}`, [
      { type: "M", x: x0, y },
      { type: "Q", cx: x0 + length * bend, cy: y - lift, x: x0 + length, y: y - lift * 0.18 },
      { type: "Q", cx: x0 + length * 0.82, cy: y - lift * 1.08, x: x0 + length * 0.6, y: y - lift * 0.92 },
    ], C.cloud, width, 0.88));
    nodes.push(curve(`cirrus-wisp-${index}`, [
      { type: "M", x: x0 + 36, y: y + 10 },
      { type: "Q", cx: x0 + length * 0.42, cy: y - lift * 0.5 + 12, x: x0 + length * 0.72, y: y - lift * 0.42 + 6 },
    ], C.cloud, Math.max(2, width * 0.45), 0.55));
  }
  nodes.push(...horizon("cirrus"));
  return nodes;
}

function cirrocumulusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#C0D9E1", "#F4FAF9")];
  nodes.push(ell("veil", 386, 190, 360, 130, C.cloud, 0.16));
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 8; column++) {
      if (random() < 0.16) continue;
      const x = 96 + column * 82 + (row % 2) * 28 + (random() - 0.5) * 14;
      const y = 108 + row * 44 + Math.sin(column * 0.8 + row) * 10 + (random() - 0.5) * 6;
      if (x > 724) continue;
      const rx = 22 + random() * 6;
      const ry = 8 + random() * 3;
      nodes.push(ell(`cc-${row}-${column}-shade`, x, y + 5, rx, ry, C.shade, 0.6));
      nodes.push(ell(`cc-${row}-${column}-top`, x, y, rx * 0.95, ry, C.cloud, 0.96));
      nodes.push(ell(`cc-${row}-${column}-hi`, x - 4, y - 3, rx * 0.55, ry * 0.5, C.white, 0.8));
    }
  }
  nodes.push(...horizon("cirrocumulus"));
  return nodes;
}

function cirrostratusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#BFD8E0", "#F3F9F8")];
  nodes.push(rect({
    id: "cs-veil",
    frame: [0, 0, W, 320],
    style: {
      fill: {
        kind: "linearGradient",
        angle: 90,
        stops: [
          { position: 0, color: C.cloud, opacity: 0.55 },
          { position: 1, color: C.cloud, opacity: 0.08 },
        ],
      },
      stroke: "none",
    },
  }));
  nodes.push(ell("cs-glow-a", 540, 150, 200, 124, C.cloud, 0.34));
  nodes.push(ell("cs-sun-glow", 540, 150, 74, 74, C.sun, 0.3));
  nodes.push(ell("cs-sun", 540, 150, 34, 34, C.sun, 0.92));
  nodes.push(ellipse({ id: "cs-halo", frame: [540 - 112, 150 - 112, 224, 224], style: { fill: "none", stroke: { color: C.white, width: 4, opacity: 0.88 } } }));
  nodes.push(ellipse({ id: "cs-halo-outer", frame: [540 - 140, 150 - 140, 280, 280], style: { fill: "none", stroke: { color: C.white, width: 1.5, opacity: 0.35 } } }));
  for (let index = 0; index < 5; index++) {
    const x = 40 + random() * 240;
    const y = 70 + index * 42 + random() * 10;
    const length = 180 + random() * 220;
    nodes.push(curve(`cs-wisp-${index}`, [
      { type: "M", x, y },
      { type: "Q", cx: x + length * 0.45, cy: y - 18, x: x + length, y: y - 4 },
    ], C.cloud, 3 + random() * 3, 0.35));
  }
  nodes.push(...horizon("cirrostratus"));
  return nodes;
}

function altocumulusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#BFD9E1", "#F4FAF9")];
  nodes.push(ell("veil", 386, 200, 370, 140, C.cloud, 0.14));
  const rows = [
    { y: 118, xs: [150, 310, 470, 630] },
    { y: 206, xs: [96, 246, 396, 546, 690] },
    { y: 292, xs: [170, 330, 490, 640] },
  ];
  rows.forEach((row, rowIndex) => {
    row.xs.forEach((x, column) => {
      if (random() < 0.1) return;
      const rx = 48 + random() * 8;
      const ry = 19 + random() * 4;
      const y = row.y + Math.sin(column * 1.2 + rowIndex) * 7;
      nodes.push(ell(`ac-${rowIndex}-${column}-shade`, x + 6, y + 10, rx + 4, ry, C.shade, 0.8));
      nodes.push(ell(`ac-${rowIndex}-${column}-top`, x, y, rx, ry, C.cloud, 0.97));
      nodes.push(ell(`ac-${rowIndex}-${column}-hi`, x - 8, y - 7, rx * 0.62, ry * 0.55, C.white, 0.85));
      nodes.push(ell(`ac-${rowIndex}-${column}-bump`, x + rx * 0.55, y + 3, rx * 0.45, ry * 0.75, C.cloud, 0.9));
    });
  });
  nodes.push(...horizon("altocumulus"));
  return nodes;
}

function altostratusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#B4C8D0", "#EEF4F5")];
  nodes.push(ell("as-sun-glow", 556, 148, 96, 96, C.sun, 0.22));
  nodes.push(ell("as-sun", 556, 148, 34, 34, C.sun, 0.62));
  nodes.push(ell("as-layer-1", 280, 90, 260, 86, C.slate, 0.55));
  nodes.push(ell("as-layer-2", 520, 94, 250, 86, C.slate, 0.5));
  nodes.push(ell("as-layer-3", 386, 160, 370, 100, C.dark, 0.32));
  nodes.push(ell("as-veil", 536, 150, 170, 72, C.slate, 0.36));
  nodes.push(ell("as-layer-4", 200, 236, 190, 80, C.shade, 0.55));
  nodes.push(ell("as-layer-5", 600, 250, 170, 76, C.shade, 0.5));
  for (let index = 0; index < 7; index++) {
    const y = 86 + index * 30 + random() * 8;
    const x = 40 + random() * 120;
    nodes.push(ell(`as-striation-${index}`, x + 250, y, 230 + random() * 50, 5, C.shade, 0.35));
  }
  nodes.push(...horizon("altostratus"));
  return nodes;
}

function nimbostratusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#8299A2", "#D3DEE0")];
  nodes.push(ell("ns-mass-1", 190, 116, 190, 86, C.dark, 0.95));
  nodes.push(ell("ns-mass-2", 430, 104, 220, 86, C.slate, 0.92));
  nodes.push(ell("ns-mass-3", 630, 132, 142, 80, C.dark, 0.95));
  nodes.push(ell("ns-mass-4", 300, 190, 240, 80, C.storm, 0.86));
  nodes.push(ell("ns-mass-5", 560, 206, 200, 74, C.dark, 0.9));
  nodes.push(ell("ns-mass-6", 140, 214, 130, 58, C.slate, 0.85));
  nodes.push(...horizon("nimbostratus", "storm"));
  for (let index = 0; index < 40; index++) {
    const x = 54 + random() * 664;
    const y = 246 + random() * 36;
    const length = 80 + random() * 56;
    nodes.push(line({
      id: `ns-rain-${index}`,
      from: [x, y],
      to: [x - 16, y + length],
      style: { stroke: { color: C.rain, width: 1.6, opacity: 0.55 } },
    }));
  }
  nodes.push(ell("ns-mist", 386, 372, 380, 46, C.shade, 0.32));
  return nodes;
}

function stratocumulusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#BDD8E0", "#F4FAF9")];
  nodes.push(ell("veil", 386, 210, 380, 150, C.cloud, 0.14));
  const rows = [
    { y: 124, xs: [130, 320, 510, 676] },
    { y: 222, xs: [96, 280, 464, 648] },
    { y: 312, xs: [176, 380, 584] },
  ];
  rows.forEach((row, rowIndex) => {
    row.xs.forEach((x, column) => {
      const rx = 66 + random() * 16;
      const ry = 25 + random() * 6;
      const y = row.y + Math.sin(column * 1.1 + rowIndex) * 8;
      nodes.push(ell(`sc-${rowIndex}-${column}-shade`, x + 10, y + 14, rx + 4, ry + 2, C.slate, 0.75));
      nodes.push(ell(`sc-${rowIndex}-${column}-mid`, x, y + 4, rx, ry, C.shade, 0.95));
      nodes.push(ell(`sc-${rowIndex}-${column}-top`, x - 4, y - 6, rx * 0.86, ry * 0.82, C.cloud, 0.97));
      nodes.push(ell(`sc-${rowIndex}-${column}-hi`, x - 14, y - 14, rx * 0.56, ry * 0.42, C.white, 0.8));
      nodes.push(ell(`sc-${rowIndex}-${column}-bump`, x + rx * 0.5, y - 2, rx * 0.4, ry * 0.6, C.cloud, 0.85));
    });
  });
  nodes.push(...horizon("stratocumulus"));
  return nodes;
}

function stratusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#C6D0CE", "#EFF5F4")];
  nodes.push(...horizon("stratus"));
  nodes.push(ell("st-band-1", 386, 252, 380, 34, C.cloud, 0.8));
  nodes.push(ell("st-band-2", 300, 288, 290, 40, "#E3ECEC", 0.9));
  nodes.push(ell("st-band-3", 520, 312, 248, 40, C.shade, 0.75));
  nodes.push(ell("st-band-4", 360, 348, 352, 46, C.cloud, 0.78));
  nodes.push(ell("st-band-5", 480, 386, 280, 34, C.shade, 0.55));
  for (let index = 0; index < 3; index++) {
    const x = 130 + index * 250 + random() * 30;
    const y = 330 + index * 6;
    nodes.push(fillPath(`st-tree-${index}`, [
      { type: "M", x, y: y + 22 },
      { type: "L", x: x + 10, y },
      { type: "L", x: x + 20, y: y + 22 },
      { type: "Z" },
    ], C.sageDark, 0.8));
  }
  return nodes;
}

function cumulusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#B9DBE6", "#F5FAF9")];
  nodes.push(ell("cu-sun-glow", 642, 108, 66, 66, C.sun, 0.22));
  nodes.push(ell("cu-sun", 642, 108, 30, 30, C.sun, 0.95));
  const puffs = [
    { x: 300, y: 300, rx: 84, ry: 30 },
    { x: 410, y: 300, rx: 104, ry: 34 },
    { x: 520, y: 300, rx: 76, ry: 30 },
    { x: 340, y: 252, rx: 64, ry: 46 },
    { x: 440, y: 242, rx: 72, ry: 52 },
    { x: 396, y: 196, rx: 54, ry: 40 },
    { x: 452, y: 184, rx: 42, ry: 34 },
    { x: 500, y: 232, rx: 48, ry: 36 },
  ];
  puffs.forEach((puff, index) => {
    nodes.push(ell(`cu-puff-shade-${index}`, puff.x + 8, puff.y + 10, puff.rx, puff.ry, C.shade, 0.92));
  });
  puffs.forEach((puff, index) => {
    nodes.push(ell(`cu-puff-${index}`, puff.x, puff.y, puff.rx - 3, puff.ry - 2, C.cloud, 0.98));
  });
  nodes.push(ell("cu-base", 414, 304, 176, 24, C.cloud, 0.98));
  nodes.push(ell("cu-base-shade", 424, 322, 166, 10, C.shade, 0.7));
  // small companion cloud
  nodes.push(ell("cu-friend-shade", 156, 288, 52, 16, C.shade, 0.75));
  nodes.push(ell("cu-friend-a", 146, 280, 34, 20, C.cloud, 0.95));
  nodes.push(ell("cu-friend-b", 172, 282, 28, 16, C.cloud, 0.95));
  // birds
  for (let index = 0; index < 3; index++) {
    const x = 120 + index * 46 + random() * 10;
    const y = 150 + index * 18;
    nodes.push(curve(`cu-bird-${index}`, [
      { type: "M", x, y },
      { type: "Q", cx: x + 7, cy: y - 7, x: x + 14, y },
      { type: "Q", cx: x + 21, cy: y - 7, x: x + 28, y },
    ], C.dark, 2, 0.6));
  }
  nodes.push(...horizon("cumulus"));
  return nodes;
}

function cumulonimbusArt(seed: number): AuthorChild[] {
  const random = seeded(seed);
  const nodes: AuthorChild[] = [sky("#6F8794", "#E2ECEE")];
  nodes.push(ell("cb-anvil-shade", 390, 124, 256, 30, C.dark, 0.8));
  nodes.push(ell("cb-anvil", 386, 108, 248, 30, C.slate, 0.95));
  nodes.push(ell("cb-anvil-hi", 356, 96, 186, 18, C.shade, 0.8));
  const body = [
    { x: 384, y: 300, rx: 128, ry: 70, color: C.dark },
    { x: 352, y: 252, rx: 108, ry: 70, color: C.dark },
    { x: 412, y: 212, rx: 102, ry: 70, color: C.slate },
    { x: 372, y: 166, rx: 92, ry: 62, color: C.slate },
    { x: 398, y: 130, rx: 82, ry: 50, color: C.shade },
  ];
  body.forEach((puff, index) => {
    nodes.push(ell(`cb-body-${index}`, puff.x + 10, puff.y + 8, puff.rx, puff.ry, C.storm, 0.55));
    nodes.push(ell(`cb-body-light-${index}`, puff.x, puff.y, puff.rx - 4, puff.ry - 3, puff.color, 0.96));
  });
  nodes.push(ell("cb-bulge-left", 262, 286, 78, 48, C.dark, 0.92));
  nodes.push(ell("cb-bulge-right", 494, 268, 72, 44, C.slate, 0.92));
  nodes.push(...horizon("cumulonimbus", "storm"));
  // rain curtain and streaks
  nodes.push(rect({
    id: "cb-curtain",
    frame: [250, 306, 300, 124],
    style: {
      fill: {
        kind: "linearGradient",
        angle: 90,
        stops: [
          { position: 0, color: C.rain, opacity: 0.5 },
          { position: 1, color: C.rain, opacity: 0.12 },
        ],
      },
      stroke: "none",
    },
  }));
  for (let index = 0; index < 28; index++) {
    const x = 220 + random() * 360;
    const y = 300 + random() * 16;
    const length = 66 + random() * 42;
    nodes.push(line({
      id: `cb-rain-${index}`,
      from: [x, y],
      to: [x - 12, y + length],
      style: { stroke: { color: C.rain, width: 1.8, opacity: 0.62 } },
    }));
  }
  nodes.push(fillPath("cb-lightning", [
    { type: "M", x: 548, y: 300 },
    { type: "L", x: 530, y: 342 },
    { type: "L", x: 552, y: 344 },
    { type: "L", x: 526, y: 400 },
    { type: "L", x: 562, y: 352 },
    { type: "L", x: 540, y: 350 },
    { type: "L", x: 562, y: 300 },
    { type: "Z" },
  ], C.ochre, 0.95));
  return nodes;
}

const ART: Record<string, (seed: number) => AuthorChild[]> = {
  cirrus: cirrusArt,
  cirrocumulus: cirrocumulusArt,
  cirrostratus: cirrostratusArt,
  altocumulus: altocumulusArt,
  altostratus: altostratusArt,
  nimbostratus: nimbostratusArt,
  stratocumulus: stratocumulusArt,
  stratus: stratusArt,
  cumulus: cumulusArt,
  cumulonimbus: cumulonimbusArt,
};

export interface CloudArtOptions {
  id: string;
  genus: string;
  seed: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function cloudArt({ id, genus, seed, x, y, width, height }: CloudArtOptions): AuthorNode {
  const build = ART[genus];
  if (!build) throw new Error(`Unknown cloud genus: ${genus}`);
  return group({
    id,
    frame: [x, y, width, height],
    children: build(seed),
  });
}
