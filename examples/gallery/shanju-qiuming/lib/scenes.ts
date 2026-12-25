import { ellipse, group, line, rect, type AnimationSpec, type AuthorChild, type ColorValue, type PathCommand } from "@faslide/sdk";
import { bambooStalk, H, inkPath, inkStroke, K, leafNode, localPath, mistBand, moonGroup, pineTree, rippleGroup, W, waterBand } from "./ink";

type Pt = readonly [number, number];

function ridge(
  id: string,
  points: readonly Pt[],
  baseY: number,
  color: ColorValue,
  opacity = 1,
  animation?: AnimationSpec,
): AuthorChild {
  const commands: PathCommand[] = [{ type: "M", x: points[0]![0], y: points[0]![1] }];
  for (let index = 1; index < points.length - 1; index++) {
    const [cx, cy] = points[index]!;
    const [nx, ny] = points[index + 1]!;
    commands.push({ type: "Q", cx, cy, x: (cx + nx) / 2, y: (cy + ny) / 2 });
  }
  const last = points[points.length - 1]!;
  commands.push({ type: "Q", cx: last[0], cy: last[1], x: last[0], y: last[1] });
  commands.push({ type: "L", x: W, y: baseY }, { type: "L", x: 0, y: baseY }, { type: "Z" });
  return inkPath(id, commands, color, opacity, animation ? { animation } : {});
}

function birds(id: string, positions: readonly Pt[], color: ColorValue, opacity = 0.6): AuthorChild[] {
  return positions.map(([x, y], index) => inkStroke(`${id}-${index}`, [
    { type: "M", x, y },
    { type: "Q", cx: x + 8, cy: y - 7, x: x + 16, y },
    { type: "Q", cx: x + 24, cy: y - 7, x: x + 32, y },
  ], color, 2, opacity));
}

function stones(id: string, cx: number, cy: number, rx: number, ry: number, color: ColorValue = K.ink): AuthorChild[] {
  return [
    ellipse({ id: `${id}-base`, frame: [cx - rx, cy - ry, rx * 2, ry * 2], style: { fill: color, stroke: "none" }, opacity: 0.78 }),
    ellipse({ id: `${id}-hi`, frame: [cx - rx * 0.55, cy - ry * 0.72, rx * 1.1, ry * 0.62], style: { fill: K.inkMist, stroke: "none" }, opacity: 0.45 }),
  ];
}

function hut(id: string, x: number, y: number, scale: number): AuthorChild {
  const s = scale;
  return group({
    id,
    frame: [x, y, 120 * s, 92 * s],
    children: [
      rect({ id: `${id}-wall`, frame: [16 * s, 42 * s, 88 * s, 44 * s], style: { fill: "#E3ECE8", stroke: { color: K.ink, width: 2 * s } } }),
      localPath(`${id}-roof`, 120 * s, 92 * s, [
        { type: "M", x: 0, y: 44 * s },
        { type: "Q", cx: 60 * s, cy: 0, x: 120 * s, y: 44 * s },
        { type: "L", x: 108 * s, y: 54 * s },
        { type: "Q", cx: 60 * s, cy: 18 * s, x: 12 * s, y: 54 * s },
        { type: "Z" },
      ], K.ink, 0.88),
      rect({ id: `${id}-door`, frame: [26 * s, 58 * s, 16 * s, 28 * s], style: { fill: K.inkSoft, stroke: "none" } }),
      rect({ id: `${id}-window`, frame: [56 * s, 56 * s, 22 * s, 18 * s], style: { fill: K.ochre, stroke: "none" }, opacity: 0.85 }),
    ],
  });
}

