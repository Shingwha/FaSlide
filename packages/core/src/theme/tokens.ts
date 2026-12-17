import type { HexColor } from "../types";
import { contrastRatio, relativeLuminance } from "./color";

/** Public theme color tokens accepted wherever a node accepts a color role. */
export const THEME_COLOR_TOKENS = [
  "background",
  "surface",
  "text",
  "muted",
  "primary",
  "onPrimary",
  "accent",
  "onAccent",
  "border",
  "positive",
  "warning",
  "danger",
  "info",
] as const;
export type ThemeColorToken = (typeof THEME_COLOR_TOKENS)[number];

/** Strict #RRGGBB check for author input. */
export function isStrictHex6(value: unknown): value is HexColor {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

const LIGHT_STATE_COLORS = { positive: "#15803d", warning: "#b45309", danger: "#dc2626", info: "#2563eb" } as const;
const DARK_STATE_COLORS = { positive: "#4ade80", warning: "#fbbf24", danger: "#f87171", info: "#60a5fa" } as const;

/** Pick light or dark neutral state defaults from the background luminance. */
export function defaultStateColors(background: string): { positive: HexColor; warning: HexColor; danger: HexColor; info: HexColor } {
  return relativeLuminance(background) < 0.35 ? { ...DARK_STATE_COLORS } : { ...LIGHT_STATE_COLORS };
}

/** Derive onAccent by choosing whichever of white/black has more contrast with accent. */
export function deriveOnAccent(accent: string): HexColor {
  return contrastRatio("#ffffff", accent) >= contrastRatio("#000000", accent) ? "#ffffff" : "#000000";
}
