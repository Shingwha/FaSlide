/**
 * Shared test theme factory. Tests must never depend on removed built-in preset exports;
 * they build custom themes through the public defineTheme() API instead.
 */
import { defineTheme, type Theme, type ThemeColorsInput, type ThemeFontsInput } from "@faslide/sdk";

/** Warm custom palette used by most compiler/pptx/scene-web tests. */
export const WARM_TEST_COLORS: ThemeColorsInput = {
  background: "#F7F2E8",
  surface: "#FFFDF8",
  text: "#1B2726",
  muted: "#5C6A65",
  primary: "#AE4229",
  onPrimary: "#FFF9F0",
  border: "#DDD2BF",
  positive: "#176149",
  warning: "#6E4A00",
  danger: "#97291F",
  info: "#1D587A",
  chart: ["#2B6B78", "#B56A28", "#6A5B8E", "#6B8738", "#B2475A", "#3F718F"],
};

/** Cool custom palette with an explicit distinct accent color. */
export const COOL_TEST_COLORS: ThemeColorsInput = {
  background: "#F5F8FC",
  surface: "#FFFFFF",
  text: "#122239",
  muted: "#5B6C84",
  primary: "#145EC7",
  onPrimary: "#FFFFFF",
  border: "#D8E2EF",
  accent: "#0E8F87",
  onAccent: "#FFFFFF",
  positive: "#0C6547",
  warning: "#784E00",
  danger: "#A12832",
  info: "#15559F",
  chart: ["#1767D2", "#08A39B", "#E78326", "#7458C9", "#C74673", "#5B8F2D"],
};

/** Dark custom palette for dark-surface coverage. */
export const DARK_TEST_COLORS: ThemeColorsInput = {
  background: "#132427",
  surface: "#1B3033",
  text: "#F7F0E2",
  muted: "#AAB8B2",
  primary: "#F08A66",
  onPrimary: "#1B1815",
  border: "#2B4447",
  positive: "#92D8B7",
  warning: "#F1CE86",
  danger: "#FFABA0",
  info: "#9ECDEA",
  chart: ["#F08A66", "#70C1B3", "#F2C14E", "#8BB8E8", "#D291BC", "#A8C66C"],
};

/** Explicit multi-font warm test theme: heading serif, body LXGW, emphasis Alimama (never implicit). */
export const WARM_TEST_FONTS: ThemeFontsInput = {
  heading: "Source Han Serif CN",
  body: "LXGW Neo XiHei",
  emphasis: "Alimama ShuHeiTi",
  mono: "LXGW Neo XiHei",
};
export const COOL_TEST_FONTS: ThemeFontsInput = {
  heading: "Alimama ShuHeiTi",
  body: "LXGW Neo XiHei",
  emphasis: "Alimama ShuHeiTi",
  mono: "LXGW Neo XiHei",
};

export const testTheme: Theme = defineTheme({ name: "Test theme", colors: WARM_TEST_COLORS, fonts: WARM_TEST_FONTS });
export const coolTestTheme: Theme = defineTheme({ name: "Cool test theme", colors: COOL_TEST_COLORS, fonts: COOL_TEST_FONTS });
export const darkTestTheme: Theme = defineTheme({ name: "Dark test theme", colors: DARK_TEST_COLORS });

export function makeTestTheme(options: { colors?: Partial<ThemeColorsInput> & ThemeColorsInput; fonts?: ThemeFontsInput; name?: string }): Theme {
  const colors = { ...WARM_TEST_COLORS, ...(options.colors ?? {}) };
  return defineTheme({ name: options.name ?? "Test theme", colors, ...(options.fonts ? { fonts: options.fonts } : {}) });
}

/** Deep-clone a theme for tests that deliberately corrupt internal state. */
export function themeClone(theme: Theme = testTheme): Theme {
  return structuredClone(theme);
}