function tree(id: string, x: number, baseY: number, height: number, colors: readonly ColorValue[]): AuthorChild[] {
  const nodes: AuthorChild[] = [
    inkStroke(`${id}-trunk`, [{ type: "M", x, y: baseY }, { type: "Q", cx: x + 10, cy: baseY - height * 0.5, x: x + 4, y: baseY - height }], K.inkSoft, 6, 0.8),
  ];
  const topY = baseY - height;
  const blobs: readonly [number, number, number, number][] = [
    [0, 10, 46, 34],
    [-34, 34, 38, 28],
    [36, 36, 40, 28],
    [-12, 56, 36, 26],
    [22, 68, 32, 24],
  ];
  blobs.forEach(([dx, dy, rx, ry], index) => {
    nodes.push(ellipse({
      id: `${id}-blob-${index}`,
      frame: [x + dx - rx, topY + dy - ry, rx * 2, ry * 2],
      style: { fill: colors[index % colors.length]!, stroke: "none" },
      opacity: 0.72,
    }));
  });
  return nodes;
}

function figureGroup(
  id: string,
  x: number,
  y: number,
  scale: number,
  color: ColorValue,
  basket: boolean,
  animation?: AnimationSpec,
): AuthorChild {
  const s = scale;
  const children: AuthorChild[] = [];
  if (basket) {
    children.push(ellipse({ id: `${id}-basket`, frame: [2 * s, 42 * s, 24 * s, 28 * s], style: { fill: K.ochre, stroke: "none" }, opacity: 0.85 }));
    children.push(inkStroke(`${id}-basket-handle`, [
      { type: "M", x: 4 * s, y: 44 * s },
      { type: "Q", cx: 14 * s, cy: 26 * s, x: 24 * s, y: 44 * s },
    ], K.ink, 2 * s, 0.8));
  }
  children.push(localPath(`${id}-robe`, 70 * s, 114 * s, [
    { type: "M", x: 24 * s, y: 24 * s },
    { type: "L", x: 44 * s, y: 24 * s },
    { type: "L", x: 50 * s, y: 94 * s },
    { type: "L", x: 14 * s, y: 94 * s },
    { type: "Z" },
  ], color, 0.88));
  children.push(ellipse({ id: `${id}-head`, frame: [28 * s, 6 * s, 14 * s, 14 * s], style: { fill: color, stroke: "none" } }));
  children.push(ellipse({ id: `${id}-bun`, frame: [31 * s, 0, 8 * s, 8 * s], style: { fill: color, stroke: "none" } }));
  children.push(line({ id: `${id}-arm`, from: [44 * s, 34 * s], to: [54 * s, 60 * s], style: { stroke: { color, width: 4 * s, opacity: 0.88 } } }));
  children.push(line({ id: `${id}-leg-a`, from: [27 * s, 94 * s], to: [24 * s, 112 * s], style: { stroke: { color, width: 5 * s, opacity: 0.88 } } }));
  children.push(line({ id: `${id}-leg-b`, from: [40 * s, 94 * s], to: [45 * s, 112 * s], style: { stroke: { color, width: 5 * s, opacity: 0.88 } } }));
  return group({
    id,
    frame: [x, y, 70 * s, 114 * s],
    ...(animation ? { animation } : {}),
    children,
  });
}

function lotusFlower(id: string, cx: number, cy: number, size: number): AuthorChild[] {
  const angles = [-170, -145, -120, -90, -60, -35, -10, -130, -50];
  const nodes: AuthorChild[] = angles.map((angle, index) => leafNode(
    `${id}-petal-${index}`,
    cx,
    cy,
    size,
    angle,
    size * 0.26,
    index % 2 === 0 ? K.blossom : K.coral,
    0.85,
  ));
  nodes.push(ellipse({ id: `${id}-core`, frame: [cx - 9, cy - 12, 18, 12], style: { fill: K.ochre, stroke: "none" }, opacity: 0.9 }));
  return nodes;
}

