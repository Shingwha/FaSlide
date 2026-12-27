export type Hex = `#${string}`;
type Rgb = readonly [number, number, number];

export function hexToRgb(hex: Hex): Rgb {
  const value = hex.replace("#", "");
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function toHex(channel: number): string {
  return Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0").toUpperCase();
}

export function rgbToHex([r, g, b]: Rgb): Hex {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function mix(a: Hex, b: Hex, t: number): Hex {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex([ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t]);
}

function linear(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: Hex): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastOn(hex: Hex, paper: Hex, ink: Hex): Hex {
  return luminance(hex) >= 0.2 ? ink : paper;
}

export function tones(hex: Hex, ink: Hex, paper: Hex): Hex[] {
  return [mix(hex, ink, 0.45), mix(hex, ink, 0.2), hex, mix(hex, paper, 0.32), mix(hex, paper, 0.6)];
}

export function rgbText(hex: Hex): string {
  const [r, g, b] = hexToRgb(hex);
  return `${r} · ${g} · ${b}`;
}
