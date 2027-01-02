import { ellipse, group, line, rect, text, type AnimationSpec, type AuthorChild, type ColorValue } from "@faslide/sdk";
import theme from "../theme";
import { polyNode, rectNode, tickLine, triNode } from "./shapes";

const K = {
  ink: "#1F2420",
  cobalt: "#2F4BDE",
  coral: "#D9573F",
  coralLight: "#EDA38F",
  ochre: "#D9A441",
  sage: "#3E8E6E",
  violet: "#7A5AA6",
  white: "#FFFFFF",
  muted: "#5F6A66",
  line: "#CFD5D1",
  panel: "#FFFFFF",
} as const;

const OX = 56;
const OY = 176;

function num(id: string, x: number, y: number, width: number, value: string, color: ColorValue, size = 20): AuthorChild {
  return text({
    id,
    frame: [x, y, width, size + 10],
    text: value,
    textStyle: { fontFamily: theme.fonts.heading, fontSize: size, lineHeight: 1.05, color },
    textAlign: "center",
  });
}

function caption(id: string, x: number, y: number, width: number, value: string, align: "left" | "center" | "right" = "center"): AuthorChild {
  return text({
    id,
    frame: [x, y, width, 24],
    text: value,
    textStyle: theme.textStyles.caption,
    textAlign: align,
  });
}

export function oddNumbersDiagram(): AuthorChild[] {
  const x0 = OX + 80;
  const y0 = OY + 40;
  const cell = 40;
  const colors = [K.cobalt, K.coral, K.ochre, K.sage, K.violet];
  const textColors = [K.white, K.white, K.ink, K.white, K.white];
  const nodes: AuthorChild[] = [];
  for (let k = 1; k <= 5; k++) {
    const ringX = x0;
    const ringY = y0;
    const size = k * cell;
    const animation: AnimationSpec | undefined = k === 1
      ? undefined
      : k === 2
        ? { effect: "fade", start: "onClick", duration: 220 }
        : { effect: "fade", start: "withPrevious", delay: (k - 2) * 260, duration: 220 };
    const children: AuthorChild[] = [
      rect({ id: `odd-ring-${k}-bottom`, frame: [0, (k - 1) * cell, size, cell], style: { fill: colors[k - 1]!, stroke: "none" } }),
      ...(k > 1 ? [rect({ id: `odd-ring-${k}-side`, frame: [(k - 1) * cell, 0, cell, (k - 1) * cell], style: { fill: colors[k - 1]!, stroke: "none" } })] : []),
      text({
        id: `odd-ring-${k}-label`,
        frame: [0, (k - 1) * cell + 6, size, 28],
        text: String(2 * k - 1),
        textStyle: { fontFamily: theme.fonts.heading, fontSize: 22, lineHeight: 1.05, color: textColors[k - 1]! },
        textAlign: "center",
      }),
    ];
    nodes.push(group({
      id: `odd-ring-${k}`,
      frame: [ringX, ringY, size, size],
      ...(animation ? { animation } : {}),
      children,
    }));
  }
  nodes.push(tickLine("odd-dim", x0, y0 + 200 + 18, x0 + 200, y0 + 200 + 18, K.muted, 1.2));
  nodes.push(tickLine("odd-dim-a", x0, y0 + 200 + 12, x0, y0 + 200 + 24, K.muted, 1.2));
  nodes.push(tickLine("odd-dim-b", x0 + 200, y0 + 200 + 12, x0 + 200, y0 + 200 + 24, K.muted, 1.2));
  nodes.push(caption("odd-dim-label", x0, y0 + 200 + 24, 200, "n = 5"));
  nodes.push(caption("odd-note", x0 + 220, y0 + 36, 320, "每层比上一层多 2 块", "left"));
  return nodes;
}