function smallBlossom(id: string, cx: number, cy: number, size: number): AuthorChild[] {
  const nodes: AuthorChild[] = [];
  for (let index = 0; index < 5; index++) {
    const angle = (index / 5) * Math.PI * 2;
    const px = cx + Math.cos(angle) * size * 0.42;
    const py = cy + Math.sin(angle) * size * 0.42;
    nodes.push(ellipse({
      id: `${id}-petal-${index}`,
      frame: [px - size * 0.36, py - size * 0.3, size * 0.72, size * 0.6],
      style: { fill: index % 2 === 0 ? K.blossom : K.coral, stroke: "none" },
      opacity: 0.82,
    }));
  }
  nodes.push(ellipse({ id: `${id}-core`, frame: [cx - size * 0.16, cy - size * 0.16, size * 0.32, size * 0.32], style: { fill: K.ochre, stroke: "none" }, opacity: 0.9 }));
  return nodes;
}

export function coverScene(): AuthorChild[] {
  return [
    ridge("cover-far", [[0, 600], [110, 520], [230, 560], [350, 470], [470, 545], [600, 490], [720, 540]], 1000, K.mossLight, 0.42),
    ridge("cover-mid", [[0, 690], [160, 600], [300, 660], [450, 570], [590, 640], [720, 590]], 1080, K.moss, 0.55),
    mistBand("cover-mist-a", 300, 660, 280, 34, 0.55, { effect: "fadeIn", start: "withPrevious", duration: 1400 }),
    mistBand("cover-mist-b", 520, 720, 240, 30, 0.45, { effect: "fadeIn", start: "withPrevious", duration: 1400 }),
    moonGroup("cover-moon", 560, 500, 58, { effect: "fadeIn", start: "withPrevious", duration: 1400 }),
    ...birds("cover-birds", [[120, 430], [160, 456], [90, 470]], K.inkMist, 0.6),
    waterBand("cover-water", 1010, 110, K.water, 0.5),
    ...rippleGroup("cover-ripples", 250, 1050, 220, K.waterDeep, 0.45),
    pineTree("cover-pine-left", 96, 1080, 360, K.ink, 0.9, 1, { effect: "fadeIn", start: "withPrevious", duration: 1200 }),
    pineTree("cover-pine-right", 646, 1100, 300, K.ink, 0.82, -1),
    hut("cover-hut", 372, 952, 0.9),
    ridge("cover-near", [[0, 1120], [180, 1070], [360, 1110], [540, 1050], [720, 1090]], 1280, K.ink, 0.9),
    ...rippleGroup("cover-ripples-2", 470, 1140, 160, K.paper, 0.35),
  ];
}

export function afterRainScene(): AuthorChild[] {
  const rain: AuthorChild[] = [];
  for (let index = 0; index < 22; index++) {
    const x = 60 + ((index * 37) % 620);
    const y = 110 + ((index * 53) % 420);
    rain.push(line({ id: `rain-line-${index}`, from: [x, y], to: [x - 8, y + 34], style: { stroke: { color: K.inkMist, width: 1.4, opacity: 0.45 } } }));
  }
  return [
    ridge("rain-far", [[0, 560], [120, 470], [250, 520], [380, 440], [500, 510], [620, 470], [720, 520]], 800, K.mossLight, 0.4, { effect: "fadeIn", start: "withPrevious", duration: 1000 }),
    ridge("rain-mid", [[0, 660], [150, 580], [300, 640], [450, 560], [600, 630], [720, 590]], 860, K.moss, 0.55),
    group({ id: "rain-lines", frame: [0, 0, W, H], animation: { effect: "fadeOut", start: "onClick", duration: 900 }, children: rain }),
    mistBand("rain-mist-a", 240, 640, 260, 30, 0.6),
    mistBand("rain-mist-b", 520, 700, 250, 32, 0.5),
    hut("rain-hut", 486, 640, 0.6),
    ridge("rain-near", [[0, 800], [160, 750], [320, 790], [480, 740], [620, 780], [720, 760]], 900, K.ink, 0.8),
    waterBand("rain-water", 790, 90, K.water, 0.5),
    ...rippleGroup("rain-ripples", 280, 826, 160, K.waterDeep, 0.5),
    ...rippleGroup("rain-ripples-2", 470, 842, 110, K.paper, 0.55),
    ...stones("rain-stone-a", 140, 830, 54, 22),
    ...stones("rain-stone-b", 520, 850, 46, 18),
    pineTree("rain-pine", 90, 860, 250, K.ink, 0.85, 1),
  ];
}

