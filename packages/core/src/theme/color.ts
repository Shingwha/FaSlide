import type { HexColor } from "../types";

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

const HEX_RE = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function isHexColor(value: unknown): value is HexColor {
  return typeof value === "string" && HEX_RE.test(value);
}

export function normalizeHex(value: string): HexColor {
  if (!isHexColor(value)) throw new Error(`非法颜色值：${value}`);
  return value.toLowerCase();
}

export function parseHex(value: string): RGBA {
  const hex = normalizeHex(value);
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
    a: hex.length === 9 ? Number.parseInt(hex.slice(7, 9), 16) / 255 : 1,
  };
}

export function toHex(color: RGBA): HexColor {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(color.r)}${c(color.g)}${c(color.b)}${color.a < 0.999 ? c(color.a * 255) : ""}`;
}

export function withAlpha(value: string, alpha: number): HexColor {
  const c = parseHex(value);
  return toHex({ ...c, a: Math.max(0, Math.min(1, c.a * alpha)) });
}

/** Blend in sRGB; enough for theme derivation, not used as a perceptual generator. */
export function mixColors(a: string, b: string, t: number): HexColor {
  const ca = parseHex(a);
  const cb = parseHex(b);
  const k = Math.max(0, Math.min(1, t));
  return toHex({
    r: ca.r + (cb.r - ca.r) * k,
    g: ca.g + (cb.g - ca.g) * k,
    b: ca.b + (cb.b - ca.b) * k,
    a: ca.a + (cb.a - ca.a) * k,
  });
}

function composite(fg: RGBA, bg: RGBA): RGBA {
  const a = fg.a + bg.a * (1 - fg.a);
  if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  return {
    r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
    g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
    b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
    a,
  };
}

export function relativeLuminance(value: string, backdrop?: string): number {
  let c = parseHex(value);
  if (c.a < 1) c = composite(c, backdrop ? parseHex(backdrop) : { r: 255, g: 255, b: 255, a: 1 });
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

export function contrastRatio(foreground: string, background: string): number {
  const bg = parseHex(background);
  const fg = parseHex(foreground);
  const opaqueBg = bg.a < 1 ? composite(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg;
  const opaqueFg = fg.a < 1 ? composite(fg, opaqueBg) : fg;
  const l1 = relativeLuminance(toHex(opaqueFg));
  const l2 = relativeLuminance(toHex(opaqueBg));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
