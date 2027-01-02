import { ellipse, line, path, rect, text, type AuthorChild, type ColorValue, type PathCommand } from "@faslide/sdk";
import theme from "../theme";
import { mixHex, pie, polygon, type Pt } from "./geo";

export interface DiagramBox {
  cx: number;
  cy: number;
}

/* ------------------------------------------------------------------ */
/* 01 — Penrose triangle: three congruent chevron beams, 120° apart.  */
/* ------------------------------------------------------------------ */

const PENROSE_PIECES: readonly (readonly Pt[])[] = [
  // top-right beam
  [[-0.0889, -0.4994], [0.3010, 0.1942], [-0.1323, 0.1944], [-0.2155, 0.3430], [0.5516, 0.3431], [0.0837, -0.5]],
  // left beam
  [[-0.0889, -0.4995], [-0.5516, 0.3430], [-0.4668, 0.4957], [-0.0828, -0.2002], [0.1315, 0.1944], [0.3013, 0.1944]],
  // bottom beam
  [[-0.0827, -0.2001], [0.0019, -0.0442], [-0.2157, 0.3431], [0.5518, 0.3435], [0.4709, 0.5], [-0.4668, 0.4957]],
];
const PENROSE_COLORS = [theme.colors.yellow!, theme.colors.red!, theme.colors.blue!];
const PENROSE_BOX = { halfWidth: 0.5516, halfHeight: 0.5 };

export function penroseNodes(id: string, cx: number, cy: number, size: number, colors: readonly ColorValue[] = PENROSE_COLORS): AuthorChild[] {
  const frame: [number, number, number, number] = [cx - PENROSE_BOX.halfWidth * size, cy - PENROSE_BOX.halfHeight * size, PENROSE_BOX.halfWidth * 2 * size, size];
  return PENROSE_PIECES.map((piece, index) =>
    path({
      id: `${id}-beam-${index}`,
      frame,
      viewBox: { width: PENROSE_BOX.halfWidth * 2 * size, height: size },
      commands: polygon(piece.map(([x, y]) => [(x + PENROSE_BOX.halfWidth) * size, (y + 0.5) * size] as Pt)),
      style: { fill: colors[index] ?? PENROSE_COLORS[index]!, stroke: { color: theme.colors.ink!, width: Math.max(2.5, size * 0.006) } },
    }),
  );
}

export function penrosePiece(id: string, index: number, cx: number, cy: number, size: number, color: ColorValue): AuthorChild[] {
  const piece = PENROSE_PIECES[index]!;
  const frame: [number, number, number, number] = [cx - PENROSE_BOX.halfWidth * size, cy - PENROSE_BOX.halfHeight * size, PENROSE_BOX.halfWidth * 2 * size, size];
  return [path({
    id,
    frame,
    viewBox: { width: PENROSE_BOX.halfWidth * 2 * size, height: size },
    commands: polygon(piece.map(([x, y]) => [(x + PENROSE_BOX.halfWidth) * size, (y + 0.5) * size] as Pt)),
    style: { fill: color, stroke: { color: theme.colors.ink!, width: Math.max(2, size * 0.018) } },
  })];
}

/* ------------------------------------------------------------------ */
/* 02 — Müller-Lyer: two identical shafts, opposing fins.             */
/* ------------------------------------------------------------------ */