export function autumnDuskScene(): AuthorChild[] {
  const leaves = [
    { x: 210, y: 520, len: 26, angle: 40, color: K.ochre, delay: 0 },
    { x: 320, y: 470, len: 22, angle: 140, color: K.coral, delay: 260 },
    { x: 430, y: 560, len: 24, angle: 70, color: K.ochre, delay: 520 },
    { x: 520, y: 500, len: 20, angle: 20, color: K.coral, delay: 780 },
  ];
  return [
    rect({
      id: "dusk-wash",
      frame: [0, 80, 720, 760],
      style: {
        fill: {
          kind: "linearGradient",
          angle: 90,
          stops: [
            { position: 0, color: "#D5E4DE" },
            { position: 1, color: "#E2ECE4" },
          ],
        },
        stroke: "none",
      },
    }),
    ellipse({ id: "dusk-sun-glow", frame: [440, 500, 160, 160], style: { fill: K.moonGlow, stroke: "none" }, opacity: 0.5 }),
    ellipse({ id: "dusk-sun", frame: [486, 546, 68, 68], style: { fill: K.ochre, stroke: "none" }, opacity: 0.55 }),
    ridge("dusk-far", [[0, 600], [130, 520], [260, 570], [400, 500], [540, 560], [660, 520], [720, 540]], 860, K.mossLight, 0.4),
    ridge("dusk-mid", [[0, 700], [150, 620], [310, 680], [470, 600], [610, 670], [720, 630]], 900, K.moss, 0.5),
    mistBand("dusk-mist", 360, 700, 320, 30, 0.55),
    ...tree("dusk-tree-a", 140, 820, 170, [K.ochre, K.coral, K.ochre]),
    ...tree("dusk-tree-b", 590, 810, 150, [K.coral, K.ochre, K.mossLight]),
    hut("dusk-hut", 330, 730, 0.95),
    ridge("dusk-near", [[0, 830], [180, 790], [360, 820], [540, 780], [720, 810]], 900, K.ink, 0.78),
    ...leaves.flatMap((leaf, index) => [leafNode(`dusk-leaf-${index}`, leaf.x, leaf.y, leaf.len, leaf.angle, 6, leaf.color, 0.85, {
      effect: "motionPath",
      start: index === 0 ? "onClick" : "withPrevious",
      path: { segments: [{ type: "C", c1x: -26, c1y: 70, c2x: -10, c2y: 170, x: -44, y: 260 }] },
      duration: 2400,
      delay: leaf.delay,
    })]),
  ];
}

