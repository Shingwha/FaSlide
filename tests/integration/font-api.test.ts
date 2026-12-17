import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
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
  it("accepts canonical library family names and rejects non-canonical spellings", async () => {
    const valid = S.defineTheme({ colors: { ...COLORS }, fonts: { heading: "Source Han Serif CN", body: "MiSans" } });
    const compiled = await compileDeck(deckOf(valid, [S.text({ id: "title", box: [60, 60, 700, 100], text: "Canonical", font: valid.fonts.heading })]), { fonts });
    expect(compiled.diagnostics).toEqual([]);

    for (const value of ["得意黑", "SmileySans-Oblique.ttf", "Smiley Sans ", { family: "Source Han Serif CN" }, { file: "assets/fonts/Custom.ttf", family: "Custom" }]) {
      const theme = S.defineTheme({ colors: { ...COLORS }, fonts: { heading: value as any } });
      const result = await compileDeck(deckOf(theme, []), { fonts });
      expect(result.diagnostics.map((item) => item.code), JSON.stringify(value)).toContain("THEME_UNKNOWN_FONT");
      expect(result.diagnostics.map((item) => item.message).join("\n")).toContain("faslide fonts list");
    }
  });

  it("rejects raw font strings outside defineTheme", async () => {
    const theme = S.defineTheme({ colors: { ...COLORS } });
    const result = await compileDeck(deckOf(theme, [S.text({ id: "raw", box: [60, 60, 700, 100], text: "Raw", font: "body" as any })]), { fonts });
    expect(result.diagnostics.map((item) => item.code)).toContain("THEME_UNKNOWN_FONT");
    expect(result.diagnostics.map((item) => item.message).join("\n")).toContain("theme.fonts.body");
  });

  it("reads local font family metadata from the file without an author-provided family", async () => {
    const dir = join(resolve("."), "tmp", `local-font-${process.pid}`);
    rmSync(dir, { recursive: true, force: true });
    try {
      cpSync(FIXTURE, dir, { recursive: true });
      mkdirSync(join(dir, "assets", "fonts"), { recursive: true });
      writeFileSync(join(dir, "assets", "fonts", "BrandFace.ttf"), TINY_DISPLAY_TTF);
      const themePath = join(dir, "theme.ts");
      const original = readFileSync(themePath, "utf8");
      const updated = original.replace('heading: "Source Han Serif CN"', 'heading: { file: "assets/fonts/BrandFace.ttf" }');
      writeFileSync(themePath, updated);

      const project = await compileProject(dir);
      expect(project.result.diagnostics).toEqual([]);
      expect(Object.values(project.doc.theme.fontFaces).some((face) => face.family === "Tiny Display")).toBe(true);
      expect(Object.values(project.result.scene.assets.fonts).some((face) => face.family === "Tiny Display")).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
