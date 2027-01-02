import { ellipse, group, line, rect, defineSlide, type Slide, text, type AuthorChild, type AnimationSpec, type ColorValue } from "@faslide/sdk";
import { flowerRows, PIXEL_PALETTE, smileyRows } from "../lib/art";
import { PixelGrid, pixelArt } from "../lib/pixel";
import theme from "../theme";
import { pageMark, pixelWindow, taskbar } from "../ui/chrome";

function toolGlyph(id: string, index: number, x: number, y: number, active: boolean): AuthorChild[] {
  const ink = active ? theme.colors.white! : theme.colors.ink!;
  const nodes: AuthorChild[] = [];
  if (index === 0) {
    nodes.push(line({ id: `${id}-a`, from: [x + 12, y + 32], to: [x + 30, y + 14], style: { stroke: { color: ink, width: 5 } } }));
    nodes.push(rect({ id: `${id}-tip`, frame: [x + 9, y + 30, 7, 7], style: { fill: theme.colors.coral!, stroke: "none" } }));
  } else if (index === 1) {
    nodes.push(rect({ id: `${id}-handle`, frame: [x + 21, y + 10, 6, 22], style: { fill: ink, stroke: "none" } }));
    nodes.push(rect({ id: `${id}-bristle`, frame: [x + 15, y + 28, 16, 8], style: { fill: theme.colors.coral!, stroke: "none" } }));
  } else if (index === 2) {
    nodes.push(rect({ id: `${id}-body`, frame: [x + 11, y + 17, 22, 13], style: { fill: theme.colors.paper!, stroke: { color: ink, width: 3 } } }));
    nodes.push(rect({ id: `${id}-band`, frame: [x + 12, y + 26, 12, 4], style: { fill: theme.colors.coral!, stroke: "none" } }));
  } else if (index === 3) {
    nodes.push(rect({ id: `${id}-bucket`, frame: [x + 13, y + 16, 15, 14], style: { fill: theme.colors.teal!, stroke: { color: ink, width: 3 } } }));
    nodes.push(rect({ id: `${id}-drip`, frame: [x + 28, y + 22, 6, 12], style: { fill: theme.colors.teal!, stroke: "none" } }));
  } else if (index === 4) {
    nodes.push(line({ id: `${id}-line`, from: [x + 11, y + 32], to: [x + 33, y + 12], style: { stroke: { color: ink, width: 4 } } }));
  } else if (index === 5) {
    nodes.push(rect({ id: `${id}-rect`, frame: [x + 12, y + 12, 20, 20], style: { fill: "none", stroke: { color: ink, width: 3 } } }));
  } else if (index === 6) {
    nodes.push(ellipse({ id: `${id}-ellipse`, frame: [x + 10, y + 14, 24, 18], style: { fill: "none", stroke: { color: ink, width: 3 } } }));
  } else {
    nodes.push(line({ id: `${id}-tube`, from: [x + 12, y + 32], to: [x + 28, y + 16], style: { stroke: { color: ink, width: 4 } } }));
    nodes.push(rect({ id: `${id}-drop`, frame: [x + 26, y + 10, 8, 8], style: { fill: theme.colors.coral!, stroke: "none" } }));
  }
  return nodes;
}

const swatches: ColorValue[] = [
  theme.colors.ink!,
  theme.colors.white!,
  theme.colors.paperShade!,
  theme.colors.grey!,
  theme.colors.greyDark!,
  theme.colors.coral!,
  theme.colors.coralDark!,
  theme.colors.yellow!,
  theme.colors.green!,
  theme.colors.greenBright!,
  theme.colors.teal!,
  theme.colors.tealDark!,
  theme.colors.sky!,
  theme.colors.blue!,
  theme.colors.bsod!,
  theme.colors.terminal!,
];