export function moonPinesScene(): AuthorChild[] {
  return [
    ridge("moon-far", [[0, 600], [140, 520], [280, 570], [420, 500], [560, 560], [680, 520], [720, 540]], 880, K.inkMist, 0.32),
    ridge("moon-mid", [[0, 720], [160, 650], [320, 700], [480, 630], [620, 690], [720, 660]], 900, K.moss, 0.45),
    moonGroup("moon-disc", 470, 270, 64, { effect: "fadeIn", start: "withPrevious", duration: 1400 }),
    inkPath("moon-beam-a", [
      { type: "M", x: 470, y: 320 },
      { type: "L", x: 250, y: 840 },
      { type: "L", x: 360, y: 850 },
      { type: "L", x: 520, y: 330 },
      { type: "Z" },
    ], K.moonGlow, 0.28, { animation: { effect: "fadeIn", start: "withPrevious", delay: 400, duration: 1200 } }),
    inkPath("moon-beam-b", [
      { type: "M", x: 500, y: 320 },
      { type: "L", x: 440, y: 850 },
      { type: "L", x: 520, y: 850 },
      { type: "L", x: 540, y: 330 },
      { type: "Z" },
    ], K.moonGlow, 0.22, { animation: { effect: "fadeIn", start: "withPrevious", delay: 600, duration: 1200 } }),
    mistBand("moon-mist", 300, 760, 300, 32, 0.5),
    ridge("moon-near", [[0, 830], [170, 780], [340, 820], [520, 760], [660, 800], [720, 790]], 900, K.ink, 0.86),
    pineTree("moon-pine-left", 100, 870, 620, K.ink, 0.92, 1, { effect: "fadeIn", start: "onClick", duration: 900 }),
    pineTree("moon-pine-right", 648, 880, 520, K.ink, 0.85, -1),
    inkStroke("moon-branch", [{ type: "M", x: 720, y: 210 }, { type: "Q", cx: 610, cy: 250, x: 500, y: 246 }], K.ink, 6, 0.9),
    ...([[502, 250, 24], [540, 238, 26], [578, 228, 22], [612, 218, 18]] as const).flatMap(([cx, cy, rx], index) => [
      ellipse({ id: `moon-needle-a-${index}`, frame: [cx - rx, cy - 8, rx * 2, 14], style: { fill: K.ink, stroke: "none" }, opacity: 0.86 }),
      ellipse({ id: `moon-needle-b-${index}`, frame: [cx - rx * 0.7, cy - 16, rx * 1.4, 11], style: { fill: K.ink, stroke: "none" }, opacity: 0.78 }),
    ]),
    ...rippleGroup("moon-ripples", 250, 846, 160, K.paper, 0.35),
  ];
}

export function springStonesScene(): AuthorChild[] {
  return [
    ridge("spring-far", [[0, 560], [140, 490], [300, 540], [460, 470], [600, 530], [720, 500]], 820, K.mossLight, 0.35),
    mistBand("spring-mist", 340, 600, 300, 30, 0.5),
    inkPath("spring-water", [
      { type: "M", x: 100, y: 520 },
      { type: "C", c1x: 220, c1y: 560, c2x: 220, c2y: 680, x: 360, y: 720 },
      { type: "C", c1x: 460, c1y: 750, c2x: 420, c2y: 820, x: 560, y: 860 },
      { type: "C", c1x: 610, c1y: 876, c2x: 670, c2y: 880, x: 720, y: 884 },
      { type: "L", x: 720, y: 900 },
      { type: "L", x: 0, y: 900 },
      { type: "L", x: 0, y: 860 },
      { type: "C", c1x: 120, c1y: 840, c2x: 180, c2y: 790, x: 220, y: 720 },
      { type: "C", c1x: 260, c1y: 640, c2x: 200, c2y: 580, x: 60, y: 560 },
      { type: "Z" },
    ], K.water, 0.55),
    ...stones("spring-rock-a", 350, 600, 92, 44),
    ...stones("spring-rock-b", 520, 700, 110, 52),
    ...stones("spring-rock-c", 250, 760, 100, 48),
    ...stones("spring-rock-d", 560, 830, 86, 40),
    ...stones("spring-rock-e", 130, 700, 74, 36),
    inkStroke("spring-flow-a", [
      { type: "M", x: 210, y: 640 },
      { type: "Q", cx: 300, cy: 690, x: 400, y: 670 },
      { type: "Q", cx: 500, cy: 650, x: 600, y: 720 },
    ], K.paper, 3, 0.8, { effect: "fadeIn", start: "onClick", duration: 800 }),
    inkStroke("spring-flow-b", [
      { type: "M", x: 140, y: 790 },
      { type: "Q", cx: 280, cy: 840, x: 430, y: 800 },
      { type: "Q", cx: 560, cy: 770, x: 690, y: 830 },
    ], K.paper, 2.5, 0.75, { effect: "fadeIn", start: "withPrevious", delay: 300, duration: 800 }),
    inkStroke("spring-flow-c", [{ type: "M", x: 300, y: 850 }, { type: "Q", cx: 420, cy: 880, x: 540, y: 860 }], K.waterDeep, 2, 0.6),
    ...rippleGroup("spring-ripples", 300, 850, 140, K.waterDeep, 0.45),
    inkStroke("spring-branch", [{ type: "M", x: 0, y: 180 }, { type: "Q", cx: 80, cy: 230, x: 170, y: 236 }], K.ink, 5, 0.85),
    ...([[80, 226, 26], [120, 246, 24], [150, 232, 22]] as const).flatMap(([cx, cy, rx], index) => [
      ellipse({ id: `spring-needle-${index}`, frame: [cx - rx, cy - 10, rx * 2, 18], style: { fill: K.ink, stroke: "none" }, opacity: 0.82 }),
    ]),
  ];
}

