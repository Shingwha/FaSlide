import type { PathCommand } from "@faslide/core";

export type PresetShapeName =
  | "triangle" | "diamond" | "pentagon" | "hexagon" | "octagon" | "star" | "sparkle" | "burst" | "arrowRight" | "arrowLeft" | "arrowUp" | "arrowDown" | "doubleArrow" | "chevronRight" | "chevronLeft" | "chevronUp" | "chevronDown" | "plus" | "lightning" | "trapezoid" | "parallelogram" | "heart" | "shield" | "speechBubble"
  | "rightTriangle" | "moon" | "teardrop" | "donut" | "foldedCorner" | "plaque" | "homePlate" | "cube" | "sun"
  | "flowProcess" | "flowAlternateProcess" | "flowDecision" | "flowTerminator" | "flowData" | "flowDocument" | "document" | "flowPredefinedProcess" | "flowManualOperation" | "flowPreparation" | "flowConnector" | "flowOffpageConnector" | "flowMagneticDisk" | "flowMerge" | "flowExtract" | "flowDisplay" | "flowDelay" | "flowCollate" | "flowManualInput" | "flowPunchedCard"
  | "notchedRightArrow" | "upDownArrow" | "quadArrow" | "bentArrow" | "bentUpArrow" | "curvedRightArrow" | "curvedLeftArrow" | "curvedUpArrow" | "curvedDownArrow" | "uturnArrow"
  | "rectCallout" | "roundRectCallout" | "ellipseCallout" | "cloudCallout" | "cloud" | "thoughtBubble" | "wave" | "doubleWave" | "ribbon"
  | "star4" | "star6" | "star7" | "star8" | "star10" | "star12" | "star16" | "star24" | "star32";

const r2 = (value: number): number => Math.round(value * 100) / 100;
const pM = (x: number, y: number): PathCommand => ({ type: "M", x: r2(x), y: r2(y) });
const pL = (x: number, y: number): PathCommand => ({ type: "L", x: r2(x), y: r2(y) });
const pQ = (cx: number, cy: number, x: number, y: number): PathCommand => ({ type: "Q", cx: r2(cx), cy: r2(cy), x: r2(x), y: r2(y) });
const pC = (c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): PathCommand => ({ type: "C", c1x: r2(c1x), c1y: r2(c1y), c2x: r2(c2x), c2y: r2(c2y), x: r2(x), y: r2(y) });
const pZ: PathCommand = { type: "Z" };

function polygonPath(points: Array<[number, number]>): PathCommand[] {
  return [...points.map(([x, y], index) => (index === 0 ? pM(x, y) : pL(x, y))), pZ];
}

function starPathCommands(points: number, innerRatio: number): PathCommand[] {
  const commands: PathCommand[] = [];
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? 48 : 48 * innerRatio;
    const angle = (-90 + (i * 180) / points) * (Math.PI / 180);
    const x = 50 + Math.cos(angle) * radius;
    const y = 50 + Math.sin(angle) * radius;
    commands.push(i === 0 ? pM(x, y) : pL(x, y));
  }
  commands.push(pZ);
  return commands;
}

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): PathCommand[] {
  return [
    pM(x + r, y), pL(x + w - r, y), pQ(x + w, y, x + w, y + r),
    pL(x + w, y + h - r), pQ(x + w, y + h, x + w - r, y + h),
    pL(x + r, y + h), pQ(x, y + h, x, y + h - r),
    pL(x, y + r), pQ(x, y, x + r, y), pZ,
  ];
}