export function paintSlide(): Slide {
  const win = pixelWindow({
    id: "paint",
    frame: [76, 60, 872, 624],
    title: "PIXEL PAINT",
    titleFill: theme.colors.coral!,
    menu: ["File", "Edit", "View", "Image", "Help"],
  });
  const flower = flowerRows();

  return defineSlide({
    id: "paint",
    transition: { effect: "fade" },
    background: theme.colors.teal,
    notes: [
      "PIXEL PAINT window. Click to draw the flower with a wipe reveal.",
      "The canvas artwork is a 24×24 cell grid built from merged native rectangles.",
    ].join("\n"),
    children: [
      ...taskbar({ id: "paint", open: "PIXEL PAINT" }),
      pageMark({ id: "paint-page", index: "05", color: theme.colors.white! }),
      ...win.nodes,

      // canvas
      rect({ id: "paint-canvas-edge", frame: [164, 152, 592, 460], style: { fill: theme.colors.ink, stroke: "none" } }),
      rect({ id: "paint-canvas", frame: [168, 156, 584, 452], style: { fill: theme.colors.white, stroke: "none" } }),
      group({
        id: "paint-flower",
        frame: [268, 186, 384, 384],
        animation: { effect: "wipe", from: "right", start: "onClick", duration: 900 },
        children: pixelArt({ id: "paint-flower-px", rows: flower, palette: PIXEL_PALETTE, x: 0, y: 0, cell: 16 }),
      }),

      // toolbar
      ...Array.from({ length: 8 }, (_, index) => {
        const active = index === 0;
        const bx = 92;
        const by = 152 + index * 48;
        return [
          rect({ id: `paint-tool-${index}-edge`, frame: [bx, by, 44, 44], style: { fill: theme.colors.ink, stroke: "none" } }),
          rect({ id: `paint-tool-${index}-face`, frame: [bx + 3, by + 3, 38, 38], style: { fill: active ? theme.colors.blue : theme.colors.paper, stroke: "none" } }),
          ...toolGlyph(`paint-tool-${index}-glyph`, index, bx, by, active),
        ];
      }).flat(),

      // palette
      ...swatches.flatMap((color, index) => {
        const x = 164 + index * 36;
        const selected = index === 5;
        const nodes: AuthorChild[] = [
          rect({ id: `paint-swatch-edge-${index}`, frame: [x - (selected ? 3 : 0), 630 - (selected ? 3 : 0), selected ? 40 : 34, selected ? 40 : 34], style: { fill: theme.colors.ink, stroke: "none" } }),
          rect({ id: `paint-swatch-${index}`, frame: [x + 2, 632, 30, 30], style: { fill: color, stroke: "none" } }),
        ];
        return nodes;
      }),

      // options panel
      rect({ id: "paint-options-edge", frame: [772, 152, 160, 460], style: { fill: theme.colors.ink, stroke: "none" } }),
      rect({ id: "paint-options-face", frame: [775, 155, 154, 454], style: { fill: theme.colors.paper, stroke: "none" } }),
      text({ id: "paint-options-label", frame: [788, 168, 132, 24], text: "TOOL OPTIONS", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.coral! } }),
      rect({ id: "paint-options-rule", frame: [788, 198, 128, 2], style: { fill: theme.colors.ink, stroke: "none" } }),
      text({ id: "paint-options-tool", frame: [788, 212, 132, 32], text: "PENCIL", textStyle: theme.textStyles.ui }),
      text({ id: "paint-options-size", frame: [788, 258, 132, 24], text: "SIZE 4 PX", textStyle: theme.textStyles.small }),
      text({ id: "paint-options-zoom", frame: [788, 282, 132, 24], text: "ZOOM 400%", textStyle: theme.textStyles.small }),
      text({ id: "paint-options-color-label", frame: [788, 326, 132, 24], text: "COLOR", textStyle: { base: theme.textStyles.small, color: theme.colors.greyDark! } }),
      rect({ id: "paint-options-swatch-edge", frame: [788, 354, 72, 48], style: { fill: theme.colors.ink, stroke: "none" } }),
      rect({ id: "paint-options-swatch", frame: [791, 357, 66, 42], style: { fill: theme.colors.coral, stroke: "none" } }),
      text({ id: "paint-options-color-name", frame: [788, 412, 132, 24], text: "CORAL #E76F51", textStyle: theme.textStyles.small }),
      text({ id: "paint-options-tip", frame: [788, 470, 132, 110], text: "TIP:\nevery pixel is a native rectangle.", textStyle: { base: theme.textStyles.small, color: theme.colors.teal! } }),

      // cursor
      group({
        id: "paint-cursor",
        frame: [600, 508, 24, 36],
        children: pixelArt({ id: "paint-cursor-px", rows: [
          "#...........",
          "##..........",
          "#o#.........",
          "#oo#........",
          "#ooo#.......",
          "#oooo#......",
          "#ooooo#.....",
          "#oooooo#....",
          "#ooooooo#...",
          "#oooooooo#..",
          "#ooooo#####.",
          "#oo#oo#.....",
          "#o#.#oo#....",
          "##..#oo#....",
          "#....#oo#...",
          ".....#oo#...",
          "......#o#...",
          ".......#....",
        ], palette: PIXEL_PALETTE, x: 0, y: 0, cell: 2 }),
      }),
    ],
  });
}