export function bambooWashersScene(): AuthorChild[] {
  const specs = [
    { x: 70, h: 600, lean: 10, color: K.moss, o: 0.55 },
    { x: 150, h: 660, lean: -8, color: K.inkSoft, o: 0.7 },
    { x: 230, h: 560, lean: 12, color: K.mossLight, o: 0.6 },
    { x: 520, h: 640, lean: -10, color: K.moss, o: 0.6 },
    { x: 600, h: 580, lean: 8, color: K.inkSoft, o: 0.7 },
    { x: 670, h: 680, lean: -6, color: K.mossLight, o: 0.55 },
  ];
  const nodes: AuthorChild[] = [
    ridge("bamboo-far", [[0, 640], [160, 580], [320, 620], [480, 570], [640, 610], [720, 590]], 880, K.mossLight, 0.3),
  ];
  specs.forEach((spec, index) => {
    nodes.push(...bambooStalk(`bamboo-${index}`, spec.x, 860, spec.h, spec.color, spec.o, spec.lean));
    const topX = spec.x + spec.lean * 2;
    const topY = 860 - spec.h;
    [[-30, 10], [20, 40], [50, -10], [-10, 70]].forEach(([angle, dy], leafIndex) => {
      nodes.push(leafNode(`bamboo-leaf-${index}-${leafIndex}`, topX, topY + dy!, 52, angle!, 9, spec.color, spec.o * 0.9));
    });
  });
  nodes.push(leafNode("bamboo-fall-a", 300, 320, 24, 60, 7, K.moss, 0.75, {
    effect: "motionPath",
    start: "onClick",
    path: { segments: [{ type: "C", c1x: 40, c1y: 80, c2x: 20, c2y: 190, x: 70, y: 280 }] },
    duration: 2200,
  }));
  nodes.push(leafNode("bamboo-fall-b", 420, 360, 22, 120, 7, K.mossLight, 0.8, {
    effect: "motionPath",
    start: "withPrevious",
    path: { segments: [{ type: "C", c1x: -30, c1y: 90, c2x: -10, c2y: 200, x: -60, y: 290 }] },
    duration: 2200,
    delay: 300,
  }));
  nodes.push(ridge("bamboo-ground", [[0, 800], [180, 760], [360, 790], [540, 750], [720, 780]], 900, K.moss, 0.5));
  nodes.push(inkStroke("bamboo-path", [{ type: "M", x: 80, y: 870 }, { type: "Q", cx: 320, cy: 800, x: 560, y: 850 }], K.paper, 16, 0.7));
  nodes.push(figureGroup("washer-1", 300, 730, 0.95, K.ink, true));
  nodes.push(figureGroup("washer-2", 390, 740, 1.0, K.inkSoft, true));
  nodes.push(figureGroup("washer-3", 480, 750, 0.92, K.ink, false));
  nodes.push(...rippleGroup("bamboo-stream", 100, 850, 160, K.waterDeep, 0.4));
  return nodes;
}

