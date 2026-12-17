import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as fontkit from "fontkit";
import type { Font } from "fontkit";
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildFntdata,
  checkEmbeddable,
  glyphSvgPath,
  loadFontRegistry,
  shapeText,
  type FontFaceDef,
  type FontFaceRuntime,
  type FontRegistry,
} from "@faslide/fonts";
import { subsetTrueType } from "../../../packages/fonts/src/subset";
import { FACES, FONT_TEST_FIXTURES_DIR, parseEotHeader, sha256Hex, TINY_FACE_BYTES } from "../../support/fonts";
import { TINY_GLYPHS } from "../../support/tiny-font";

let registry: FontRegistry;
beforeAll(async () => {
  registry = await loadFontRegistry(FACES, async (source) => TINY_FACE_BYTES[source]);
});

function mtxFromEot(bytes: Uint8Array) {
  const header = parseEotHeader(bytes);
  expect(header.version).toBe(0x00020002);
  expect(header.eotSize).toBe(bytes.length);
  expect(header.dataOffset).toBe(bytes.length - header.fontDataSize);
  const payload = bytes.subarray(header.dataOffset);
  expect(payload[0]).toBe(3);
  const secondBlock = (payload[4]! << 16) | (payload[5]! << 8) | payload[6]!;
  const thirdBlock = (payload[7]! << 16) | (payload[8]! << 8) | payload[9]!;
  expect(secondBlock).toBeGreaterThan(10);
  expect(thirdBlock).toBeGreaterThan(secondBlock);
  expect(thirdBlock).toBeLessThan(payload.length);
  return { header, payload };
}

