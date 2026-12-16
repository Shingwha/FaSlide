import { describe, expect, it } from "vitest";
import { BUILTIN_FONT_METADATA, contrastRatio, getColorRole, resolveColor, validateTheme } from "../../../../packages/core/src/theme/index";
import { coolTestTheme, testTheme, themeClone } from "../../../helpers/theme";

describe("theme validation", () => {
  it("shared test themes are complete and validate structurally", () => {
    expect(validateTheme(testTheme)).toEqual([]);
    expect(validateTheme(coolTestTheme)).toEqual([]);
  });

  it("resolves public palette tokens and direct hex colors only", () => {
    expect(resolveColor(testTheme, "default", "background")).toBe("#f7f2e8");
    expect(resolveColor(testTheme, "default", "primary")).toBe("#ae4229");
    expect(resolveColor(testTheme, "default", "#12AB34")).toBe("#12ab34");
    expect(getColorRole(testTheme, "default", "accent")).toBe("#ae4229");
    expect(getColorRole(coolTestTheme, "default", "accent")).toBe("#0e8f87");
    expect(getColorRole(testTheme, "default", "accent.base")).toBeUndefined();
    expect(getColorRole(testTheme, "default", "ink.primary")).toBeUndefined();
    expect(getColorRole(testTheme, "default", "#fff")).toBeUndefined();
  });

  it("reports missing token palettes instead of silently filling defaults", () => {
    const broken = themeClone();
    delete (broken.colors.default as { tokens?: unknown }).tokens;
    const codes = validateTheme(broken).map((d) => d.code);
    expect(codes).toContain("THEME_MISSING_ROLE");
    const invalid = themeClone();
    invalid.colors.default!.tokens.primary = "rgb(255,0,0)";
    expect(validateTheme(invalid).map((d) => d.code)).toContain("THEME_INVALID_COLOR");
  });

  it("computes WCAG contrast correctly", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });

  it("keeps static core font metadata identical to assets/fonts/registry.json", async () => {
    const { readFileSync } = await import("node:fs");
    const registry = JSON.parse(readFileSync("assets/fonts/registry.json", "utf8")) as { fonts: Array<Record<string, unknown>> };
    expect(registry.fonts).toHaveLength(27);
    expect(BUILTIN_FONT_METADATA).toHaveLength(27);
    expect(
      BUILTIN_FONT_METADATA.map((f) => ({ key: f.key, family: f.family, file: f.file, weight: f.weight, italic: f.italic, ...(f.aliases ? { aliases: [...f.aliases] } : {}) })),
    ).toEqual(
      registry.fonts.map((f) => ({ key: f.key, family: f.family, file: f.file, weight: f.weight, italic: f.italic, ...(f.aliases ? { aliases: f.aliases } : {}) })),
    );
  });
});