function catRows(): string[] {
  const grid = new PixelGrid(18, 16);
  grid.circle(9, 6, 4.4, "G");
  grid.fill(5, 1, 2, 4, "G");
  grid.fill(11, 1, 2, 4, "G");
  grid.set(7, 5, ".");
  grid.set(11, 5, ".");
  grid.set(9, 7, "c");
  grid.fill(5, 10, 9, 5, "G");
  grid.fill(6, 15, 2, 1, ".");
  grid.fill(11, 15, 2, 1, ".");
  grid.line(13, 12, 16, 9, "G");
  grid.line(14, 12, 17, 9, "G");
  return grid.rows();
}

export function terminalSlide(): Slide {
  const win = pixelWindow({
    id: "term",
    frame: [76, 60, 872, 624],
    title: "PIXEL TERM",
    titleFill: theme.colors.tealDark!,
    clientFill: theme.colors.terminal!,
  });
  const { client } = win;
  const lineX = client.x + 24;
  const green = theme.colors.greenBright!;
  const dim = "#4F8F6B";

  const entries: { id: string; y: number; text: string; animation?: AnimationSpec; color?: ColorValue }[] = [
    { id: "term-head", y: 128, text: "PIXEL TERM 1.0 — native shapes only", color: dim },
    { id: "term-cmd-1", y: 176, text: "C:\\> hello world", animation: { effect: "fade", start: "onClick", duration: 140 } },
    { id: "term-out-1", y: 220, text: "Hello, world!", animation: { effect: "fade", start: "withPrevious", delay: 380, duration: 140 } },
    { id: "term-cmd-2", y: 276, text: "C:\\> draw --shapes 1024x768", animation: { effect: "fade", start: "onClick", duration: 140 } },
    { id: "term-out-2", y: 320, text: "drawing... done. 0 images used.", animation: { effect: "fade", start: "withPrevious", delay: 520, duration: 140 } },
    { id: "term-cmd-3", y: 376, text: "C:\\> open pixel-garden.px", animation: { effect: "fade", start: "onClick", duration: 140 } },
    { id: "term-out-3", y: 420, text: "[ok] 24 x 24 cells, all rectangles", animation: { effect: "fade", start: "withPrevious", delay: 380, duration: 140 } },
    { id: "term-prompt", y: 480, text: "C:\\>", animation: { effect: "fade", start: "onClick", duration: 140 } },
  ];

  return defineSlide({
    id: "terminal",
    transition: { effect: "fade" },
    background: theme.colors.teal,
    notes: [
      "PIXEL TERM. Click to type each command and print its response.",
      "The cat mascot is a 18×16 pixel grid of native rectangles.",
    ].join("\n"),
    children: [
      ...taskbar({ id: "term", open: "PIXEL TERM" }),
      pageMark({ id: "term-page", index: "07", color: theme.colors.white! }),
      ...win.nodes,
      ...entries.map((entry) => text({
        id: entry.id,
        frame: [lineX, entry.y, 640, 44],
        text: entry.text,
        textStyle: { base: theme.textStyles.terminal, color: entry.color ?? green },
        ...(entry.animation ? { animation: entry.animation } : {}),
      })),
      rect({
        id: "term-caret",
        frame: [lineX + 48, 492, 14, 24],
        style: { fill: green, stroke: "none" },
        animation: { effect: "appear", start: "withPrevious", delay: 160 },
      }),
      ...pixelArt({ id: "term-cat", rows: catRows(), palette: PIXEL_PALETTE, x: 716, y: 356, cell: 8 }),
      text({ id: "term-cat-caption", frame: [700, 492, 200, 24], text: "PIXEL.GARDEN", textStyle: { base: theme.textStyles.uiSmall, color: dim }, textAlign: "center" }),
      text({ id: "term-hint", frame: [client.x + 24, client.y + client.height - 36, 600, 24], text: "CLICK TO TYPE", textStyle: { base: theme.textStyles.uiSmall, color: dim } }),
    ],
  });
}

