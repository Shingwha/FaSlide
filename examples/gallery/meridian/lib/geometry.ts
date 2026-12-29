import type { PathCommand } from "@faslide/sdk";

/** Small deterministic PRNG (mulberry32) so generative art is repeatable. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Semicircle (flat side down) centred at (cx, baseY). */
export function semicircle(cx: number, baseY: number, r: number): PathCommand[] {
  const k = 0.5523 * r;
  return [
    { type: "M", x: cx - r, y: baseY },
    { type: "C", c1x: cx - r, c1y: baseY - k, c2x: cx - k, c2y: baseY - r, x: cx, y: baseY - r },
    { type: "C", c1x: cx + k, c1y: baseY - r, c2x: cx + r, c2y: baseY - k, x: cx + r, y: baseY },
    { type: "Z" },
  ];
}

/** Sampled sine wave as a polyline path. */
export function waveLine(y: number, x0: number, x1: number, amp: number, waves: number, samples = 48): PathCommand[] {
  const commands: PathCommand[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = lerp(x0, x1, t);
    const yy = y + Math.sin(t * Math.PI * 2 * waves) * amp;
    commands.push(i === 0 ? { type: "M", x, y: yy } : { type: "L", x, y: yy });
  }
  return commands;
}

/** Straight segment as path commands (safe inside groups). */
export function segment(x1: number, y1: number, x2: number, y2: number): PathCommand[] {
  return [
    { type: "M", x: x1, y: y1 },
    { type: "L", x: x2, y: y2 },
  ];
}
