export * from "./color";
export * from "./tokens";
export * from "./validate";
export * from "./font-library";
export * from "./define";

import type { Theme } from "../types";
import { getColorRole } from "./validate";

/** Return the raw sRGB value for a public palette token or direct hex color. */
export function resolveColor(theme: Theme, schemeName: string | undefined, role: string): string {
  const scheme = schemeName ?? theme.defaultScheme;
  const value = getColorRole(theme, scheme, role);
  if (!value) throw new Error(`未知颜色 ${role}（配色方案 ${scheme}）：请使用主题 token 或 #RRGGBB`);
  return value;
}