const mines: ReadonlyArray<readonly [number, number]> = [
  [0, 0], [0, 4], [1, 7], [2, 2], [3, 8], [4, 5], [5, 1], [6, 6], [7, 3], [8, 8],
];
const revealed: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [1, 5],
  [2, 0], [2, 1], [2, 3], [2, 4], [2, 5], [2, 6], [3, 0], [3, 1], [3, 2],
  [3, 3], [3, 4], [3, 5], [3, 6], [3, 7], [4, 0], [4, 1], [4, 2], [4, 3],
  [5, 0], [5, 2], [5, 3], [5, 5], [5, 6], [6, 0], [6, 1], [6, 2], [6, 3],
  [6, 4], [6, 5], [7, 0], [7, 1], [7, 2], [7, 4], [7, 5], [7, 6], [8, 0],
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 6], [8, 7],
];
const flags: ReadonlyArray<readonly [number, number]> = [[0, 4], [4, 5], [8, 8]];
const animatedReveals: ReadonlyArray<readonly [number, number]> = [[4, 4], [4, 6], [5, 4]];

function isMine(row: number, column: number): boolean {
  return mines.some(([r, c]) => r === row && c === column);
}

function neighborCount(row: number, column: number): number {
  let count = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      if (isMine(row + dr, column + dc)) count++;
    }
  }
  return count;
}

function hasCell(cells: ReadonlyArray<readonly [number, number]>, row: number, column: number): boolean {
  return cells.some(([r, c]) => r === row && c === column);
}

const numberColors: Record<number, ColorValue> = {
  1: "#3F6FD1",
  2: "#2F8F63",
  3: "#C4502F",
  4: "#5B3FA8",
  5: "#8D3A2A",
  6: "#2B7A78",
  7: "#17202A",
  8: "#8D8676",
};

