import { beforeAll, describe, expect, it } from "vitest";
import { glyphSvgPath, loadFontRegistry, shapeText, type FontRegistry } from "@faslide/fonts";
import { FACES, TINY_FACE_BYTES } from "../../support/fonts";
import { TINY_GLYPHS } from "../../support/tiny-font";

let registry: FontRegistry;
beforeAll(async () => {
  registry = await loadFontRegistry(FACES, async (source) => TINY_FACE_BYTES[source]);
});

describe("text shaping and glyph outlines", () => {
  it("applies real kerning and ligatures, then scales to px and adds tracking", () => {
    const font = registry.get("display");
    const av = shapeText(font, "AV", 1000);
    expect(av.glyphs.map((glyph) => [glyph.glyphId, glyph.cluster, glyph.xAdvance])).toEqual([
      [TINY_GLYPHS.A, 0, 500],
      [TINY_GLYPHS.V, 1, 600],
    ]);
    expect(av.advance).toBe(1100);
    expect(shapeText(font, "VA", 1000).advance).toBe(1200);

    const ligature = shapeText(font, "ffi", 40);
    expect(ligature.glyphs.map((glyph) => [glyph.glyphId, glyph.cluster])).toEqual([
      [TINY_GLYPHS.f_f, 0],
      [TINY_GLYPHS.i, 2],
    ]);
    expect(ligature.advance).toBeCloseTo(40, 10);

    const tracked = shapeText(font, "AV", 40, 5);
    expect(tracked.glyphs.map((glyph) => glyph.xAdvance)).toEqual([25, 24]);
    expect(tracked.advance).toBeCloseTo(49, 10);
  });

  it("can disable PowerPoint-incompatible kerning and ligatures", () => {
    const font = registry.get("display");
    const plain = shapeText(font, "AV ffi", 40, 0, { kerning: false, ligatures: false });
    expect(plain.glyphs.map((glyph) => glyph.glyphId)).toEqual([
      TINY_GLYPHS.A, TINY_GLYPHS.V, TINY_GLYPHS.space, TINY_GLYPHS.f, TINY_GLYPHS.f, TINY_GLYPHS.i,
    ]);
    expect(plain.advance).toBeCloseTo(102, 10);
  });

  it("keeps missing glyphs as .notdef with UTF-16 cluster offsets", () => {
    const run = shapeText(registry.get("display"), "A\u{1F600}V", 1000);
    expect(run.glyphs.map((glyph) => [glyph.glyphId, glyph.cluster, glyph.xAdvance])).toEqual([
      [TINY_GLYPHS.A, 0, 600],
      [0, 1, 500],
      [TINY_GLYPHS.V, 3, 600],
    ]);
    expect(run.advance).toBe(1700);
  });

  it("projects glyph outlines to y-down SVG paths in px", () => {
    const font = registry.get("display");
    expect(glyphSvgPath(font, TINY_GLYPHS.A, 1000)).toBe("M 100 0 L 300 -700 L 500 0 L 100 0 Z");
    expect(glyphSvgPath(font, TINY_GLYPHS.A, 32)).toBe("M 3.2 0 L 9.6 -22.4 L 16 0 L 3.2 0 Z");
    expect(glyphSvgPath(font, TINY_GLYPHS.o, 32)).toBe("M 8 0 Q 0 0 0 -8 Q 0 -16 8 -16 Q 16 -16 16 -8 Q 16 0 8 0 Z");
    expect(glyphSvgPath(font, TINY_GLYPHS.space, 32)).toBe("");
  });
});
