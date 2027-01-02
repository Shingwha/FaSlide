import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as S from "@faslide/sdk";
import { compileDeck, compileProject } from "@faslide/compiler";
import { COLORS, createTestFonts, deckOf, FIXTURE } from "../support/compiler";
import { TINY_DISPLAY_TTF } from "../support/fonts";
import { useTinyFontCache } from "../support/font-cache";

let fonts: Awaited<ReturnType<typeof createTestFonts>>;
let restoreFontCache: () => void;

beforeAll(async () => {
  restoreFontCache = useTinyFontCache();
  fonts = await createTestFonts();
});
afterAll(() => restoreFontCache());

describe("public font contract", () => {
  it("accepts canonical library families and same-theme font references", async () => {
    const theme = S.defineTheme({
  id: "font-api-test", colors: { ...COLORS }, fonts: { heading: "Source Han Serif CN", body: "MiSans" } });
    const compiled = await compileDeck(deckOf(theme, [S.text({ id: "title", frame: [60, 60, 700, 100], text: "Canonical", textStyle: { fontFamily: theme.fonts.heading } })]), { fonts });
    expect(compiled.diagnostics).toEqual([]);

    for (const value of ["得意黑", "SmileySans-Oblique.ttf", "Smiley Sans ", { family: "Source Han Serif CN" }, { file: "assets/fonts/Custom.ttf", family: "Custom" }]) {
      const invalid = S.defineTheme({
  id: "font-api-test-1", colors: { ...COLORS }, fonts: { heading: value as any } });
      const result = await compileDeck(deckOf(invalid, []), { fonts });
      expect(result.diagnostics.map((item) => item.code), JSON.stringify(value)).toContain("THEME_UNKNOWN_FONT");
    }
  });

  it("rejects raw font role strings outside the theme", async () => {
    const theme = S.defineTheme({
  id: "font-api-test-2", colors: { ...COLORS } });
    const result = await compileDeck(deckOf(theme, [S.text({ id: "raw", frame: [60, 60, 700, 100], text: "Raw", textStyle: { fontFamily: "body" as any } })]), { fonts });
    expect(result.diagnostics.map((item) => item.code)).toContain("VALUE_INVALID");
  });

  it("reads local font family metadata from the file bytes", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-local-font-"));
    try {
      cpSync(FIXTURE, dir, { recursive: true });
      mkdirSync(join(dir, "assets", "fonts"), { recursive: true });
      writeFileSync(join(dir, "assets", "fonts", "BrandFace.ttf"), TINY_DISPLAY_TTF);
      const project = await compileProject(dir);
      expect(project.diagnostics).toEqual([]);
      expect(Object.values(project.scene.assets.fonts).some((face) => face.family === "Tiny Display")).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