export function arithmeticDiagram(): AuthorChild[] {
  const x0 = OX + 110;
  const y0 = OY + 60;
  const cell = 40;
  const nodes: AuthorChild[] = [];
  for (let row = 0; row < 6; row++) {
    nodes.push(rectNode(`arith-a-${row}`, x0, y0 + row * cell, (row + 1) * cell, cell, K.cobalt));
    nodes.push(num(`arith-a-num-${row}`, x0, y0 + row * cell + 6, (row + 1) * cell, String(row + 1), K.white, 18));
  }
  const complement: AuthorChild[] = [];
  for (let row = 0; row < 6; row++) {
    complement.push(rect({ id: `arith-b-${row}`, frame: [row * cell, row * cell, (6 - row) * cell, cell], style: { fill: K.coral, stroke: "none" } }));
    complement.push(text({
      id: `arith-b-num-${row}`,
      frame: [row * cell, row * cell + 6, (6 - row) * cell, 28],
      text: String(6 - row),
      textStyle: { fontFamily: theme.fonts.heading, fontSize: 18, lineHeight: 1.05, color: K.white },
      textAlign: "center",
    }));
  }
  nodes.push(group({
    id: "arith-complement",
    frame: [x0 + cell, y0, 6 * cell, 6 * cell],
    animation: { effect: "fade", start: "onClick", duration: 320 },
    children: complement,
  }));
  nodes.push(caption("arith-width", x0, y0 + 6 * cell + 14, 7 * cell, "n + 1 = 7"));
  nodes.push(caption("arith-height", x0 - 78, y0 + 3 * cell - 12, 64, "n = 6", "right"));
  nodes.push(caption("arith-note", x0 + 7 * cell + 18, y0 + 40, 100, "倒放一份", "left"));
  return nodes;
}

export function geometricSeriesDiagram(): AuthorChild[] {
  const x0 = OX + 200;
  const y0 = OY + 80;
  const nodes: AuthorChild[] = [
    rectNode("geo-half", x0, y0, 160, 320, K.cobalt),
    num("geo-half-label", x0, y0 + 148, 160, "1/2", K.white, 24),
  ];
  const pieces: { id: string; x: number; y: number; w: number; h: number; color: ColorValue; label: string; labelColor: ColorValue; size: number; animation: AnimationSpec }[] = [
    { id: "quarter", x: 160, y: 0, w: 160, h: 160, color: K.coral, label: "1/4", labelColor: K.white, size: 20, animation: { effect: "fade", start: "onClick", duration: 200 } },
    { id: "eighth", x: 240, y: 160, w: 80, h: 160, color: K.ochre, label: "1/8", labelColor: K.ink, size: 17, animation: { effect: "fade", start: "withPrevious", delay: 240, duration: 200 } },
    { id: "sixteenth", x: 160, y: 160, w: 80, h: 80, color: K.sage, label: "1/16", labelColor: K.white, size: 15, animation: { effect: "fade", start: "withPrevious", delay: 480, duration: 200 } },
    { id: "thirty-second", x: 200, y: 240, w: 40, h: 80, color: K.violet, label: "1/32", labelColor: K.white, size: 12, animation: { effect: "fade", start: "withPrevious", delay: 720, duration: 200 } },
    { id: "sixty-fourth", x: 160, y: 240, w: 40, h: 40, color: K.ink, label: "1/64", labelColor: K.white, size: 12, animation: { effect: "fade", start: "withPrevious", delay: 960, duration: 200 } },
  ];
  for (const piece of pieces) {
    nodes.push(group({
      id: `geo-${piece.id}`,
      frame: [x0 + piece.x, y0 + piece.y, piece.w, piece.h],
      animation: piece.animation,
      children: [
        rect({ id: `geo-${piece.id}-fill`, frame: [0, 0, piece.w, piece.h], style: { fill: piece.color, stroke: "none" } }),
        text({
          id: `geo-${piece.id}-label`,
          frame: [0, piece.h / 2 - 14, piece.w, piece.size + 10],
          text: piece.label,
          textStyle: { fontFamily: theme.fonts.heading, fontSize: piece.size, lineHeight: 1.05, color: piece.labelColor },
          textAlign: "center",
        }),
      ],
    }));
  }
  nodes.push(rectNode("geo-rest", x0 + 160, y0 + 280, 40, 40, K.panel, { stroke: { color: K.line, width: 1.5 } }));
  nodes.push(rect({ id: "geo-frame", frame: [x0, y0, 320, 320], style: { fill: "none", stroke: { color: K.ink, width: 2 } } }));
  nodes.push(caption("geo-note", x0 - 160, y0 + 330, 480, "每次取走剩下的一半：剩余的部分越来越小，却始终在正方形之内。"));
  return nodes;
}