export function puzzleSlide(): Slide {
  const win = pixelWindow({
    id: "puzzle",
    frame: [232, 92, 560, 548],
    title: "PIXEL PUZZLE",
    titleFill: theme.colors.blue!,
  });
  const boardX = 324;
  const boardY = 226;
  const cell = 40;
  const gap = 2;
  const step = cell + gap;
  const nodes: AuthorChild[] = [
    // header panel
    rect({ id: "puzzle-header-edge", frame: [324, 154, 376, 60], style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: "puzzle-header-face", frame: [327, 157, 370, 54], style: { fill: theme.colors.paperShade, stroke: "none" } }),
    text({ id: "puzzle-mines", frame: [342, 168, 100, 32], text: "010", textStyle: { base: theme.textStyles.ui, color: theme.colors.coralDark! } }),
    rect({ id: "puzzle-smiley-edge", frame: [490, 160, 44, 44], style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: "puzzle-smiley-face", frame: [493, 163, 38, 38], style: { fill: theme.colors.paper, stroke: "none" } }),
    ...pixelArt({ id: "puzzle-smiley", rows: smileyRows(), palette: PIXEL_PALETTE, x: 500, y: 170, cell: 2 }),
    text({ id: "puzzle-timer", frame: [584, 168, 100, 32], text: "042", textStyle: { base: theme.textStyles.ui, color: theme.colors.coralDark! }, textAlign: "right" }),
  ];

  for (let row = 0; row < 9; row++) {
    for (let column = 0; column < 9; column++) {
      const x = boardX + column * step;
      const y = boardY + row * step;
      const flag = hasCell(flags, row, column);
      const open = hasCell(revealed, row, column) || hasCell(animatedReveals, row, column);
      const animated = hasCell(animatedReveals, row, column);
      const tileId = `puzzle-cell-${row}-${column}`;
      if (open) {
        nodes.push(rect({ id: `${tileId}-face`, frame: [x, y, cell, cell], style: { fill: theme.colors.paperShade, stroke: { color: theme.colors.greyDark!, width: 1 } } }));
        const count = neighborCount(row, column);
        if (count > 0) {
          nodes.push(text({
            id: `${tileId}-num`,
            frame: [x, y + 5, cell, 30],
            text: String(count),
            textStyle: { base: theme.textStyles.ui, color: numberColors[count]! },
            textAlign: "center",
          }));
        }
        if (animated) {
          const order = animatedReveals.findIndex(([r, c]) => r === row && c === column);
          const animation: AnimationSpec = {
            effect: "disappear",
            start: order === 0 ? "onClick" : "withPrevious",
            delay: order * 180,
          };
          nodes.push(rect({
            id: `${tileId}-cover`,
            frame: [x, y, cell, cell],
            style: { fill: theme.colors.paper, stroke: { color: theme.colors.ink!, width: 2 } },
            animation,
          }));
          nodes.push(rect({ id: `${tileId}-cover-hi`, frame: [x + 2, y + 2, cell - 4, 4], style: { fill: theme.colors.white, stroke: "none" }, animation }));
        }
      } else {
        nodes.push(rect({ id: `${tileId}-edge`, frame: [x, y, cell, cell], style: { fill: theme.colors.ink, stroke: "none" } }));
        nodes.push(rect({ id: `${tileId}-face`, frame: [x + 2, y + 2, cell - 4, cell - 4], style: { fill: theme.colors.paper, stroke: "none" } }));
        nodes.push(rect({ id: `${tileId}-hi`, frame: [x + 2, y + 2, cell - 4, 4], style: { fill: theme.colors.white, stroke: "none" } }));
        nodes.push(rect({ id: `${tileId}-lo`, frame: [x + 2, y + cell - 6, cell - 4, 4], style: { fill: theme.colors.paperShade, stroke: "none" } }));
      }
      if (flag) {
        nodes.push(rect({ id: `${tileId}-pole`, frame: [x + 19, y + 10, 3, 22], style: { fill: theme.colors.ink, stroke: "none" } }));
        nodes.push(rect({ id: `${tileId}-flag-a`, frame: [x + 11, y + 10, 9, 4], style: { fill: theme.colors.coral, stroke: "none" } }));
        nodes.push(rect({ id: `${tileId}-flag-b`, frame: [x + 11, y + 15, 9, 4], style: { fill: theme.colors.coral, stroke: "none" } }));
        nodes.push(rect({ id: `${tileId}-flag-c`, frame: [x + 11, y + 20, 9, 4], style: { fill: theme.colors.coral, stroke: "none" } }));
        nodes.push(rect({ id: `${tileId}-foot`, frame: [x + 12, y + 32, 17, 3], style: { fill: theme.colors.ink, stroke: "none" } }));
      }
    }
  }

  return defineSlide({
    id: "puzzle",
    transition: { effect: "fade" },
    background: theme.colors.teal,
    notes: [
      "PIXEL PUZZLE — a minesweeper-style board. Click to reveal three safe tiles under the covers.",
      "The 10-mine layout is fixed in code; flags mark known mines.",
    ].join("\n"),
    children: [
      ...taskbar({ id: "puzzle", open: "PIXEL PUZZLE" }),
      pageMark({ id: "puzzle-page", index: "09", color: theme.colors.white! }),
      ...win.nodes,
      ...nodes,
      text({ id: "puzzle-status", frame: [324, 612, 376, 24], text: "CLICK TO REVEAL · 3 SAFE TILES", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.greyDark! } }),
      group({
        id: "puzzle-cursor",
        frame: [660, 420, 24, 36],
        children: pixelArt({ id: "puzzle-cursor-px", rows: [
          "#...........",
          "##..........",
          "#o#.........",
          "#oo#........",
          "#ooo#.......",
          "#oooo#......",
          "#ooooo#.....",
          "#oooooo#....",
          "#ooooooo#...",
          "#oooooooo#..",
          "#ooooo#####.",
          "#oo#oo#.....",
          "#o#.#oo#....",
          "##..#oo#....",
          "#....#oo#...",
          ".....#oo#...",
          "......#o#...",
          ".......#....",
        ], palette: PIXEL_PALETTE, x: 0, y: 0, cell: 2 }),
      }),
    ],
  });
}
