import type { ColorScheme, HexColor, ThemePalette } from "../types";
import { contrastRatio, mixColors, relativeLuminance } from "./color";

/** Public theme color tokens accepted anywhere a node accepts a color reference. */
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

/** Tokens that defineTheme() requires in colors; the rest are derived when omitted. */
export const REQUIRED_THEME_COLOR_TOKENS = [
  "background",
  "surface",
  "text",
  "muted",
  "primary",
  "onPrimary",
  "border",
] as const satisfies readonly ThemeColorToken[];

/** Optional single-color tokens accepted in defineTheme({ colors }). */
export const OPTIONAL_THEME_COLOR_TOKENS = ["accent", "onAccent", "positive", "warning", "danger", "info"] as const satisfies readonly ThemeColorToken[];

const TOKEN_SET: ReadonlySet<string> = new Set(THEME_COLOR_TOKENS);

export function isThemeColorToken(value: unknown): value is ThemeColorToken {
  return typeof value === "string" && TOKEN_SET.has(value);
}

/** Strict #RRGGBB check for author input (defineTheme colors). */
export function isStrictHex6(value: unknown): value is HexColor {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

/** Neutral state colors for light backgrounds (deep, readable tones). */
export const LIGHT_STATE_COLORS = { positive: "#15803d", warning: "#b45309", danger: "#dc2626", info: "#2563eb" } as const;
/** Neutral state colors for dark backgrounds (brighter tones). */
export const DARK_STATE_COLORS = { positive: "#4ade80", warning: "#fbbf24", danger: "#f87171", info: "#60a5fa" } as const;

/** Pick light or dark neutral state defaults from the background luminance. */
export function defaultStateColors(background: string): { positive: HexColor; warning: HexColor; danger: HexColor; info: HexColor } {
  return relativeLuminance(background) < 0.35 ? { ...DARK_STATE_COLORS } : { ...LIGHT_STATE_COLORS };
}

/** Derive onAccent by choosing whichever of white/black has more contrast with accent. */
export function deriveOnAccent(accent: string): HexColor {
  return contrastRatio("#ffffff", accent) >= contrastRatio("#000000", accent) ? "#ffffff" : "#000000";
}

/** Default categorical chart palette derived deterministically from the resolved palette. */
export function deriveChartPalette(tokens: ThemePalette): HexColor[] {
  const out: HexColor[] = [];
  const push = (value: string) => {
    const hex = value.toLowerCase();
    if (!out.includes(hex)) out.push(hex);
  };
  push(tokens.primary);
  if (tokens.accent !== tokens.primary) push(tokens.accent);
  push(tokens.info);
  push(tokens.warning);
  push(tokens.positive);
  push(tokens.danger);
  const bases: Array<[string, string]> = [
    [tokens.primary, tokens.background],
    [tokens.accent, tokens.surface],
    [tokens.info, tokens.background],
    [tokens.positive, tokens.background],
    [tokens.warning, tokens.background],
    [tokens.danger, tokens.background],
  ];
  for (const t of [0.35, 0.65, 0.5]) {
    for (const [a, b] of bases) {
      if (out.length >= 6) break;
      push(mixColors(a, b, t));
    }
  }
  return out.slice(0, 6);
}

/** Derive the sequential (low -> high) ramp from primary + background. */
export function deriveSequential(primary: string, background: string): HexColor[] {
  return [0.18, 0.38, 0.6, 0.8, 1].map((t) => mixColors(background, primary, t).toLowerCase());
}

export function deriveDiverging(danger: string, positive: string, background: string, text: string): ColorScheme["data"]["diverging"] {
  return {
    negative: [0.2, 0.45, 0.7, 1].map((t) => mixColors(background, danger, t).toLowerCase()),
    neutral: mixColors(background, text, 0.08).toLowerCase(),
    positive: [0.2, 0.45, 0.7, 1].map((t) => mixColors(background, positive, t).toLowerCase()),
  };
}

/** Build the internal expanded color scheme from resolved public palette tokens. */
export function deriveThemeScheme(tokens: ThemePalette, chartOverride?: HexColor[]): ColorScheme {
  const categorical = chartOverride && chartOverride.length > 0 ? [...chartOverride] : deriveChartPalette(tokens);
  const scheme: ColorScheme = {
    tokens: { ...tokens },
    data: {
      categorical,
      sequential: deriveSequential(tokens.primary, tokens.background),
      diverging: deriveDiverging(tokens.danger, tokens.positive, tokens.background, tokens.text),
    },
  };
  if (chartOverride && chartOverride.length > 0) scheme.chartOverride = [...chartOverride];
  return scheme;
}