/** Elliptical four-cubic outline; reverse=true 用于 evenodd 以外的非零环绕挖孔（donut）。 */
function ellipsePath(cx: number, cy: number, rx: number, ry: number, reverse = false): PathCommand[] {
  const k = 0.5522848;
  if (!reverse) {
    return [
      pM(cx + rx, cy),
      pC(cx + rx, cy + k * ry, cx + k * rx, cy + ry, cx, cy + ry),
      pC(cx - k * rx, cy + ry, cx - rx, cy + k * ry, cx - rx, cy),
      pC(cx - rx, cy - k * ry, cx - k * rx, cy - ry, cx, cy - ry),
      pC(cx + k * rx, cy - ry, cx + rx, cy - k * ry, cx + rx, cy),
      pZ,
    ];
  }
  return [
    pM(cx + rx, cy),
    pC(cx + rx, cy - k * ry, cx + k * rx, cy - ry, cx, cy - ry),
    pC(cx - k * rx, cy - ry, cx - rx, cy - k * ry, cx - rx, cy),
    pC(cx - rx, cy + k * ry, cx - k * rx, cy + ry, cx, cy + ry),
    pC(cx + k * rx, cy + ry, cx + rx, cy + k * ry, cx + rx, cy),
    pZ,
  ];
}

function transformPath(commands: PathCommand[], map: (x: number, y: number) => [number, number]): PathCommand[] {
  return commands.map((command) => {
    switch (command.type) {
      case "M":
      case "L": {
        const [x, y] = map(command.x, command.y);
        return command.type === "M" ? pM(x, y) : pL(x, y);
      }
      case "Q": {
        const [cx, cy] = map(command.cx, command.cy);
        const [x, y] = map(command.x, command.y);
        return pQ(cx, cy, x, y);
      }
      case "C": {
        const [c1x, c1y] = map(command.c1x, command.c1y);
        const [c2x, c2y] = map(command.c2x, command.c2y);
        const [x, y] = map(command.x, command.y);
        return pC(c1x, c1y, c2x, c2y, x, y);
      }
      default:
        return pZ;
    }
  });
}

const FLOW_DOCUMENT_PATH: PathCommand[] = [pM(8, 12), pL(92, 12), pL(92, 78), pC(80, 92, 64, 76, 48, 86), pC(32, 96, 18, 92, 8, 84), pZ];
const CLOUD_BODY_PATH: PathCommand[] = [
  pM(26, 78), pC(10, 78, 4, 64, 10, 54), pC(4, 42, 16, 30, 28, 32), pC(32, 18, 52, 12, 64, 22),
  pC(78, 14, 94, 24, 92, 40), pC(100, 48, 96, 62, 86, 66), pC(86, 76, 74, 82, 64, 78), pC(54, 86, 36, 86, 26, 78), pZ,
];
const CURVED_RIGHT_ARROW_PATH: PathCommand[] = [
  pM(8, 94), pC(8, 48, 28, 18, 67, 10), pL(96, 36), pL(67, 62), pC(40, 68, 28, 80, 28, 94), pZ,
];
const WAVE_TOP: PathCommand[] = [pM(4, 58), pC(18, 34, 38, 30, 52, 48), pC(66, 66, 82, 66, 96, 44)];
const WAVE_PATH: PathCommand[] = [
  ...WAVE_TOP, pL(96, 60), pC(82, 82, 66, 82, 52, 64), pC(38, 46, 18, 50, 4, 74), pZ,
];
const SUN_RAYS: PathCommand[] = (() => {
  const commands: PathCommand[] = [...ellipsePath(50, 50, 22, 22)];
  for (let i = 0; i < 12; i++) {
    const angle = ((-90 + i * 30) * Math.PI) / 180;
    const half = (7 * Math.PI) / 180;
    commands.push(
      pM(50 + Math.cos(angle) * 48, 50 + Math.sin(angle) * 48),
      pL(50 + Math.cos(angle - half) * 30, 50 + Math.sin(angle - half) * 30),
      pL(50 + Math.cos(angle + half) * 30, 50 + Math.sin(angle + half) * 30),
      pZ,
    );
  }
  return commands;
})();

