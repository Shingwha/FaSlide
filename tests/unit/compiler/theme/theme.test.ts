import { describe, expect, it } from "vitest";
import {
  atelierTheme,
  contrastRatio,
  getColorRole,
  resolveColor,
  signalTheme,
  validateTheme,
} from "../../../../packages/core/src/theme/index";

describe("theme validation", () => {
  it("built-in Atelier and Signal are complete and pass contrast", () => {
    expect(validateTheme(atelierTheme)).toEqual([]);
    expect(validateTheme(signalTheme)).toEqual([]);
  });

  it("supports multiple complete color schemes per theme", () => {
    for (const theme of [atelierTheme, signalTheme]) {
      expect(Object.keys(theme.colors)).toHaveLength(2);
      for (const scheme of Object.keys(theme.colors)) {
        for (const role of ["surface.canvas", "ink.primary", "accent.base", "status.critical.fg", "data.categorical.0"]) {
          expect(resolveColor(theme, scheme, role)).toMatch(/^#[0-9a-f]{6}$/);
        }
      }
    }
    expect(resolveColor(atelierTheme, "midnight", "surface.canvas")).not.toBe(
      resolveColor(atelierTheme, "paper", "surface.canvas"),
    );
  });

  it("reports missing roles instead of silently filling defaults", () => {
    const broken = {
      ...signalTheme,
      colors: {
        daylight: {
          ...signalTheme.colors.daylight,
          ink: { primary: "#122239", secondary: "#42546E", muted: "#5B6C84" } as never,
        },
      },
    };
    const codes = validateTheme(broken as never).map((d) => d.code);
    expect(codes).toContain("THEME_MISSING_ROLE");
  });

  it("computes WCAG contrast correctly", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(getColorRole(signalTheme, "daylight", "accent.base")).toBe("#145ec7");
  });
});
