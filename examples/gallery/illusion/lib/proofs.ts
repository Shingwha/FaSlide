import { ellipse, line, path, rect, text, type AuthorChild } from "@faslide/sdk";
import theme from "../theme";
import { polygon, type Pt } from "./geo";
import {
  CHECKER_DARK,
  CONTRAST_GREY,
  kanizsaNodes,
  penrosePiece,
} from "./illusions";

export const PROOF = { width: 504, height: 156 };

export function penroseProof(id: string): AuthorChild[] {
  return [
    ...penrosePiece(`${id}-piece-a`, 0, 106, 78, 120, theme.colors.yellow!),
    ...penrosePiece(`${id}-piece-b`, 1, 252, 78, 120, theme.colors.red!),
    ...penrosePiece(`${id}-piece-c`, 2, 398, 78, 120, theme.colors.blue!),
  ];
}

export function mullerProof(id: string): AuthorChild[] {
  const x0 = 112;
  const x1 = 392;
  const fin = 40;
  const angle = (32 * Math.PI) / 180;
  const dx = fin * Math.cos(angle);
  const dy = fin * Math.sin(angle);
  const stroke = { color: theme.colors.ink!, width: 4, linecap: "round" as const };
  const row = (key: string, y: number, inward: boolean): AuthorChild[] => {
    const lx = inward ? x0 + dx : x0 - dx;
    const rx = inward ? x1 - dx : x1 + dx;
    return [
      line({ id: `${id}-${key}-shaft`, from: [x0, y], to: [x1, y], style: { stroke } }),
      line({ id: `${id}-${key}-l1`, from: [x0, y], to: [lx, y - dy], style: { stroke } }),
      line({ id: `${id}-${key}-l2`, from: [x0, y], to: [lx, y + dy], style: { stroke } }),
      line({ id: `${id}-${key}-r1`, from: [x1, y], to: [rx, y - dy], style: { stroke } }),
      line({ id: `${id}-${key}-r2`, from: [x1, y], to: [rx, y + dy], style: { stroke } }),
    ];
  };
  return [
    ...row("top", 42, true),
    ...row("bottom", 112, false),
    rect({ id: `${id}-guide-l`, frame: [x0 - 1.5, 18, 3, 120], style: { fill: theme.colors.red!, stroke: "none" } }),
    rect({ id: `${id}-guide-r`, frame: [x1 - 1.5, 18, 3, 120], style: { fill: theme.colors.red!, stroke: "none" } }),
  ];
}

export function ebbinghausProof(id: string): AuthorChild[] {
  const r = 34;
  const centers = [162, 342];
  const nodes: AuthorChild[] = [];
  centers.forEach((x, index) => {
    nodes.push(ellipse({ id: `${id}-disc-${index}`, frame: [x - r, 78 - r, r * 2, r * 2], style: { fill: theme.colors.red!, stroke: { color: theme.colors.ink!, width: 2.5 } } }));
    nodes.push(line({ id: `${id}-dim-${index}`, from: [x, 78 - r], to: [x, 78 + r], style: { stroke: { color: theme.colors.blue!, width: 2.5 } } }));
    nodes.push(line({ id: `${id}-tick-top-${index}`, from: [x - 14, 78 - r], to: [x + 14, 78 - r], style: { stroke: { color: theme.colors.blue!, width: 2.5 } } }));
    nodes.push(line({ id: `${id}-tick-bottom-${index}`, from: [x - 14, 78 + r], to: [x + 14, 78 + r], style: { stroke: { color: theme.colors.blue!, width: 2.5 } } }));
  });
  nodes.push(line({ id: `${id}-link`, from: [centers[0]! + 24, 78], to: [centers[1]! - 24, 78], style: { stroke: { color: theme.colors.blue!, width: 2, dasharray: "6 5" } } }));
  return nodes;
}

export function cafeProof(id: string): AuthorChild[] {
  // Mini wall: a compact café wall around the proof centre.
  const nodes: AuthorChild[] = [path({
    id: `${id}-panel`,
    frame: [78, 10, 348, 136],
    viewBox: { width: 348, height: 136 },
    commands: polygon([[0, 0], [348, 0], [348, 136], [0, 136]]),
    style: { fill: theme.colors.grey!, stroke: "none" },
  })];
  const tiles = 5;
  const tileW = 52;
  const tileH = 24;
  const gap = 6;
  const pitchX = tileW + gap;
  const pitchY = tileH + gap;
  const rowWidth = tiles * pitchX - gap;
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 === 1 ? pitchX / 2 : 0;
    const rowLeft = 252 - rowWidth / 2 + offset;
    const y = 20 + row * pitchY;
    for (let col = 0; col < tiles; col++) {
      nodes.push(rect({
        id: `${id}-tile-${row}-${col}`,
        frame: [rowLeft + col * pitchX, y, tileW, tileH],
        style: { fill: (row + col) % 2 === 0 ? theme.colors.ink! : "#FBFDFC", stroke: "none" },
      }));
    }
  }
  for (let row = 0; row < 4; row++) {
    const y = 20 + row * pitchY + tileH + gap / 2;
    nodes.push(rect({ id: `${id}-guide-${row}`, frame: [88, y - 1.25, 328, 2.5], style: { fill: theme.colors.red!, stroke: "none" } }));
  }
  return nodes;
}

