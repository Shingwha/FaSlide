import { line, path, text, type AuthorChild } from "@faslide/sdk";
import { box, dot } from "../lib/draw";
import { renderIcon } from "../lib/icons";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

export function workspaceSlide() {
  const keysRowA: AuthorChild[] = [];
  for (let index = 0; index < 11; index++) {
    keysRowA.push(box(`key-a-${index}`, 364 + index * 28, 826, 22, 12, { fill: index === 10 ? theme.colors.blue! : "#E8EEF8", radius: 4 }));
  }
  const keysRowB: AuthorChild[] = [];
  for (let index = 0; index < 8; index++) {
    keysRowB.push(box(`key-b-${index}`, 364 + index * 28, 844, 22, 12, { fill: "#E8EEF8", radius: 4 }));
  }
  keysRowB.push(box("key-space", 590, 844, 78, 12, { fill: "#DDE7F6", radius: 6 }));

  const nodes: AuthorChild[] = [
    box("workspace-panel", 64, 218, 952, 764, {
      fill: {
        kind: "linearGradient",
        angle: 90,
        stops: [
          { position: 0, color: "#E6EFFF" },
          { position: 1, color: "#F4F8FF" },
        ],
      },
      radius: 44,
    }),
    dot("workspace-blob", 862, 372, 190, 190, "#D9E6FB"),
    dot("workspace-ring", 150, 880, 66, 66, "none", { stroke: "#C7D9F4", width: 18 }),
    ...([[100, 250], [124, 250], [148, 250], [100, 274], [124, 274], [148, 274]] as const).flatMap(([x, y], index) => [dot(`workspace-dot-${index}`, x, y, 4, 4, "#B9CCE9")]),
    ...renderIcon("plus", { id: "workspace-plus", x: 930, y: 640, size: 36, line: "#9FB8DD", fill: "#F4F8FF", accent: "#9FB8DD", accent2: "#9FB8DD" }),

    // light cone from the lamp
    path({
      id: "workspace-light",
      frame: [660, 560, 260, 240],
      viewBox: { width: 260, height: 240 },
      commands: [
        { type: "M", x: 92, y: 6 },
        { type: "L", x: 160, y: 26 },
        { type: "L", x: 236, y: 240 },
        { type: "L", x: 6, y: 240 },
        { type: "Z" },
      ],
      style: { fill: { color: "#FFD98A", opacity: 0.2 }, stroke: "none" },
    }),

    // floating task card
    box("workspace-task", 110, 296, 250, 148, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 26 }),
    text({ id: "workspace-task-label", frame: [134, 316, 160, 18], text: "TODAY", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.6 } }),
    ...renderIcon("check", { id: "workspace-task-icon", x: 304, y: 310, size: 28, line: theme.colors.blue!, fill: theme.colors.surface!, accent: theme.colors.blue!, accent2: theme.colors.surface! }),
    dot("workspace-check-a", 142, 364, 11, 11, theme.colors.blue!),
    path({ id: "workspace-tick-a", frame: [135, 357, 14, 12], viewBox: { width: 14, height: 12 }, commands: [{ type: "M", x: 2, y: 6 }, { type: "L", x: 5.5, y: 9.5 }, { type: "L", x: 12, y: 2 }], style: { fill: "none", stroke: { color: "#FFFFFF", width: 2.5, linecap: "round", linejoin: "round" } } }),
    box("workspace-line-a1", 164, 352, 120, 8, { fill: "#DCE4EF", radius: 4 }),
    box("workspace-line-a2", 164, 368, 84, 8, { fill: "#E9EEF5", radius: 4 }),
    dot("workspace-check-b", 142, 406, 11, 11, "none", { stroke: "#CBD6E6", width: 3 }),
    box("workspace-line-b1", 164, 394, 140, 8, { fill: "#DCE4EF", radius: 4 }),
    box("workspace-line-b2", 164, 410, 92, 8, { fill: "#E9EEF5", radius: 4 }),

    // plant
    dot("workspace-plant-shadow", 210, 800, 78, 9, "#B7CBEA"),
    path({
      id: "workspace-leaf-a",
      frame: [126, 604, 90, 82],
      viewBox: { width: 90, height: 82 },
      commands: [
        { type: "M", x: 86, y: 78 },
        { type: "C", c1x: 44, c1y: 78, c2x: 14, c2y: 48, x: 2, y: 8 },
        { type: "C", c1x: 46, c1y: 4, c2x: 78, c2y: 34, x: 86, y: 78 },
        { type: "Z" },
      ],
      style: { fill: theme.colors.mint!, stroke: "none" },
    }),
    path({
      id: "workspace-leaf-b",
      frame: [212, 588, 92, 76],
      viewBox: { width: 92, height: 76 },
      commands: [
        { type: "M", x: 2, y: 72 },
        { type: "C", c1x: 44, c1y: 72, c2x: 78, c2y: 44, x: 90, y: 4 },
        { type: "C", c1x: 46, c1y: 0, c2x: 12, c2y: 28, x: 2, y: 72 },
        { type: "Z" },
      ],
      style: { fill: "#3AD9B8", stroke: "none" },
    }),
    path({
      id: "workspace-leaf-c",
      frame: [186, 552, 54, 86],
      viewBox: { width: 54, height: 86 },
      commands: [
        { type: "M", x: 27, y: 84 },
        { type: "C", c1x: 5, c1y: 56, c2x: 5, c2y: 24, x: 27, y: 0 },
        { type: "C", c1x: 49, c1y: 24, c2x: 49, c2y: 56, x: 27, y: 84 },
        { type: "Z" },
      ],
      style: { fill: "#0FA88A", stroke: "none" },
    }),
    path({
      id: "workspace-leaf-d",
      frame: [146, 668, 66, 44],
      viewBox: { width: 66, height: 44 },
      commands: [
        { type: "M", x: 64, y: 42 },
        { type: "C", c1x: 32, c1y: 40, c2x: 10, c2y: 26, x: 0, y: 4 },
        { type: "C", c1x: 28, c1y: 2, c2x: 50, c2y: 18, x: 64, y: 42 },
        { type: "Z" },
      ],
      style: { fill: "#7CE8CD", stroke: "none" },
    }),
    line({ id: "workspace-stem", from: [212, 718], to: [212, 604], style: { stroke: { color: "#128A70", width: 6, linecap: "round" } } }),
    path({
      id: "workspace-pot",
      frame: [158, 722, 108, 78],
      viewBox: { width: 108, height: 78 },
      commands: [
        { type: "M", x: 6, y: 0 },
        { type: "L", x: 102, y: 0 },
        { type: "L", x: 88, y: 74 },
        { type: "C", c1x: 86, c1y: 77, c2x: 84, c2y: 78, x: 80, y: 78 },
        { type: "L", x: 28, y: 78 },
        { type: "C", c1x: 24, c1y: 78, c2x: 22, c2y: 77, x: 20, y: 74 },
        { type: "Z" },
      ],
      style: { fill: theme.colors.coral!, stroke: "none" },
    }),
    box("workspace-pot-rim", 148, 708, 128, 26, { fill: "#FF8266", radius: 13 }),

    // monitor
    dot("workspace-monitor-shadow", 580, 802, 140, 9, "#B7CBEA"),
    box("workspace-monitor-base", 468, 778, 224, 24, { fill: theme.colors.ink!, radius: 12 }),
    box("workspace-monitor-neck", 546, 694, 68, 94, { fill: "#1B2B47", radius: 10 }),
    box("workspace-monitor", 330, 400, 480, 300, { fill: theme.colors.ink!, radius: 30 }),
    box("workspace-screen", 346, 416, 448, 268, { fill: "#16233B", radius: 18 }),
    // screen ui
    dot("screen-dot-a", 372, 440, 5, 5, theme.colors.coral!),
    dot("screen-dot-b", 388, 440, 5, 5, theme.colors.amber!),
    dot("screen-dot-c", 404, 440, 5, 5, theme.colors.mint!),
    box("screen-tab", 432, 430, 96, 20, { fill: "#24324D", radius: 10 }),
    box("screen-share", 728, 430, 50, 20, { fill: theme.colors.blue!, radius: 10 }),
    box("screen-toolbar", 362, 466, 36, 200, { fill: "#1E2E4A", radius: 12 }),
    dot("screen-tool-a", 380, 490, 8, 8, theme.colors.blue!),
    box("screen-tool-b", 372, 512, 16, 16, { fill: theme.colors.amber!, radius: 5 }),
    dot("screen-tool-c", 380, 552, 8, 8, theme.colors.coral!),
    box("screen-tool-d", 370, 576, 20, 10, { fill: theme.colors.mint!, radius: 5 }),
    box("screen-canvas", 414, 466, 364, 200, { fill: "#F2F6FF", radius: 14 }),
    dot("screen-art-circle", 486, 552, 42, 42, theme.colors.blue!),
    box("screen-art-square", 522, 530, 84, 84, { fill: theme.colors.coral!, radius: 22 }),
    box("screen-art-pill", 612, 562, 108, 40, { fill: theme.colors.amber!, radius: 20 }),
    dot("screen-art-ring", 684, 524, 22, 22, "none", { stroke: theme.colors.mint!, width: 10 }),
    box("screen-select", 508, 516, 112, 112, { stroke: theme.colors.blue!, width: 2, radius: 26, dasharray: "6 5" }),
    path({
      id: "screen-cursor",
      frame: [640, 590, 24, 30],
      viewBox: { width: 24, height: 30 },
      commands: [
        { type: "M", x: 2, y: 2 },
        { type: "L", x: 2, y: 24 },
        { type: "L", x: 8, y: 18 },
        { type: "L", x: 13, y: 28 },
        { type: "L", x: 17, y: 26 },
        { type: "L", x: 12, y: 16 },
        { type: "L", x: 20, y: 15 },
        { type: "Z" },
      ],
      style: { fill: "#FFFFFF", stroke: { color: theme.colors.ink!, width: 2, linejoin: "round" } },
    }),

    // notebook + pen
    box("workspace-notebook", 292, 752, 126, 48, { fill: theme.colors.surface!, stroke: "#C3D3EC", width: 2.5, radius: 10 }),
    box("workspace-notebook-line-a", 306, 768, 78, 5, { fill: "#DCE4EF", radius: 2.5 }),
    box("workspace-notebook-line-b", 306, 780, 54, 5, { fill: "#E9EEF5", radius: 2.5 }),
    line({ id: "workspace-pen", from: [398, 790], to: [454, 758], style: { stroke: { color: theme.colors.blue!, width: 7, linecap: "round" } } }),
    dot("workspace-pen-tip", 456, 757, 5, 5, theme.colors.ink!),

    // desk
    box("workspace-desk", 100, 800, 880, 26, { fill: "#C7D7F0", radius: 13 }),
    box("workspace-desk-edge", 100, 818, 880, 12, { fill: "#B2C6E6", radius: 6 }),

    // coffee mug
    dot("workspace-saucer", 840, 800, 62, 10, "#D3E0F4"),
    dot("workspace-mug-handle", 884, 752, 21, 21, "none", { stroke: "#C3D3EC", width: 9 }),
    box("workspace-mug", 800, 706, 80, 96, { fill: theme.colors.surface!, stroke: "#C3D3EC", width: 2.5, radius: 22 }),
    dot("workspace-coffee", 840, 712, 27, 7, "#C96A4E"),
    path({
      id: "workspace-steam-a",
      frame: [812, 650, 24, 44],
      viewBox: { width: 24, height: 44 },
      commands: [
        { type: "M", x: 14, y: 42 },
        { type: "C", c1x: 2, c1y: 30, c2x: 22, c2y: 18, x: 10, y: 2 },
      ],
      style: { fill: "none", stroke: { color: "#B9CBE8", width: 4, linecap: "round" } },
    }),
    path({
      id: "workspace-steam-b",
      frame: [842, 644, 24, 44],
      viewBox: { width: 24, height: 44 },
      commands: [
        { type: "M", x: 8, y: 42 },
        { type: "C", c1x: 20, c1y: 30, c2x: 2, c2y: 18, x: 14, y: 2 },
      ],
      style: { fill: "none", stroke: { color: "#B9CBE8", width: 4, linecap: "round" } },
    }),

    // lamp
    box("workspace-lamp-base", 850, 780, 152, 22, { fill: theme.colors.ink!, radius: 11 }),
    line({ id: "workspace-lamp-arm-a", from: [922, 780], to: [900, 598], style: { stroke: { color: theme.colors.ink!, width: 10, linecap: "round" } } }),
    line({ id: "workspace-lamp-arm-b", from: [900, 598], to: [808, 534], style: { stroke: { color: theme.colors.ink!, width: 10, linecap: "round" } } }),
    dot("workspace-lamp-joint", 900, 598, 10, 10, theme.colors.amber!, { stroke: theme.colors.ink!, width: 3 }),
    path({
      id: "workspace-lamp-shade",
      frame: [744, 486, 110, 94],
      viewBox: { width: 110, height: 94 },
      commands: [
        { type: "M", x: 42, y: 6 },
        { type: "L", x: 106, y: 30 },
        { type: "L", x: 68, y: 88 },
        { type: "L", x: 4, y: 62 },
        { type: "Z" },
      ],
      style: { fill: theme.colors.amber!, stroke: { color: theme.colors.ink!, width: 3, linejoin: "round" } },
    }),
    dot("workspace-lamp-bulb", 786, 566, 11, 11, "#FFF1D6", { stroke: theme.colors.ink!, width: 2.5 }),

    // keyboard & mouse in front
    box("workspace-keyboard", 350, 816, 330, 58, { fill: theme.colors.surface!, stroke: "#C3D3EC", width: 2.5, radius: 16 }),
    ...keysRowA,
    ...keysRowB,
    box("workspace-mouse", 700, 816, 54, 76, { fill: theme.colors.surface!, stroke: "#C3D3EC", width: 2.5, radius: 27 }),
    box("workspace-mouse-scroll", 722, 828, 8, 20, { fill: theme.colors.blue!, radius: 4 }),

    text({ id: "workspace-caption", frame: [96, 940, 620, 18], text: "WORKSPACE / 70+ NATIVE SHAPES · 0 IMAGES", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.4 } }),
    text({ id: "workspace-caption-right", frame: [780, 940, 200, 18], text: "ILLUSTRATION 01", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.4 }, textAlign: "right" }),
  ];

  return shotSlide({
    id: "workspace",
    index: "05",
    kicker: "04 / ILLUSTRATION",
    title: "A desk from rectangles",
    subtitle: "显示器、台灯、咖啡、绿植与键盘——没有一张图片。",
    notes: [
      "Workspace illustration: monitor with a design-tool UI, plant, task card, lamp, coffee mug, notebook, keyboard and mouse.",
      "Every element is built from native rounded rectangles, ellipses, lines and paths.",
    ].join("\n"),
    children: nodes,
  });
}