export function mullerLyerNodes(id: string, cx: number, cy: number): AuthorChild[] {
  const shaft = 460;
  const fin = 70;
  const angle = (32 * Math.PI) / 180;
  const dx = fin * Math.cos(angle);
  const dy = fin * Math.sin(angle);
  const x0 = cx - shaft / 2;
  const x1 = cx + shaft / 2;
  const yTop = cy - 128;
  const yBottom = cy + 128;
  const stroke = { color: theme.colors.ink!, width: 6, linecap: "round" as const };
  const finNodes = (row: "top" | "bottom", y: number): AuthorChild[] => {
    const inward = row === "top";
    const lx = inward ? x0 + dx : x0 - dx;
    const rx = inward ? x1 - dx : x1 + dx;
    return [
      line({ id: `${id}-${row}-fin-l1`, from: [x0, y], to: [lx, y - dy], style: { stroke } }),
      line({ id: `${id}-${row}-fin-l2`, from: [x0, y], to: [lx, y + dy], style: { stroke } }),
      line({ id: `${id}-${row}-fin-r1`, from: [x1, y], to: [rx, y - dy], style: { stroke } }),
      line({ id: `${id}-${row}-fin-r2`, from: [x1, y], to: [rx, y + dy], style: { stroke } }),
    ];
  };
  return [
    line({ id: `${id}-shaft-a`, from: [x0, yTop], to: [x1, yTop], style: { stroke } }),
    ...finNodes("top", yTop),
    line({ id: `${id}-shaft-b`, from: [x0, yBottom], to: [x1, yBottom], style: { stroke } }),
    ...finNodes("bottom", yBottom),
    text({ id: `${id}-label-a`, frame: [x0 - 146, yTop - 26, 76, 52], text: "A", textStyle: { base: theme.textStyles.plateLatin, fontSize: 36 }, textAlign: "right" }),
    text({ id: `${id}-label-b`, frame: [x0 - 146, yBottom - 26, 76, 52], text: "B", textStyle: { base: theme.textStyles.plateLatin, fontSize: 36 }, textAlign: "right" }),
  ];
}

/* ------------------------------------------------------------------ */
/* 03 — Ebbinghaus: two equal discs, different neighbours.            */
/* ------------------------------------------------------------------ */

export function ebbinghausNodes(id: string, cx: number, cy: number): AuthorChild[] {
  const core = 58;
  const clusters: { key: string; x: number; count: number; radius: number; ring: number }[] = [
    { key: "big", x: cx - 268, count: 6, radius: 64, ring: 132 },
    { key: "small", x: cx + 268, count: 8, radius: 27, ring: 88 },
  ];
  const nodes: AuthorChild[] = [];
  for (const cluster of clusters) {
    for (let index = 0; index < cluster.count; index++) {
      const angle = (index / cluster.count) * Math.PI * 2 + (cluster.count === 6 ? Math.PI / 6 : 0);
      const x = cluster.x + Math.cos(angle) * cluster.ring;
      const y = cy + Math.sin(angle) * cluster.ring;
      nodes.push(ellipse({
        id: `${id}-${cluster.key}-satellite-${index}`,
        frame: [x - cluster.radius, y - cluster.radius, cluster.radius * 2, cluster.radius * 2],
        style: { fill: theme.colors.ink!, stroke: "none" },
      }));
    }
    nodes.push(ellipse({
      id: `${id}-${cluster.key}-core`,
      frame: [cluster.x - core, cy - core, core * 2, core * 2],
      style: { fill: theme.colors.red!, stroke: { color: theme.colors.ink!, width: 3 } },
    }));
  }
  return nodes;
}

/* ------------------------------------------------------------------ */
/* 04 — Café Wall: staggered black/white tiles with grey mortar.      */
/* ------------------------------------------------------------------ */

export function cafeWallNodes(id: string, cx: number, cy: number): AuthorChild[] {
  const rows = 8;
  const tiles = 7;
  const tileW = 116;
  const tileH = 56;
  const gap = 12;
  const pitchX = tileW + gap;
  const pitchY = tileH + gap;
  const rowWidth = tiles * pitchX - gap;
  const panelW = rowWidth + 64 + 2 * gap;
  const panelH = rows * pitchY - gap + 2 * gap;
  const panelLeft = cx - rowWidth / 2 - 32 - gap;
  const top = cy - panelH / 2;
  const nodes: AuthorChild[] = [
    rect({ id: `${id}-mortar`, frame: [panelLeft, top, panelW, panelH], style: { fill: theme.colors.grey!, stroke: "none" } }),
  ];
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 1 ? pitchX / 2 : 0;
    const rowLeft = cx - rowWidth / 2 - 32 + offset;
    const y = top + gap + row * pitchY;
    for (let col = 0; col < tiles; col++) {
      const fill = (row + col) % 2 === 0 ? theme.colors.ink! : "#FBFDFC";
      nodes.push(rect({
        id: `${id}-tile-${row}-${col}`,
        frame: [rowLeft + col * pitchX, y, tileW, tileH],
        style: { fill, stroke: "none" },
      }));
    }
  }
  return nodes;
}