const PRESET_SHAPES: Record<PresetShapeName, PathCommand[]> = {
  triangle: [
    { type: "M", x: 50, y: 8 },
    { type: "L", x: 94, y: 90 },
    { type: "L", x: 6, y: 90 },
    { type: "Z" },
  ],
  diamond: [
    { type: "M", x: 50, y: 5 },
    { type: "L", x: 95, y: 50 },
    { type: "L", x: 50, y: 95 },
    { type: "L", x: 5, y: 50 },
    { type: "Z" },
  ],
  pentagon: [
    { type: "M", x: 50, y: 6 },
    { type: "L", x: 96, y: 40 },
    { type: "L", x: 80, y: 93 },
    { type: "L", x: 20, y: 93 },
    { type: "L", x: 4, y: 40 },
    { type: "Z" },
  ],
  hexagon: [
    { type: "M", x: 25, y: 8 },
    { type: "L", x: 75, y: 8 },
    { type: "L", x: 96, y: 50 },
    { type: "L", x: 75, y: 92 },
    { type: "L", x: 25, y: 92 },
    { type: "L", x: 4, y: 50 },
    { type: "Z" },
  ],
  star: (() => {
    const points: PathCommand[] = [];
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 48 : 20;
      const angle = (-90 + i * 36) * (Math.PI / 180);
      const point = { type: i === 0 ? ("M" as const) : ("L" as const), x: 50 + Math.cos(angle) * radius, y: 50 + Math.sin(angle) * radius };
      points.push({ type: point.type, x: Math.round(point.x * 100) / 100, y: Math.round(point.y * 100) / 100 });
    }
    points.push({ type: "Z" });
    return points;
  })(),
  arrowRight: [
    { type: "M", x: 8, y: 38 },
    { type: "L", x: 58, y: 38 },
    { type: "L", x: 58, y: 16 },
    { type: "L", x: 94, y: 50 },
    { type: "L", x: 58, y: 84 },
    { type: "L", x: 58, y: 62 },
    { type: "L", x: 8, y: 62 },
    { type: "Z" },
  ],
  chevronRight: [
    { type: "M", x: 30, y: 10 },
    { type: "L", x: 70, y: 50 },
    { type: "L", x: 30, y: 90 },
    { type: "L", x: 18, y: 78 },
    { type: "L", x: 46, y: 50 },
    { type: "L", x: 18, y: 22 },
    { type: "Z" },
  ],
  plus: [
    { type: "M", x: 42, y: 6 },
    { type: "L", x: 58, y: 6 },
    { type: "L", x: 58, y: 42 },
    { type: "L", x: 94, y: 42 },
    { type: "L", x: 94, y: 58 },
    { type: "L", x: 58, y: 58 },
    { type: "L", x: 58, y: 94 },
    { type: "L", x: 42, y: 94 },
    { type: "L", x: 42, y: 58 },
    { type: "L", x: 6, y: 58 },
    { type: "L", x: 6, y: 42 },
    { type: "L", x: 42, y: 42 },
    { type: "Z" },
  ],
  lightning: [
    { type: "M", x: 60, y: 4 },
    { type: "L", x: 18, y: 56 },
    { type: "L", x: 44, y: 56 },
    { type: "L", x: 36, y: 96 },
    { type: "L", x: 84, y: 40 },
    { type: "L", x: 54, y: 40 },
    { type: "Z" },
  ],
  octagon: (() => {
    const points: PathCommand[] = [];
    for (let i = 0; i < 8; i++) {
      const angle = (-90 + i * 45 + 22.5) * (Math.PI / 180);
      points.push({ type: i === 0 ? "M" : "L", x: Math.round((50 + Math.cos(angle) * 48) * 100) / 100, y: Math.round((50 + Math.sin(angle) * 48) * 100) / 100 });
    }
    points.push({ type: "Z" });
    return points;
  })(),
  sparkle: [
    { type: "M", x: 50, y: 4 },
    { type: "Q", cx: 56, cy: 40, x: 96, y: 50 },
    { type: "Q", cx: 56, cy: 60, x: 50, y: 96 },
    { type: "Q", cx: 44, cy: 60, x: 4, y: 50 },
    { type: "Q", cx: 44, cy: 40, x: 50, y: 4 },
    { type: "Z" },
  ],
  burst: (() => {
    const points: PathCommand[] = [];
    for (let i = 0; i < 16; i++) {
      const radius = i % 2 === 0 ? 48 : 31;
      const angle = (-90 + i * 22.5) * (Math.PI / 180);
      points.push({ type: i === 0 ? "M" : "L", x: Math.round((50 + Math.cos(angle) * radius) * 100) / 100, y: Math.round((50 + Math.sin(angle) * radius) * 100) / 100 });
    }
    points.push({ type: "Z" });
    return points;
  })(),
  arrowLeft: [
    { type: "M", x: 92, y: 38 }, { type: "L", x: 42, y: 38 }, { type: "L", x: 42, y: 16 }, { type: "L", x: 6, y: 50 },
    { type: "L", x: 42, y: 84 }, { type: "L", x: 42, y: 62 }, { type: "L", x: 92, y: 62 }, { type: "Z" },
  ],
  arrowUp: [
    { type: "M", x: 38, y: 92 }, { type: "L", x: 38, y: 42 }, { type: "L", x: 16, y: 42 }, { type: "L", x: 50, y: 6 },
    { type: "L", x: 84, y: 42 }, { type: "L", x: 62, y: 42 }, { type: "L", x: 62, y: 92 }, { type: "Z" },
  ],
  arrowDown: [
    { type: "M", x: 38, y: 8 }, { type: "L", x: 38, y: 58 }, { type: "L", x: 16, y: 58 }, { type: "L", x: 50, y: 94 },
    { type: "L", x: 84, y: 58 }, { type: "L", x: 62, y: 58 }, { type: "L", x: 62, y: 8 }, { type: "Z" },
  ],
  doubleArrow: [
    { type: "M", x: 6, y: 50 }, { type: "L", x: 28, y: 22 }, { type: "L", x: 28, y: 38 }, { type: "L", x: 72, y: 38 },
    { type: "L", x: 72, y: 22 }, { type: "L", x: 94, y: 50 }, { type: "L", x: 72, y: 78 }, { type: "L", x: 72, y: 62 },
    { type: "L", x: 28, y: 62 }, { type: "L", x: 28, y: 78 }, { type: "Z" },
  ],
  chevronLeft: [
    { type: "M", x: 70, y: 10 }, { type: "L", x: 82, y: 22 }, { type: "L", x: 54, y: 50 }, { type: "L", x: 82, y: 78 },
    { type: "L", x: 70, y: 90 }, { type: "L", x: 30, y: 50 }, { type: "Z" },
  ],
  chevronUp: [
    { type: "M", x: 10, y: 70 }, { type: "L", x: 50, y: 30 }, { type: "L", x: 90, y: 70 }, { type: "L", x: 78, y: 82 },
    { type: "L", x: 50, y: 54 }, { type: "L", x: 22, y: 82 }, { type: "Z" },
  ],
  chevronDown: [
    { type: "M", x: 10, y: 30 }, { type: "L", x: 22, y: 18 }, { type: "L", x: 50, y: 46 }, { type: "L", x: 78, y: 18 },
    { type: "L", x: 90, y: 30 }, { type: "L", x: 50, y: 70 }, { type: "Z" },
  ],
  trapezoid: [
    { type: "M", x: 22, y: 12 }, { type: "L", x: 78, y: 12 }, { type: "L", x: 96, y: 88 }, { type: "L", x: 4, y: 88 }, { type: "Z" },
  ],
  parallelogram: [
    { type: "M", x: 24, y: 12 }, { type: "L", x: 96, y: 12 }, { type: "L", x: 76, y: 88 }, { type: "L", x: 4, y: 88 }, { type: "Z" },
  ],
  heart: [
    { type: "M", x: 50, y: 92 },
    { type: "C", c1x: 42, c1y: 84, c2x: 8, c2y: 62, x: 8, y: 34 },
    { type: "C", c1x: 8, c1y: 16, c2x: 22, c2y: 6, x: 36, y: 6 },
    { type: "C", c1x: 44, c1y: 6, c2x: 49, c2y: 11, x: 50, y: 16 },
    { type: "C", c1x: 51, c1y: 11, c2x: 56, c2y: 6, x: 64, y: 6 },
    { type: "C", c1x: 78, c1y: 6, c2x: 92, c2y: 16, x: 92, y: 34 },
    { type: "C", c1x: 92, c1y: 62, c2x: 58, c2y: 84, x: 50, y: 92 },
    { type: "Z" },
  ],
  shield: [
    { type: "M", x: 50, y: 6 }, { type: "L", x: 88, y: 20 }, { type: "L", x: 88, y: 52 },
    { type: "C", c1x: 88, c1y: 74, c2x: 70, c2y: 88, x: 50, y: 94 },
    { type: "C", c1x: 30, c1y: 88, c2x: 12, c2y: 74, x: 12, y: 52 },
    { type: "L", x: 12, y: 20 }, { type: "Z" },
  ],
  speechBubble: [
    { type: "M", x: 10, y: 12 }, { type: "L", x: 90, y: 12 }, { type: "L", x: 90, y: 68 }, { type: "L", x: 52, y: 68 },
    { type: "L", x: 32, y: 88 }, { type: "L", x: 32, y: 68 }, { type: "L", x: 10, y: 68 }, { type: "Z" },
  ],
  /* ------------------------- 常用扩展（基础/符号） ------------------------- */
  rightTriangle: polygonPath([[6, 10], [94, 90], [6, 90]]),
  moon: [
    pM(64, 6), pC(36, 14, 10, 36, 10, 58), pC(10, 80, 32, 94, 64, 96),
    pC(44, 82, 32, 68, 32, 52), pC(32, 34, 44, 16, 64, 6), pZ,
  ],
  teardrop: [
    pM(50, 4), pC(34, 24, 14, 48, 14, 66), pC(14, 86, 30, 96, 50, 96),
    pC(70, 96, 86, 86, 86, 66), pC(86, 48, 66, 24, 50, 4), pZ,
  ],
  donut: [...ellipsePath(50, 50, 46, 46), ...ellipsePath(50, 50, 24, 24, true)],
  foldedCorner: [
    ...polygonPath([[12, 8], [68, 8], [90, 30], [90, 92], [12, 92]]),
    pM(68, 8), pL(68, 30), pL(90, 30), pZ,
  ],
  plaque: polygonPath([[20, 8], [80, 8], [92, 20], [92, 80], [80, 92], [20, 92], [8, 80], [8, 20]]),
  homePlate: polygonPath([[8, 16], [68, 16], [94, 50], [68, 84], [8, 84]]),
  cube: [
    ...polygonPath([[50, 6], [94, 30], [94, 70], [50, 94], [6, 70], [6, 30]]),
    pM(6, 30), pL(50, 54), pL(94, 30), pM(50, 54), pL(50, 94), pZ,
  ],
  sun: SUN_RAYS,
  /* ------------------------------ 流程图 ------------------------------ */
  flowProcess: polygonPath([[8, 16], [92, 16], [92, 84], [8, 84]]),
  flowAlternateProcess: roundedRectPath(8, 16, 84, 68, 16),
  flowDecision: polygonPath([[50, 6], [94, 50], [50, 94], [6, 50]]),
  flowTerminator: roundedRectPath(8, 18, 84, 64, 32),
  flowData: polygonPath([[22, 14], [94, 14], [78, 86], [6, 86]]),
  flowDocument: FLOW_DOCUMENT_PATH,
  document: FLOW_DOCUMENT_PATH,
  flowPredefinedProcess: [
    ...polygonPath([[8, 14], [92, 14], [92, 86], [8, 86]]),
    ...polygonPath([[20, 14], [26, 14], [26, 86], [20, 86]]),
    ...polygonPath([[74, 14], [80, 14], [80, 86], [74, 86]]),
  ],
  flowManualOperation: polygonPath([[6, 16], [94, 16], [82, 84], [18, 84]]),
  flowPreparation: polygonPath([[96, 50], [76, 86], [24, 86], [4, 50], [24, 14], [76, 14]]),
  flowConnector: ellipsePath(50, 50, 28, 28),
  flowOffpageConnector: polygonPath([[10, 14], [90, 14], [90, 68], [50, 92], [10, 68]]),
  flowMagneticDisk: [
    pM(10, 24), pC(10, 8, 90, 8, 90, 24), pL(90, 76), pC(90, 92, 10, 92, 10, 76), pZ,
    pM(10, 24), pC(10, 38, 90, 38, 90, 24), pZ,
  ],
  flowMerge: polygonPath([[10, 16], [90, 16], [50, 90]]),
  flowExtract: polygonPath([[50, 10], [90, 84], [10, 84]]),
  flowDisplay: [
    pM(16, 16), pL(78, 16), pC(88, 34, 90, 66, 80, 84), pL(22, 84), pC(8, 66, 8, 34, 16, 16), pZ,
  ],
  flowDelay: [
    pM(10, 16), pL(54, 16), pC(78, 16, 94, 32, 94, 50), pC(94, 68, 78, 84, 54, 84), pL(10, 84), pZ,
  ],
  flowCollate: polygonPath([[14, 14], [86, 14], [86, 26], [58, 50], [86, 74], [86, 86], [14, 86], [14, 74], [42, 50], [14, 26]]),
  flowManualInput: polygonPath([[6, 28], [94, 10], [94, 86], [6, 86]]),
  flowPunchedCard: polygonPath([[22, 12], [92, 12], [92, 88], [8, 88], [8, 28]]),
  /* ------------------------------ 箭头族 ------------------------------ */
  notchedRightArrow: polygonPath([[6, 36], [58, 36], [58, 16], [94, 50], [58, 84], [58, 64], [6, 64], [20, 50]]),
  upDownArrow: polygonPath([[50, 6], [82, 28], [64, 28], [64, 72], [82, 72], [50, 94], [18, 72], [36, 72], [36, 28], [18, 28]]),
  quadArrow: polygonPath([
    [50, 4], [66, 20], [56, 20], [56, 44], [80, 44], [80, 34], [96, 50], [80, 66], [80, 56], [56, 56],
    [56, 80], [66, 80], [50, 96], [34, 80], [44, 80], [44, 56], [20, 56], [20, 66], [4, 50], [20, 34],
    [20, 44], [44, 44], [44, 20], [34, 20],
  ]),
  bentArrow: polygonPath([[10, 6], [34, 6], [34, 58], [64, 58], [64, 48], [94, 70], [64, 92], [64, 82], [10, 82]]),
  bentUpArrow: polygonPath([[6, 90], [6, 66], [58, 66], [58, 36], [48, 36], [70, 6], [92, 36], [82, 36], [82, 90]]),
  curvedRightArrow: CURVED_RIGHT_ARROW_PATH,
  curvedLeftArrow: transformPath(CURVED_RIGHT_ARROW_PATH, (x, y) => [100 - x, y]),
  curvedUpArrow: transformPath(CURVED_RIGHT_ARROW_PATH, (x, y) => [y, 100 - x]),
  curvedDownArrow: transformPath(CURVED_RIGHT_ARROW_PATH, (x, y) => [100 - y, x]),
  uturnArrow: [
    pM(8, 96), pL(8, 48), pC(8, 20, 28, 6, 50, 6), pC(72, 6, 92, 20, 92, 48), pL(92, 64), pL(98, 64),
    pL(81, 96), pL(64, 64), pL(70, 64), pL(70, 48), pC(70, 30, 62, 24, 50, 24), pC(38, 24, 30, 30, 30, 48), pL(30, 96), pZ,
  ],
  /* --------------------------- 标注 / 云 / 文档 --------------------------- */
  rectCallout: polygonPath([[8, 10], [92, 10], [92, 72], [44, 72], [18, 96], [28, 72], [8, 72]]),
  roundRectCallout: [
    pM(20, 10), pL(80, 10), pQ(92, 10, 92, 22), pL(92, 60), pQ(92, 72, 80, 72), pL(46, 72),
    pL(20, 94), pL(28, 72), pL(20, 72), pQ(8, 72, 8, 60), pL(8, 22), pQ(8, 10, 20, 10), pZ,
  ],
  ellipseCallout: [
    pM(50, 11), pC(75, 11, 92, 25, 92, 42), pC(92, 59, 75, 72, 54, 73), pL(20, 95), pL(32, 72),
    pC(18, 68, 8, 56, 8, 42), pC(8, 25, 25, 11, 50, 11), pZ,
  ],
  cloudCallout: [...CLOUD_BODY_PATH, ...ellipsePath(19, 86, 7, 6), ...ellipsePath(9, 95, 4, 3.5)],
  cloud: CLOUD_BODY_PATH,
  thoughtBubble: [...CLOUD_BODY_PATH, ...ellipsePath(19, 86, 7, 6), ...ellipsePath(9, 95, 4, 3.5)],
  wave: WAVE_PATH,
  doubleWave: [
    pM(4, 42), pC(14, 22, 30, 20, 46, 38), pC(62, 56, 80, 56, 96, 30), pL(96, 52),
    pC(80, 78, 62, 78, 46, 60), pC(30, 42, 14, 44, 4, 64), pZ,
  ],
  ribbon: polygonPath([[4, 34], [20, 34], [20, 26], [80, 26], [80, 34], [96, 34], [86, 50], [96, 66], [80, 66], [80, 74], [20, 74], [20, 66], [4, 66], [14, 50]]),
  /* ------------------------------ 星形族 ------------------------------ */
  star4: starPathCommands(4, 0.28),
  star6: starPathCommands(6, 0.46),
  star7: starPathCommands(7, 0.46),
  star8: starPathCommands(8, 0.48),
  star10: starPathCommands(10, 0.5),
  star12: starPathCommands(12, 0.52),
  star16: starPathCommands(16, 0.54),
  star24: starPathCommands(24, 0.56),
  star32: starPathCommands(32, 0.58),
};