export function kanizsaProof(id: string): AuthorChild[] {
  const cx = 146;
  const cy = 78;
  const scale = 0.205;
  const R = 250 * scale;
  const nodes: AuthorChild[] = [...kanizsaNodes(`${id}-mini`, cx, cy, scale)];
  const triangle: Pt[] = [-90, 30, 150].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [cx + Math.cos(a) * R, cy + Math.sin(a) * R];
  });
  nodes.push(path({
    id: `${id}-ghost`,
    frame: [0, 0, 504, 156],
    viewBox: { width: 504, height: 156 },
    commands: polygon(triangle),
    style: { fill: "none", stroke: { color: theme.colors.red!, width: 2.5, dasharray: "6 4" } },
  }));
  nodes.push(text({ id: `${id}-note-1`, frame: [268, 56, 236, 22], text: "红色虚线：并不存在的三角形", textStyle: theme.textStyles.proofCaption }));
  nodes.push(text({ id: `${id}-note-2`, frame: [268, 82, 236, 22], text: "实际只画了 3 个缺角圆 + 3 个 V", textStyle: theme.textStyles.proofCaption }));
  return nodes;
}

export function checkerProof(id: string): AuthorChild[] {
  const nodes: AuthorChild[] = [
    rect({ id: `${id}-swatch-a`, frame: [166, 28, 84, 84], style: { fill: CHECKER_DARK, stroke: "none" } }),
    rect({ id: `${id}-swatch-b`, frame: [266, 28, 84, 84], style: { fill: CHECKER_DARK, stroke: "none" } }),
    text({ id: `${id}-label-a`, frame: [166, 28, 84, 84], text: "A", textStyle: { fontFamily: theme.fonts.display, fontSize: 38, fontWeight: "bold", color: theme.colors.paper! }, textAlign: "center", verticalAnchor: "middle" }),
    text({ id: `${id}-label-b`, frame: [266, 28, 84, 84], text: "B", textStyle: { fontFamily: theme.fonts.display, fontSize: 38, fontWeight: "bold", color: theme.colors.paper! }, textAlign: "center", verticalAnchor: "middle" }),
    text({ id: `${id}-equals`, frame: [250, 28, 16, 84], text: "=", textStyle: { fontFamily: theme.fonts.label, fontSize: 28, color: theme.colors.muted! }, textAlign: "center", verticalAnchor: "middle" }),
  ];
  return nodes;
}

export function contrastProof(id: string): AuthorChild[] {
  return [
    rect({ id: `${id}-swatch-a`, frame: [150, 34, 100, 88], style: { fill: CONTRAST_GREY, stroke: { color: theme.colors.ink!, width: 2 } } }),
    rect({ id: `${id}-swatch-b`, frame: [254, 34, 100, 88], style: { fill: CONTRAST_GREY, stroke: { color: theme.colors.ink!, width: 2 } } }),
    text({ id: `${id}-equals`, frame: [244, 34, 20, 88], text: "=", textStyle: { fontFamily: theme.fonts.label, fontSize: 28, color: theme.colors.muted! }, textAlign: "center", verticalAnchor: "middle" }),
  ];
}

export function zollnerProof(id: string): AuthorChild[] {
  const x0 = 112;
  const x1 = 392;
  const nodes: AuthorChild[] = [];
  for (let row = 0; row < 3; row++) {
    const y = 44 + row * 34;
    nodes.push(line({ id: `${id}-long-${row}`, from: [x0, y], to: [x1, y], style: { stroke: { color: theme.colors.ink!, width: 4, linecap: "round" } } }));
    const sign = row % 2 === 0 ? 1 : -1;
    const dx = 12 * Math.sin((35 * Math.PI) / 180) * sign;
    const dy = 12 * Math.cos((35 * Math.PI) / 180);
    for (let index = 0; index < 10; index++) {
      const x = x0 + 18 + index * 28;
      nodes.push(line({ id: `${id}-hatch-${row}-${index}`, from: [x - dx, y - dy], to: [x + dx, y + dy], style: { stroke: { color: theme.colors.red!, width: 2.4, linecap: "round" } } }));
    }
  }
  nodes.push(rect({ id: `${id}-guide-l`, frame: [x0 - 1.5, 24, 3, 108], style: { fill: theme.colors.blue!, stroke: "none" } }));
  nodes.push(rect({ id: `${id}-guide-r`, frame: [x1 - 1.5, 24, 3, 108], style: { fill: theme.colors.blue!, stroke: "none" } }));
  return nodes;
}

export function hermannProof(id: string): AuthorChild[] {
  const nodes: AuthorChild[] = [
    rect({ id: `${id}-sq-tl`, frame: [64, 10, 80, 48], style: { fill: theme.colors.ink!, stroke: "none" } }),
    rect({ id: `${id}-sq-tr`, frame: [184, 10, 80, 48], style: { fill: theme.colors.ink!, stroke: "none" } }),
    rect({ id: `${id}-sq-bl`, frame: [64, 98, 80, 48], style: { fill: theme.colors.ink!, stroke: "none" } }),
    rect({ id: `${id}-sq-br`, frame: [184, 98, 80, 48], style: { fill: theme.colors.ink!, stroke: "none" } }),
    ellipse({ id: `${id}-ring`, frame: [147, 61, 34, 34], style: { fill: "none", stroke: { color: theme.colors.red!, width: 2.5, dasharray: "5 4" } } }),
    text({ id: `${id}-note-1`, frame: [300, 46, 204, 22], text: "放大看：交叉点只有纸色", textStyle: { base: theme.textStyles.proofCaption, color: theme.colors.inkSoft! } }),
    text({ id: `${id}-note-2`, frame: [300, 74, 204, 22], text: "灰点只出现在余光里", textStyle: theme.textStyles.proofCaption }),
  ];
  return nodes;
}