export function differenceSquaresDiagram(): AuthorChild[] {
  const bx = OX + 10;
  const by = OY + 90;
  const nodes: AuthorChild[] = [
    // before
    rectNode("diff-before-cobalt", bx, by + 160, 280, 120, K.cobalt),
    rectNode("diff-before-coral", bx, by, 160, 160, K.coral),
    rect({ id: "diff-before-missing", frame: [bx + 160, by, 120, 120], style: { fill: K.panel, stroke: { color: K.muted, width: 1.5, dasharray: "6 5" } } }),
    caption("diff-before-missing-label", bx + 160, by + 44, 120, "b²"),
    text({ id: "diff-before-coral-label", frame: [bx, by + 68, 160, 24], text: "a − b = 4", textStyle: { fontFamily: theme.fonts.heading, fontSize: 17, lineHeight: 1.2, color: K.white }, textAlign: "center" }),
    text({ id: "diff-before-cobalt-label", frame: [bx, by + 208, 280, 24], text: "a = 7", textStyle: { fontFamily: theme.fonts.heading, fontSize: 17, lineHeight: 1.2, color: K.white }, textAlign: "center" }),
    caption("diff-before-a", bx, by - 28, 160, "a = 7", "left"),
    caption("diff-before-b", bx + 160, by - 28, 120, "b = 3"),
    // arrow
    line({ id: "diff-arrow", from: [OX + 298, OY + 230], to: [OX + 342, OY + 230], style: { stroke: { color: K.ink, width: 2 } }, endArrow: "triangle" }),
    caption("diff-arrow-label", OX + 288, OY + 198, 64, "move"),
  ];
  const ax = 350;
  const ay = 170;
  const after: AuthorChild[] = [
    rect({ id: "diff-after-cobalt", frame: [0, 0, 280, 160], style: { fill: K.cobalt, stroke: "none" } }),
    rect({ id: "diff-after-coral", frame: [280, 0, 120, 160], style: { fill: K.coral, stroke: "none" } }),
    text({ id: "diff-after-inside", frame: [0, 68, 280, 24], text: "a − b = 4", textStyle: { fontFamily: theme.fonts.heading, fontSize: 17, lineHeight: 1.2, color: K.white }, textAlign: "center" }),
    text({ id: "diff-after-a", frame: [0, 168, 280, 24], text: "a = 7", textStyle: { fontFamily: theme.fonts.heading, fontSize: 17, lineHeight: 1.2, color: K.muted }, textAlign: "center" }),
    text({ id: "diff-after-b", frame: [280, 168, 120, 24], text: "b = 3", textStyle: { fontFamily: theme.fonts.heading, fontSize: 17, lineHeight: 1.2, color: K.muted }, textAlign: "center" }),
    line({ id: "diff-after-dim", from: [0, 200], to: [400, 200], style: { stroke: { color: K.muted, width: 1.2 } } }),
    tickLine("diff-after-dim-a", 0, 194, 0, 206, K.muted, 1.2),
    tickLine("diff-after-dim-b", 400, 194, 400, 206, K.muted, 1.2),
    text({ id: "diff-after-total", frame: [0, 208, 400, 24], text: "a + b = 10", textStyle: { fontFamily: theme.fonts.heading, fontSize: 17, lineHeight: 1.2, color: K.muted }, textAlign: "center" }),
  ];
  nodes.push(group({
    id: "diff-after",
    frame: [OX + ax, OY + ay, 400, 240],
    animation: { effect: "fade", start: "onClick", duration: 320 },
    children: after,
  }));
  return nodes;
}

