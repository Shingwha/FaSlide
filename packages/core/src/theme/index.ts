export * from "./color";
export * from "./validate";
export * from "./presets";

import type { Theme } from "../types";
import { getColorRole } from "./validate";

/** Return the raw sRGB value for a semantic role in a color scheme. */
export function resolveColor(theme: Theme, schemeName: string | undefined, role: string): string {
  const scheme = schemeName ?? theme.defaultScheme;
  const value = getColorRole(theme, scheme, role);
  if (!value) throw new Error(`未知颜色角色：${scheme}.${role}`);
  return value;
}

/** Deep-freeze a complete theme authored by a user so kernels cannot mutate shared design systems. */
export function defineTheme(theme: Theme): Theme {
  const freeze = <T>(value: T): T => {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const item of Object.values(value as Record<string, unknown>)) freeze(item);
    }
    return value;
  };
  return freeze(theme);
}