/* ------------------------------------------------------------------ */
/* 05 — Kanizsa triangle: three pac-men and three corner chevrons.    */
/* ------------------------------------------------------------------ */

function shiftCommand(command: PathCommand, dx: number, dy: number): PathCommand {
  if (command.type === "Z") return command;
  if (command.type === "C") return { ...command, c1x: command.c1x - dx, c1y: command.c1y - dy, c2x: command.c2x - dx, c2y: command.c2y - dy, x: command.x - dx, y: command.y - dy };
  if (command.type === "Q") return { ...command, cx: command.cx - dx, cy: command.cy - dy, x: command.x - dx, y: command.y - dy };
  return { ...command, x: command.x - dx, y: command.y - dy };
}

export function kanizsaNodes(id: string, cx: number, cy: number, scale = 1, ink = theme.colors.ink!): AuthorChild[] {
  const R = 250 * scale;
  const r = 92 * scale;
  const rc = 178 * scale;
  const arm = 64 * scale;
  const nodes: AuthorChild[] = [];
  const pacAngles = [-90, 30, 150].map((deg) => (deg * Math.PI) / 180);
  pacAngles.forEach((angle, index) => {
    const px = cx + Math.cos(angle) * R;
    const py = cy + Math.sin(angle) * R;
    const mouth = angle + Math.PI;
    const commands = pie(px, py, r, mouth + Math.PI / 6, mouth - Math.PI / 6 + Math.PI * 2);
    const originX = cx - (R + r);
    const originY = cy - (R + r);
    nodes.push(path({
      id: `${id}-pac-${index}`,
      frame: [originX, originY, (R + r) * 2, (R + r) * 2],
      viewBox: { width: (R + r) * 2, height: (R + r) * 2 },
      commands: commands.map((command) => shiftCommand(command, originX, originY)),
      style: { fill: ink, stroke: "none" },
    }));
  });
  const cornerAngles = [90, 210, 330].map((deg) => (deg * Math.PI) / 180);
  cornerAngles.forEach((angle, index) => {
    const corner: Pt = [cx + Math.cos(angle) * rc, cy + Math.sin(angle) * rc];
    const ends: Pt[] = [angle + (Math.PI * 2) / 3, angle - (Math.PI * 2) / 3].map((other) => {
      const target: Pt = [cx + Math.cos(other) * rc, cy + Math.sin(other) * rc];
      const len = Math.hypot(target[0] - corner[0], target[1] - corner[1]);
      return [corner[0] + ((target[0] - corner[0]) / len) * arm, corner[1] + ((target[1] - corner[1]) / len) * arm];
    });
    const originX = cx - R;
    const originY = cy - R;
    nodes.push(path({
      id: `${id}-chevron-${index}`,
      frame: [originX, originY, R * 2, R * 2],
      viewBox: { width: R * 2, height: R * 2 },
      commands: [
        { type: "M", x: ends[0]![0] - originX, y: ends[0]![1] - originY },
        { type: "L", x: corner[0] - originX, y: corner[1] - originY },
        { type: "L", x: ends[1]![0] - originX, y: ends[1]![1] - originY },
      ],
      style: { fill: "none", stroke: { color: ink, width: 8 * scale, linejoin: "miter" } },
    }));
  });
  return nodes;
}

/* ------------------------------------------------------------------ */
/* 06 — Checker shadow: A and B share one exact fill.                 */
/* ------------------------------------------------------------------ */

export const CHECKER = { light: "#F2F6F4", shade: 0.557, cells: 6, cell: 92 };
export const CHECKER_DARK = mixHex(CHECKER.light, "#000000", CHECKER.shade);