export function lotusBoatScene(): AuthorChild[] {
  const leaves = [
    { x: 150, y: 700, rx: 86, ry: 38 },
    { x: 290, y: 760, rx: 76, ry: 34 },
    { x: 560, y: 700, rx: 88, ry: 38 },
    { x: 640, y: 800, rx: 70, ry: 32 },
    { x: 420, y: 840, rx: 92, ry: 38 },
    { x: 240, y: 840, rx: 62, ry: 28 },
  ];
  const nodes: AuthorChild[] = [
    ridge("lotus-far", [[0, 560], [180, 500], [360, 540], [540, 490], [720, 530]], 900, K.mossLight, 0.32),
    mistBand("lotus-mist", 360, 574, 320, 24, 0.5),
    waterBand("lotus-water", 620, 280, K.water, 0.42),
  ];
  for (let index = 0; index < 5; index++) {
    nodes.push(line({
      id: `lotus-reed-${index}`,
      from: [648 + index * 12, 616],
      to: [636 + index * 12, 548 - (index % 2) * 14],
      style: { stroke: { color: K.mossLight, width: 2, opacity: 0.65 } },
    }));
  }
  leaves.forEach((leaf, index) => {
    nodes.push(line({ id: `lotus-stem-${index}`, from: [leaf.x, leaf.y], to: [leaf.x - 8, leaf.y + 80], style: { stroke: { color: K.moss, width: 3, opacity: 0.5 } } }));
    nodes.push(ellipse({ id: `lotus-leaf-${index}`, frame: [leaf.x - leaf.rx, leaf.y - leaf.ry, leaf.rx * 2, leaf.ry * 2], style: { fill: index % 2 === 0 ? K.moss : K.mossLight, stroke: "none" }, opacity: 0.78 }));
    nodes.push(ellipse({ id: `lotus-leaf-hi-${index}`, frame: [leaf.x - leaf.rx * 0.6, leaf.y - leaf.ry * 0.7, leaf.rx * 1.1, leaf.ry * 0.8], style: { fill: K.paper, stroke: "none" }, opacity: 0.22 }));
  });
  nodes.push(...lotusFlower("lotus-flower-a", 200, 660, 44));
  nodes.push(...lotusFlower("lotus-flower-b", 590, 750, 36));
  nodes.push(group({
    id: "lotus-boat",
    frame: [430, 700, 220, 120],
    animation: { effect: "motionPath", start: "onClick", path: { segments: [{ type: "L", x: -180, y: 6 }] }, duration: 2600 },
    children: [
      localPath("lotus-hull", 220, 120, [
        { type: "M", x: 8, y: 84 },
        { type: "Q", cx: 60, cy: 108, x: 132, y: 104 },
        { type: "Q", cx: 182, cy: 100, x: 212, y: 76 },
        { type: "Q", cx: 150, cy: 88, x: 88, y: 86 },
        { type: "Q", cx: 38, cy: 84, x: 8, y: 84 },
        { type: "Z" },
      ], K.ink, 0.9),
      ellipse({ id: "lotus-boatman-head", frame: [118, 14, 14, 14], style: { fill: K.ink, stroke: "none" } }),
      localPath("lotus-boatman-hat", 220, 120, [{ type: "M", x: 104, y: 16 }, { type: "L", x: 125, y: 0 }, { type: "L", x: 146, y: 16 }, { type: "Z" }], K.ink, 0.92),
      localPath("lotus-boatman-body", 220, 120, [{ type: "M", x: 118, y: 28 }, { type: "L", x: 134, y: 28 }, { type: "L", x: 138, y: 78 }, { type: "L", x: 114, y: 78 }, { type: "Z" }], K.ink, 0.88),
      line({ id: "lotus-pole", from: [152, 6], to: [40, 112], style: { stroke: { color: K.ink, width: 3 } } }),
    ],
  }));
  nodes.push(...rippleGroup("lotus-ripple-a", 260, 820, 140, K.waterDeep, 0.4));
  nodes.push(...rippleGroup("lotus-ripple-b", 500, 860, 160, K.paper, 0.5));
  return nodes;
}

