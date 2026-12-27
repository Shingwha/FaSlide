import type { PathCommand } from "@faslide/sdk";

export type Pt = readonly [number, number];

export function polygon(pts: readonly Pt[]): PathCommand[] {
  return [
    { type: "M", x: pts[0]![0], y: pts[0]![1] },
    ...pts.slice(1).map(([x, y]) => ({ type: "L" as const, x, y })),
    { type: "Z" },
  ];
}

export function rotatePt([x, y]: Pt, [cx, cy]: Pt, deg: number): Pt {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

export function arcTo(cx: number, cy: number, r: number, a0: number, a1: number): PathCommand[] {
  const segments = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9));
  const step = (a1 - a0) / segments;
  const out: PathCommand[] = [];
  for (let index = 0; index < segments; index++) {
    const s = a0 + step * index;
    const e = s + step;
    const k = (4 / 3) * Math.tan((e - s) / 4);
    const x0 = cx + r * Math.cos(s);
    const y0 = cy + r * Math.sin(s);
    const x1 = cx + r * Math.cos(e);
    const y1 = cy + r * Math.sin(e);
    out.push({
      type: "C",
      c1x: x0 - k * r * Math.sin(s),
      c1y: y0 + k * r * Math.cos(s),
      c2x: x1 + k * r * Math.sin(e),
      c2y: y1 - k * r * Math.cos(e),
      x: x1,
      y: y1,
    });
  }
  return out;
}

export function circle(cx: number, cy: number, r: number): PathCommand[] {
  return [
    { type: "M", x: cx + r, y: cy },
    ...arcTo(cx, cy, r, 0, Math.PI * 2),
    { type: "Z" },
  ];
}

export function pie(cx: number, cy: number, r: number, a0: number, a1: number): PathCommand[] {
  return [
    { type: "M", x: cx + r * Math.cos(a0), y: cy + r * Math.sin(a0) },
    ...arcTo(cx, cy, r, a0, a1),
    { type: "L", x: cx, y: cy },
    { type: "Z" },
  ];
}

export function smoothOpen(pts: readonly Pt[]): PathCommand[] {
  const n = pts.length;
  const at = (i: number): Pt => pts[Math.max(0, Math.min(n - 1, i))]!;
  const out: PathCommand[] = [{ type: "M", x: pts[0]![0], y: pts[0]![1] }];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    out.push({
      type: "C",
      c1x: p1[0] + (p2[0] - p0[0]) / 6,
      c1y: p1[1] + (p2[1] - p0[1]) / 6,
      c2x: p2[0] - (p3[0] - p1[0]) / 6,
      c2y: p2[1] - (p3[1] - p1[1]) / 6,
      x: p2[0],
      y: p2[1],
    });
  }
  return out;
}

export function smoothClosed(pts: readonly Pt[]): PathCommand[] {
  const n = pts.length;
  const out: PathCommand[] = [{ type: "M", x: pts[0]![0], y: pts[0]![1] }];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const p3 = pts[(i + 2) % n]!;
    out.push({
      type: "C",
      c1x: p1[0] + (p2[0] - p0[0]) / 6,
      c1y: p1[1] + (p2[1] - p0[1]) / 6,
      c2x: p2[0] - (p3[0] - p1[0]) / 6,
      c2y: p2[1] - (p3[1] - p1[1]) / 6,
      x: p2[0],
      y: p2[1],
    });
  }
  out.push({ type: "Z" });
  return out;
}

export function mixHex(from: string, to: string, t: number): `#${string}` {
  const parse = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  const [r0, g0, b0] = parse(from);
  const [r1, g1, b1] = parse(to);
  const channel = (a: number, b: number): string => Math.round(a + (b - a) * t).toString(16).padStart(2, "0").toUpperCase();
  return `#${channel(r0, r1)}${channel(g0, g1)}${channel(b0, b1)}`;
}