export function checkerShadowNodes(id: string, cx: number, cy: number): AuthorChild[] {
  const { light, shade, cells, cell } = CHECKER;
  const size = cells * cell;
  const left = cx - size / 2;
  const top = cy - size / 2;
  const nodes: AuthorChild[] = [];
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      const base = (row + col) % 2 === 0 ? light : CHECKER_DARK;
      const factor = Math.min(1, Math.max(0, (row + col - 5) / 3)) * shade;
      const fill = mixHex(base, "#000000", factor);
      nodes.push(rect({
        id: `${id}-cell-${row}-${col}`,
        frame: [left + col * cell, top + row * cell, cell, cell],
        style: { fill, stroke: "none" },
      }));
    }
  }
  nodes.push(rect({ id: `${id}-border`, frame: [left - 3, top - 3, size + 6, size + 6], style: { fill: "none", stroke: { color: theme.colors.ink!, width: 3 } } }));
  const mark = (key: string, row: number, col: number): AuthorChild[] => [
    text({
      id: `${id}-mark-${key}`,
      frame: [left + col * cell, top + row * cell, cell, cell],
      text: key,
      textStyle: { fontFamily: theme.fonts.display, fontSize: 46, fontWeight: "bold", color: theme.colors.paper! },
      textAlign: "center",
      verticalAnchor: "middle",
    }),
  ];
  nodes.push(...mark("A", 2, 1), ...mark("B", 4, 4));
  return nodes;
}

/* ------------------------------------------------------------------ */
/* 07 — Simultaneous contrast: one grey bar, two grounds.             */
/* ------------------------------------------------------------------ */

export const CONTRAST_GREY = "#8A8A85";

export function contrastNodes(id: string, cx: number, cy: number): AuthorChild[] {
  const w = 440;
  const h = 500;
  const top = cy - h / 2;
  return [
    rect({ id: `${id}-ground-dark`, frame: [cx - w, top, w, h], style: { fill: "#141414", stroke: { color: theme.colors.ink!, width: 2.5 } } }),
    rect({ id: `${id}-ground-light`, frame: [cx, top, w, h], style: { fill: "#F6FAF9", stroke: { color: theme.colors.ink!, width: 2.5 } } }),
    rect({ id: `${id}-bar`, frame: [cx - w, cy - 48, w * 2, 96], style: { fill: CONTRAST_GREY, stroke: "none" } }),
    text({ id: `${id}-label-dark`, frame: [cx - w, top + h + 20, w, 20], text: "DARK GROUND / 深底", textStyle: theme.textStyles.labelMutedCjk }),
    text({ id: `${id}-label-light`, frame: [cx, top + h + 20, w, 20], text: "LIGHT GROUND / 浅底", textStyle: theme.textStyles.labelMutedCjk, textAlign: "right" }),
  ];
}

/* ------------------------------------------------------------------ */
/* 08 — Zöllner: parallel lines crossed by alternating hatches.       */
/* ------------------------------------------------------------------ */

export function zollnerNodes(id: string, cx: number, cy: number): AuthorChild[] {
  const half = 390;
  const hatchHalf = 23;
  const tilt = (35 * Math.PI) / 180;
  const nodes: AuthorChild[] = [];
  for (let row = 0; row < 4; row++) {
    const y = cy - 165 + row * 110;
    nodes.push(line({ id: `${id}-long-${row}`, from: [cx - half, y], to: [cx + half, y], style: { stroke: { color: theme.colors.ink!, width: 5.5, linecap: "round" } } }));
    const sign = row % 2 === 0 ? 1 : -1;
    const dx = hatchHalf * Math.sin(tilt) * sign;
    const dy = hatchHalf * Math.cos(tilt);
    for (let index = 0; index < 17; index++) {
      const x = cx - 370 + index * 44 + (row % 2 === 1 ? 22 : 0);
      if (x > cx + half - 24) continue;
      nodes.push(line({
        id: `${id}-hatch-${row}-${index}`,
        from: [x - dx, y - dy],
        to: [x + dx, y + dy],
        style: { stroke: { color: theme.colors.red!, width: 3.2, linecap: "round" } },
      }));
    }
  }
  return nodes;
}

/* ------------------------------------------------------------------ */
/* 09 — Hermann grid: ghost dots that live only in peripheral vision. */
/* ------------------------------------------------------------------ */

export function hermannGridNodes(id: string, cx: number, cy: number, size = 76, gap = 16, cells = 7): AuthorChild[] {
  const pitch = size + gap;
  const span = cells * pitch - gap;
  const left = cx - span / 2;
  const top = cy - span / 2;
  const nodes: AuthorChild[] = [];
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      nodes.push(rect({
        id: `${id}-sq-${row}-${col}`,
        frame: [left + col * pitch, top + row * pitch, size, size],
        style: { fill: theme.colors.ink!, stroke: "none" },
      }));
    }
  }
  return nodes;
}