export function fadingSpringScene(): AuthorChild[] {
  const petals = [
    { x: 380, y: 300, len: 20, angle: 70, delay: 0 },
    { x: 440, y: 260, len: 16, angle: 120, delay: 300 },
    { x: 360, y: 380, len: 18, angle: 40, delay: 600 },
    { x: 470, y: 340, len: 14, angle: 100, delay: 900 },
  ];
  const nodes: AuthorChild[] = [
    ridge("fade-far", [[0, 620], [160, 540], [320, 590], [480, 520], [620, 580], [720, 550]], 900, K.mossLight, 0.26),
    mistBand("fade-mist", 340, 680, 320, 30, 0.5),
    inkStroke("fade-branch-a", [{ type: "M", x: 720, y: 160 }, { type: "Q", cx: 560, cy: 210, x: 400, y: 280 }], K.ink, 7, 0.85),
    inkStroke("fade-branch-b", [{ type: "M", x: 560, y: 214 }, { type: "Q", cx: 500, cy: 300, x: 460, y: 380 }], K.ink, 4, 0.8),
    inkStroke("fade-branch-c", [{ type: "M", x: 470, y: 252 }, { type: "Q", cx: 380, cy: 230, x: 310, y: 250 }], K.ink, 4, 0.8),
  ];
  [[470, 240, 28], [520, 220, 24], [410, 270, 22], [360, 250, 20], [462, 360, 22], [540, 280, 18]].forEach(([bx, by, size], index) => {
    nodes.push(...smallBlossom(`fade-blossom-${index}`, bx!, by!, size!));
  });
  petals.forEach((petal, index) => {
    nodes.push(leafNode(`fade-petal-${index}`, petal.x, petal.y, petal.len, petal.angle, 6, index % 2 === 0 ? K.blossom : K.coral, 0.85, {
      effect: "motionPath",
      start: index === 0 ? "onClick" : "withPrevious",
      path: { segments: [{ type: "C", c1x: -20, c1y: 80, c2x: 10, c2y: 190, x: -30, y: 300 }] },
      duration: 2600,
      delay: petal.delay,
    }));
  });
  nodes.push(ridge("fade-ground", [[0, 830], [180, 790], [360, 820], [540, 780], [720, 810]], 900, K.mossLight, 0.5));
  nodes.push(...rippleGroup("fade-pool", 260, 840, 180, K.waterDeep, 0.35));
  nodes.push(...stones("fade-stone", 480, 850, 48, 18, K.inkSoft));
  return nodes;
}

export function wandererScene(): AuthorChild[] {
  return [
    ridge("stay-far", [[0, 560], [140, 480], [290, 540], [430, 470], [570, 530], [680, 500], [720, 520]], 900, K.mossLight, 0.35),
    ridge("stay-mid", [[0, 690], [150, 610], [310, 670], [470, 590], [610, 660], [720, 630]], 900, K.moss, 0.5),
    moonGroup("stay-moon", 560, 250, 46, { effect: "fadeIn", start: "withPrevious", duration: 1200 }),
    mistBand("stay-mist", 300, 700, 300, 30, 0.55),
    ridge("stay-near", [[0, 810], [180, 760], [360, 800], [540, 750], [720, 790]], 900, K.ink, 0.82),
    hut("stay-hut", 150, 690, 0.95),
    pineTree("stay-pine", 470, 840, 380, K.ink, 0.9, 1, { effect: "fadeIn", start: "withPrevious", duration: 1000 }),
    figureGroup("stay-figure", 340, 730, 1.0, K.ink, false, { effect: "fadeIn", start: "onClick", duration: 700 }),
    inkStroke("stay-path", [{ type: "M", x: 200, y: 850 }, { type: "Q", cx: 300, cy: 800, x: 380, y: 820 }, { type: "Q", cx: 500, cy: 840, x: 620, y: 830 }], K.paper, 14, 0.65),
    ...rippleGroup("stay-stream", 480, 850, 160, K.waterDeep, 0.35),
  ];
}