export const PRESET_SHAPE_NAMES = Object.keys(PRESET_SHAPES) as PresetShapeName[];

export type PresetShapeGroupId = "basic" | "flow" | "arrows" | "callouts" | "stars" | "decorative";

/** 常用预置形状分组（供插入面板/文档按类别展示；与 PRESET_SHAPE_NAMES 一一对应）。 */
export const PRESET_SHAPE_GROUPS: Array<{ id: PresetShapeGroupId; names: PresetShapeName[] }> = [
  { id: "basic", names: ["triangle", "diamond", "pentagon", "hexagon", "octagon", "plus", "trapezoid", "parallelogram", "rightTriangle", "teardrop", "donut", "foldedCorner", "plaque", "homePlate", "cube", "moon", "sun"] },
  { id: "flow", names: ["flowProcess", "flowAlternateProcess", "flowDecision", "flowTerminator", "flowData", "flowDocument", "document", "flowPredefinedProcess", "flowManualOperation", "flowPreparation", "flowConnector", "flowOffpageConnector", "flowMagneticDisk", "flowMerge", "flowExtract", "flowDisplay", "flowDelay", "flowCollate", "flowManualInput", "flowPunchedCard"] },
  { id: "arrows", names: ["arrowRight", "arrowLeft", "arrowUp", "arrowDown", "doubleArrow", "chevronRight", "chevronLeft", "chevronUp", "chevronDown", "notchedRightArrow", "upDownArrow", "quadArrow", "bentArrow", "bentUpArrow", "curvedRightArrow", "curvedLeftArrow", "curvedUpArrow", "curvedDownArrow", "uturnArrow"] },
  { id: "callouts", names: ["speechBubble", "rectCallout", "roundRectCallout", "ellipseCallout", "cloudCallout", "thoughtBubble"] },
  { id: "stars", names: ["star", "burst", "star4", "star6", "star7", "star8", "star10", "star12", "star16", "star24", "star32"] },
  { id: "decorative", names: ["cloud", "wave", "doubleWave", "ribbon", "heart", "shield", "lightning", "sparkle"] },
];

export function presetPathCommands(name: string): PathCommand[] | null {
  const commands = (PRESET_SHAPES as Record<string, PathCommand[] | undefined>)[name];
  return commands ? commands.map((command) => ({ ...command })) : null;
}
