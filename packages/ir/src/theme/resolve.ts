import type { Theme } from "../types";
import { isHexColor, normalizeHex } from "./color";
import { THEME_COLOR_TOKENS } from "./tokens";

/**
 * Resolve a theme color role to a normalized color. Public palette tokens and direct
 * #RRGGBB / #RRGGBBAA colors are accepted; unknown roles return undefined.
 */
export function getColorRole(theme: Theme, schemeName: string, role: string): string | undefined {
  if (typeof role !== "string") return undefined;
  if (isHexColor(role)) return normalizeHex(role);
  const scheme = theme.colors?.[schemeName];
  if (!scheme || !(THEME_COLOR_TOKENS as readonly string[]).includes(role)) return undefined;
  const value = scheme.tokens?.[role as (typeof THEME_COLOR_TOKENS)[number]];
  return typeof value === "string" && isHexColor(value) ? normalizeHex(value) : undefined;
}

/** Resolve a color role or throw when it is unknown. */
export function resolveColor(theme: Theme, schemeName: string | undefined, role: string): string {
  const scheme = schemeName ?? theme.defaultScheme;
  const value = getColorRole(theme, scheme, role);
  if (!value) throw new Error(`未知颜色 ${role}（配色方案 ${scheme}）：请使用主题 token 或 #RRGGBB`);
  return value;
}