export function pythagorasDiagram(): AuthorChild[] {
  const lx = OX + 70;
  const rx = OX + 410;
  const y0 = OY + 80;
  const nodes: AuthorChild[] = [
    rect({ id: "pyth-left-frame", frame: [lx, y0, 280, 280], style: { fill: "none", stroke: { color: K.ink, width: 2 } } }),
    rectNode("pyth-a2", lx, y0, 120, 120, K.ochre),
    rectNode("pyth-b2", lx + 120, y0 + 120, 160, 160, K.sage),
    text({ id: "pyth-a2-label", frame: [lx, y0 + 48, 120, 24], text: "a² = 9", textStyle: { fontFamily: theme.fonts.heading, fontSize: 18, lineHeight: 1.2, color: K.ink }, textAlign: "center" }),
    text({ id: "pyth-b2-label", frame: [lx + 120, y0 + 188, 160, 24], text: "b² = 16", textStyle: { fontFamily: theme.fonts.heading, fontSize: 18, lineHeight: 1.2, color: K.white }, textAlign: "center" }),
    triNode("pyth-tri-1", [lx + 120, y0], [lx + 280, y0], [lx + 280, y0 + 120], K.coral),
    triNode("pyth-tri-2", [lx + 120, y0], [lx + 280, y0 + 120], [lx + 120, y0 + 120], K.coralLight),
    triNode("pyth-tri-3", [lx, y0 + 120], [lx + 120, y0 + 120], [lx + 120, y0 + 280], K.coral),
    triNode("pyth-tri-4", [lx, y0 + 120], [lx, y0 + 280], [lx + 120, y0 + 280], K.coralLight),
    caption("pyth-left-formula", lx, y0 + 288, 280, "a² + b² + 4T"),
    text({ id: "pyth-equals", frame: [OX + 360, OY + 190, 44, 52], text: "=", textStyle: { fontFamily: theme.fonts.heading, fontSize: 44, lineHeight: 1.0, color: K.ink }, textAlign: "center" }),
  ];
  const right: AuthorChild[] = [
    rect({ id: "pyth-right-frame", frame: [0, 0, 280, 280], style: { fill: "none", stroke: { color: K.ink, width: 2 } } }),
    polyNode("pyth-c2", [[120, 0], [280, 120], [160, 280], [0, 160]], K.cobalt),
    triNode("pyth-rtri-1", [0, 0], [120, 0], [0, 160], K.coral),
    triNode("pyth-rtri-2", [280, 0], [280, 120], [120, 0], K.coralLight),
    triNode("pyth-rtri-3", [280, 280], [160, 280], [280, 120], K.coral),
    triNode("pyth-rtri-4", [0, 280], [0, 160], [160, 280], K.coralLight),
    text({ id: "pyth-c2-label", frame: [72, 128, 140, 24], text: "c² = 25", textStyle: { fontFamily: theme.fonts.heading, fontSize: 18, lineHeight: 1.2, color: K.white }, textAlign: "center" }),
  ];
  nodes.push(group({
    id: "pyth-right",
    frame: [rx, y0, 280, 280],
    animation: { effect: "fade", start: "onClick", duration: 380 },
    children: right,
  }));
  nodes.push(text({ id: "pyth-side-a", frame: [rx + 36, y0 - 26, 48, 22], text: "a", textStyle: { fontFamily: theme.fonts.heading, fontSize: 18, fontStyle: "italic", lineHeight: 1.1, color: K.muted }, textAlign: "center" }));
  nodes.push(text({ id: "pyth-side-b", frame: [rx - 28, y0 + 60, 24, 22], text: "b", textStyle: { fontFamily: theme.fonts.heading, fontSize: 18, fontStyle: "italic", lineHeight: 1.1, color: K.muted }, textAlign: "center" }));
  nodes.push(text({ id: "pyth-side-c", frame: [rx + 186, y0 + 36, 24, 22], text: "c", textStyle: { fontFamily: theme.fonts.heading, fontSize: 18, fontStyle: "italic", lineHeight: 1.1, color: K.white }, textAlign: "center" }));
  nodes.push(caption("pyth-right-formula", rx, y0 + 288, 280, "c² + 4T"));
  return nodes;
}