describe("font embedding", () => {
  it("enforces fsType permissions and falls back to full embedding when subsetting is forbidden", () => {
    for (const fsType of [0x0000, 0x0004, 0x0008, 0x0100]) {
      expect(checkEmbeddable(fsType).ok, fsType.toString(16)).toBe(true);
    }
    for (const fsType of [0x0002, 0x0200]) {
      const permission = checkEmbeddable(fsType);
      expect(permission.ok).toBe(false);
      expect(permission.reason).toContain(`0x${fsType.toString(16).padStart(4, "0")}`);
    }

    const body = registry.get("body");
    for (const fsType of [0x0002, 0x0200]) {
      const restricted: FontFaceRuntime = { ...body, fsType, embeddable: false };
      expect(() => buildFntdata(restricted, "AV", true)).toThrow();
      expect(() => buildFntdata(restricted, "AV", false)).toThrow();
    }
    const noSubsetting: FontFaceRuntime = { ...body, fsType: 0x0100 };
    const fallback = buildFntdata(noSubsetting, "AV", true);
    expect(fallback.subset).toBe(false);
    expect(mtxFromEot(fallback.bytes).header.flags).toBe(0x4);
    expect(sha256Hex(fallback.bytes)).toBe(sha256Hex(buildFntdata(noSubsetting, "AV", false).bytes));
  });

  it("subsets TrueType to a reparseable glyph set, including GSUB ligatures, deterministically", () => {
    const display = registry.get("display");
    const original = fontkit.create(display.bytes) as Font;
    const subset = subsetTrueType(display.bytes, [..."offi"].map((char) => char.codePointAt(0)!));
    expect(subset.keptGlyphs).toHaveLength(5);
    expect(subset.keptGlyphs).toEqual(expect.arrayContaining([
      0, TINY_GLYPHS.f, TINY_GLYPHS.i, TINY_GLYPHS.o, TINY_GLYPHS.f_f,
    ]));
    expect(subset.ttf.length).toBeLessThan(display.bytes.length);
    const parsed = fontkit.create(subset.ttf) as Font;
    expect(parsed.numGlyphs).toBe(subset.keptGlyphs.length);
    for (const char of new Set("offi")) {
      const from = original.glyphForCodePoint(char.codePointAt(0)!);
      const to = parsed.glyphForCodePoint(char.codePointAt(0)!);
      expect(to.id).toBeGreaterThan(0);
      expect(to.advanceWidth).toBe(from.advanceWidth);
      expect(to.path.toSVG()).toBe(from.path.toSVG());
    }
    const ligatureGlyph = subset.glyphMap.get(TINY_GLYPHS.f_f);
    expect(ligatureGlyph).toBeDefined();
    expect(parsed.getGlyph(ligatureGlyph!).path.toSVG()).toBe(original.getGlyph(TINY_GLYPHS.f_f).path.toSVG());

    const first = buildFntdata(display, ["offi"], true);
    expect(first.subset).toBe(true);
    const { header, payload } = mtxFromEot(first.bytes);
    expect(header.flags).toBe(0x5);
    expect(header.family).toBe(display.familyName);
    expect(payload.length).toBe(header.fontDataSize);
    const again = buildFntdata(display, new Set([..."offi"].reverse()), true);
    expect(sha256Hex(again.bytes)).toBe(sha256Hex(first.bytes));
  });

  it("handles empty or missing glyph input and rejects invalid code points", () => {
    const body = registry.get("body");
    for (const input of [[], [0x1f600], ["\u{1F600}"]] as Iterable<string | number>[]) {
      const result = buildFntdata(body, input, true);
      expect(result.subset).toBe(true);
      expect(mtxFromEot(result.bytes).header.flags).toBe(0x5);
    }
    for (const invalid of [-1, 1.5, Number.NaN, 0x110000, 0xd800]) {
      expect(() => buildFntdata(body, [invalid], true)).toThrow(RangeError);
    }
  });

  it("embeds the full TrueType face as deterministic MTX without mutating runtime bytes", () => {
    const body = registry.get("body");
    const originalHash = body.hash;
    const full = buildFntdata(body, new Set<string>(), false);
    expect(full.subset).toBe(false);
    const { header, payload } = mtxFromEot(full.bytes);
    expect(header.flags).toBe(0x4);
    expect(header.family).toBe(body.familyName);
    expect(payload.length).toBe(header.fontDataSize);
    expect(sha256Hex(buildFntdata(body, [], false).bytes)).toBe(sha256Hex(full.bytes));
    expect(body.hash).toBe(originalHash);
    expect(sha256Hex(body.bytes)).toBe(originalHash);
  });

  it("keeps real OTF/CFF faces fully embedded in legacy EOT while shaping and outlines still work", async () => {
    const otf = new Uint8Array(readFileSync(join(FONT_TEST_FIXTURES_DIR, "Extra.otf")));
    const definition: FontFaceDef = {
      id: "otf",
      family: "Extra",
      weight: 200,
      style: "normal",
      format: "otf",
      source: "fonts/Extra.otf",
      embed: true,
    };
    const faces = await loadFontRegistry([definition], async () => new Uint8Array(otf));
    const extra = faces.get("otf");
    expect(extra).toMatchObject({ familyName: "Extra", unitsPerEm: 1000, def: { format: "otf" } });
    expect(shapeText(extra, "Hello", 32).glyphs.length).toBeGreaterThan(0);
    expect(glyphSvgPath(extra, 1, 32)).toMatch(/^M /);

    const embedded = buildFntdata(extra, ["A", "B"], true);
    expect(embedded.subset).toBe(false);
    const header = parseEotHeader(embedded.bytes);
    expect(header.version).toBe(0x00020002);
    expect(header.flags).toBe(0);
    expect(header.family).toBe("Extra");
    expect(header.weight).toBe(200);
    expect(header.fontDataSize).toBe(otf.length);
    expect(sha256Hex(embedded.bytes.subarray(header.dataOffset))).toBe(sha256Hex(otf));
    expect(sha256Hex(buildFntdata(extra, [], false).bytes)).toBe(sha256Hex(embedded.bytes));
  });
});
