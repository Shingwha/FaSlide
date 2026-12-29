import { ellipse, group, path, rect, type AuthorChild, type AuthorChildren, type AuthorNode, type ColorValue } from "@faslide/sdk";
import { rng, round1, semicircle, segment, waveLine } from "../lib/geometry";
import { theme } from "../theme";

const C = theme.colors;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function starField({
  id,
  x,
  y,
  w,
  h,
  count,
  seed,
  maxSize = 3.6,
}: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  count: number;
  seed: number;
  maxSize?: number;
}): AuthorNode[] {
  const rand = rng(seed);
  return Array.from({ length: count }, (_, index) => {
    const size = round1(1.6 + rand() * (maxSize - 1.6));
    const sx = round1(x + rand() * (w - size));
    const sy = round1(y + rand() * (h - size));
    const gold = rand() < 0.35;
    const opacity = round2(0.3 + rand() * 0.65);
    return ellipse({
      id: `${id}-star-${index}`,
      frame: [sx, sy, size, size],
      style: { fill: { color: gold ? C.goldLight! : C.onDark!, opacity }, stroke: "none" },
    });
  });
}

interface RailPanelOptions {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  horizonY: number;
  sunX: number;
  sunR: number;
  fill: ColorValue;
  sunColor: ColorValue;
  frameColor: ColorValue;
  frameOpacity?: number;
  stars: number;
  seed: number;
  rails?: boolean;
}

/** A native "sleeper sunrise" poster: stars, sun semicircle, rings, reflections, rails. */
function railPanel(options: RailPanelOptions): AuthorNode {
  const { id, x, y, w, h, horizonY, sunX, sunR, fill, sunColor, frameColor, frameOpacity = 0.5, stars, seed, rails } = options;
  const children: AuthorChildren[] = [
    rect({ id: `${id}-bg`, frame: [0, 0, w, h], style: { fill, stroke: "none" } }),
    ...starField({ id, x: 18, y: 20, w: w - 36, h: Math.max(40, horizonY - 80), count: stars, seed }),
    path({
      id: `${id}-ring-2`,
      frame: [0, 0, w, h],
      viewBox: { width: w, height: h },
      commands: semicircle(sunX, horizonY, sunR + 54),
      style: { fill: "none", stroke: { color: sunColor, width: 1, opacity: 0.28 } },
    }),
    path({
      id: `${id}-ring-1`,
      frame: [0, 0, w, h],
      viewBox: { width: w, height: h },
      commands: semicircle(sunX, horizonY, sunR + 26),
      style: { fill: "none", stroke: { color: sunColor, width: 1, opacity: 0.5 } },
    }),
    path({
      id: `${id}-sun`,
      frame: [0, 0, w, h],
      viewBox: { width: w, height: h },
      commands: semicircle(sunX, horizonY, sunR),
      style: { fill: sunColor, stroke: "none" },
    }),
    rect({ id: `${id}-horizon`, frame: [0, horizonY, w, 1.2], style: { fill: { color: sunColor, opacity: 0.8 }, stroke: "none" } }),
  ];

  const reflectionWidths = [1.7, 1.35, 1.05, 0.78, 0.52];
  reflectionWidths.forEach((factor, index) => {
    const rw = round1(sunR * factor);
    children.push(
      rect({
        id: `${id}-refl-${index}`,
        frame: [round1(sunX - rw / 2), horizonY + 16 + index * 17, rw, 2],
        style: { fill: { color: sunColor, opacity: round2(0.55 - index * 0.09) }, stroke: "none" },
      }),
    );
  });

  if (rails) {
    const top = horizonY + 6;
    const railBottom = h - 72;
    const bottomHalf = w * 0.2;
    const span = railBottom - top;
    children.push(
      path({
        id: `${id}-rail-left`,
        frame: [0, 0, w, h],
        viewBox: { width: w, height: h },
        commands: segment(sunX - 5, top, sunX - bottomHalf, railBottom),
        style: { fill: "none", stroke: { color: sunColor, width: 2.2, opacity: 0.85, linecap: "round" } },
      }),
      path({
        id: `${id}-rail-right`,
        frame: [0, 0, w, h],
        viewBox: { width: w, height: h },
        commands: segment(sunX + 5, top, sunX + bottomHalf, railBottom),
        style: { fill: "none", stroke: { color: sunColor, width: 2.2, opacity: 0.85, linecap: "round" } },
      }),
    );
    for (let index = 0; index < 8; index++) {
      const t = (index + 1) / 8;
      const yy = round1(top + span * Math.pow(t, 1.75));
      const tt = (yy - top) / span;
      const half = round1(5 + (bottomHalf - 5) * tt);
      children.push(
        path({
          id: `${id}-tie-${index}`,
          frame: [0, 0, w, h],
          viewBox: { width: w, height: h },
          commands: segment(sunX - half * 0.82, yy, sunX + half * 0.82, yy),
          style: { fill: "none", stroke: { color: sunColor, width: round1(1 + tt * 1.8), opacity: round2(0.32 + tt * 0.36) } },
        }),
      );
    }
  }

  children.push(
    rect({
      id: `${id}-frame`,
      frame: [18, 18, w - 36, h - 36],
      style: { fill: "none", stroke: { color: frameColor, width: 1, opacity: frameOpacity } },
    }),
  );

  return group({ frame: [x, y, w, h], children });
}