export function circleAreaDiagram(): AuthorChild[] {
  const cx = OX + 170;
  const cy = OY + 130;
  const r = 90;
  const nodes: AuthorChild[] = [];
  for (let ring = 1; ring <= 10; ring++) {
    const radius = ring * 9;
    nodes.push(ellipse({
      id: `circle-ring-${ring}`,
      frame: [cx - radius, cy - radius, radius * 2, radius * 2],
      style: { fill: "none", stroke: { color: K.cobalt, width: ring === 10 ? 2 : 1.4, opacity: 0.35 + ring * 0.045 } },
    }));
  }
  nodes.push(ellipse({ id: "circle-center", frame: [cx - 3, cy - 3, 6, 6], style: { fill: K.ink, stroke: "none" } }));
  nodes.push(line({ id: "circle-radius", from: [cx, cy], to: [cx + r, cy], style: { stroke: { color: K.coral, width: 2.4 } } }));
  nodes.push(text({ id: "circle-radius-label", frame: [cx + 32, cy - 32, 30, 26], text: "r", textStyle: { fontFamily: theme.fonts.heading, fontSize: 21, fontStyle: "italic", lineHeight: 1.1, color: K.coral }, textAlign: "center" }));
  nodes.push(line({ id: "circle-arrow", from: [OX + 286, OY + 130], to: [OX + 332, OY + 130], style: { stroke: { color: K.ink, width: 1.6 } }, endArrow: "triangle" }));
  nodes.push(text({ id: "circle-arrow-label", frame: [OX + 264, OY + 96, 128, 20], text: "UNROLL / 展开", textStyle: { base: theme.textStyles.label, fontSize: 10, letterSpacing: 1.2 }, textAlign: "center" }));

  const base = 2 * Math.PI * r;
  const barHeight = 9;
  const startX = OX + 120;
  const bottomY = OY + 440;
  for (let index = 0; index < 10; index++) {
    const width = (base * (10 - index)) / 10;
    nodes.push(rect({
      id: `circle-bar-${index}`,
      frame: [startX, bottomY - (index + 1) * barHeight, width, barHeight],
      style: { fill: K.cobalt, stroke: "none" },
      opacity: 0.96 - index * 0.055,
      animation: index === 0
        ? { effect: "fade", start: "onClick", duration: 140 }
        : { effect: "fade", start: "withPrevious", delay: index * 85, duration: 140 },
    }));
  }
  nodes.push(line({
    id: "circle-hypotenuse",
    from: [startX + base, bottomY],
    to: [startX + base / 10, bottomY - 10 * barHeight],
    style: { stroke: { color: K.ink, width: 1.2, dasharray: "5 5" } },
  }));
  nodes.push(caption("circle-base-label", startX, bottomY + 10, base, "2πr"));
  nodes.push(text({ id: "circle-height-label", frame: [startX + base + 10, bottomY - 66, 36, 26], text: "r", textStyle: { fontFamily: theme.fonts.heading, fontSize: 20, fontStyle: "italic", lineHeight: 1.1, color: K.ink } }));
  return nodes;
}