export function coverPanel({ id, x, y, w, h }: { id: string; x: number; y: number; w: number; h: number }): AuthorNode {
  return railPanel({
    id,
    x,
    y,
    w,
    h,
    horizonY: 512,
    sunX: w / 2,
    sunR: 150,
    fill: C.midnight!,
    sunColor: C.goldLight!,
    frameColor: C.goldLight!,
    frameOpacity: 0.5,
    stars: 46,
    seed: 12,
    rails: true,
  });
}

export function featurePanel({ id, x, y, w, h }: { id: string; x: number; y: number; w: number; h: number }): AuthorNode {
  return railPanel({
    id,
    x,
    y,
    w,
    h,
    horizonY: 524,
    sunX: w / 2,
    sunR: 172,
    fill: C.midnightSoft!,
    sunColor: C.gold!,
    frameColor: C.goldLight!,
    frameOpacity: 0.45,
    stars: 54,
    seed: 29,
    rails: true,
  });
}

/** Editorial "rail poster" artwork for the shortlist page. */
export function routePoster({
  id,
  x,
  y,
  variant,
}: {
  id: string;
  x: number;
  y: number;
  variant: "dawn" | "night" | "riviera";
}): AuthorNode {
  const w = 360;
  const h = 196;
  const children: AuthorChild[] = [];

  if (variant === "dawn") {
    children.push(
      rect({ id: `${id}-bg`, frame: [0, 0, w, h], style: { fill: C.oxblood!, stroke: "none" } }),
      path({
        id: `${id}-ring`,
        frame: [0, 0, w, h],
        viewBox: { width: w, height: h },
        commands: semicircle(180, 150, 92),
        style: { fill: "none", stroke: { color: C.surface!, width: 1, opacity: 0.45 } },
      }),
      path({
        id: `${id}-sun`,
        frame: [0, 0, w, h],
        viewBox: { width: w, height: h },
        commands: semicircle(180, 150, 68),
        style: { fill: C.surface!, stroke: "none" },
      }),
      rect({ id: `${id}-horizon`, frame: [0, 150, w, 1.2], style: { fill: { color: C.surface!, opacity: 0.8 }, stroke: "none" } }),
    );
    [132, 98, 62, 32].forEach((rw, index) => {
      children.push(
        rect({
          id: `${id}-refl-${index}`,
          frame: [180 - rw / 2, 161 + index * 8, rw, 1.6],
          style: { fill: { color: C.surface!, opacity: round2(0.5 - index * 0.09) }, stroke: "none" },
        }),
      );
    });
    children.push(rect({ id: `${id}-frame`, frame: [12, 12, w - 24, h - 24], style: { fill: "none", stroke: { color: C.surface!, width: 1, opacity: 0.35 } } }));
  } else if (variant === "night") {
    children.push(
      rect({ id: `${id}-bg`, frame: [0, 0, w, h], style: { fill: C.midnight!, stroke: "none" } }),
      ...starField({ id, x: 16, y: 14, w: w - 32, h: 100, count: 22, seed: 5 }),
      ellipse({ id: `${id}-ring`, frame: [120, 12, 120, 120], style: { fill: "none", stroke: { color: C.goldLight!, width: 1, opacity: 0.35 } } }),
      ellipse({ id: `${id}-moon`, frame: [138, 30, 84, 84], style: { fill: C.goldLight!, stroke: "none" } }),
      rect({ id: `${id}-horizon`, frame: [0, 140, w, 1.2], style: { fill: { color: C.goldLight!, opacity: 0.7 }, stroke: "none" } }),
    );
    [96, 64, 36].forEach((rw, index) => {
      children.push(
        rect({
          id: `${id}-refl-${index}`,
          frame: [180 - rw / 2, 150 + index * 10, rw, 1.6],
          style: { fill: { color: C.goldLight!, opacity: round2(0.5 - index * 0.1) }, stroke: "none" },
        }),
      );
    });
    children.push(rect({ id: `${id}-frame`, frame: [12, 12, w - 24, h - 24], style: { fill: "none", stroke: { color: C.goldLight!, width: 1, opacity: 0.3 } } }));
  } else {
    children.push(
      rect({ id: `${id}-bg`, frame: [0, 0, w, h], style: { fill: C.gold!, stroke: "none" } }),
      path({
        id: `${id}-ring`,
        frame: [0, 0, w, h],
        viewBox: { width: w, height: h },
        commands: semicircle(180, 128, 80),
        style: { fill: "none", stroke: { color: C.midnight!, width: 1, opacity: 0.35 } },
      }),
      path({
        id: `${id}-sun`,
        frame: [0, 0, w, h],
        viewBox: { width: w, height: h },
        commands: semicircle(180, 128, 58),
        style: { fill: C.midnight!, stroke: "none" },
      }),
      rect({ id: `${id}-horizon`, frame: [0, 128, w, 1.2], style: { fill: { color: C.midnight!, opacity: 0.8 }, stroke: "none" } }),
      path({
        id: `${id}-wave-1`,
        frame: [0, 0, w, h],
        viewBox: { width: w, height: h },
        commands: waveLine(144, 14, w - 14, 3.5, 3),
        style: { fill: "none", stroke: { color: C.surface!, width: 1.5, opacity: 0.8 } },
      }),
      path({
        id: `${id}-wave-2`,
        frame: [0, 0, w, h],
        viewBox: { width: w, height: h },
        commands: waveLine(158, 14, w - 14, 4.5, 2.5),
        style: { fill: "none", stroke: { color: C.surface!, width: 1.5, opacity: 0.65 } },
      }),
      path({
        id: `${id}-wave-3`,
        frame: [0, 0, w, h],
        viewBox: { width: w, height: h },
        commands: waveLine(171, 14, w - 14, 3, 4),
        style: { fill: "none", stroke: { color: C.surface!, width: 1.5, opacity: 0.5 } },
      }),
      rect({ id: `${id}-frame`, frame: [12, 12, w - 24, h - 24], style: { fill: "none", stroke: { color: C.midnight!, width: 1, opacity: 0.3 } } }),
    );
  }

  return group({ frame: [x, y, w, h], children });
}

/** Deterministic barcode bars for the cover corner. */
export function barcode({ id, x, y, w, h }: { id: string; x: number; y: number; w: number; h: number }): AuthorNode[] {
  const rand = rng(77);
  const bars: AuthorNode[] = [];
  let cursor = 0;
  let index = 0;
  while (cursor < w - 5) {
    const barWidth = 1.4 + Math.floor(rand() * 3) * 1.3;
    if (rand() < 0.64) {
      bars.push(
        rect({
          id: `${id}-${index}`,
          frame: [round1(x + cursor), y, round1(Math.min(barWidth, w - cursor)), h],
          style: { fill: C.ink!, stroke: "none" },
        }),
      );
    }
    cursor += barWidth + 1.5 + rand() * 1.5;
    index++;
  }
  return bars;
}

/** Scattered stars for the back-page advertisement (absolute slide coordinates). */
export function adStars({ id, x, y, w, h, count, seed }: { id: string; x: number; y: number; w: number; h: number; count: number; seed: number }): AuthorNode[] {
  return starField({ id, x, y, w, h, count, seed, maxSize: 3.2 });
}
