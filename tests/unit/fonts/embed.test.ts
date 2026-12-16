import * as fontkit from "fontkit";
import type { Font } from "fontkit";
import * as hb from "harfbuzzjs";
import { beforeAll, describe, expect, it } from "vitest";
import { buildFntdata, checkEmbeddable, loadFontRegistry, type FontFaceRuntime, type FontRegistry } from "../../../packages/fonts/src/index";
import { nameString, parseFontInfo, readSfntTables, sfntChecksum } from "../../../packages/fonts/src/sfnt";
import { subsetTrueType } from "../../../packages/fonts/src/subset";
import { FACES, TINY_FACE_BYTES, TINY_IDS, parseEotHeader, sha256Hex } from "./helpers";
import { TINY_GLYPHS } from "./tiny-font";

let registry: FontRegistry;
beforeAll(async () => {
  registry = await loadFontRegistry(FACES, async (source) => TINY_FACE_BYTES[source]);
});

// 全部字符都映射在内存生成的微型 TTF 中（A、V、空格）；不含 f，因此 GSUB 连字闭包不会介入子集计数。
const SAMPLE = "AV V";

function ttfFromEot(eot: Uint8Array): { header: ReturnType<typeof parseEotHeader>; ttf: Uint8Array } {
  const header = parseEotHeader(eot);
  expect(header.dataOffset).toBe(eot.length - header.fontDataSize);
  return { header, ttf: eot.subarray(header.dataOffset) };
}

describe("checkEmbeddable — OS/2 fsType permissions", () => {
  it("allows installable, preview/print, editable and no-subsetting bits", () => {
    for (const fsType of [0x0000, 0x0004, 0x0008, 0x000c, 0x0100, 0x0104, 0x0108, 0x010c]) {
      expect(checkEmbeddable(fsType)).toEqual({ ok: true });
    }
  });

  it("rejects Restricted (0x0002) and Bitmap-only (0x0200) with a clear reason", () => {
    for (const fsType of [0x0002, 0x0006, 0x000a, 0x0102, 0x0202, 0xffff & ~0x0200]) {
      const r = checkEmbeddable(fsType);
      expect(r.ok).toBe(false);
      expect(r.reason).toMatch(/Restricted/);
      expect(r.reason).toContain("0x0002");
    }
    for (const fsType of [0x0200, 0x0204, 0x0208, 0x0300]) {
      const r = checkEmbeddable(fsType);
      expect(r.ok).toBe(false);
      expect(r.reason).toMatch(/Bitmap embedding only/);
      expect(r.reason).toContain("0x0200");
    }
    // 两个内存测试字体的真实 OS/2 值：可编辑(8) 与 可安装(0)。
    expect(checkEmbeddable(registry.get("display").fsType).ok).toBe(true);
    expect(checkEmbeddable(registry.get("body").fsType).ok).toBe(true);
  });
});

describe("buildFntdata — subset TTF + EOT v2.2", () => {
  it("builds a deterministic EOT v2.2 wrapping a complete, re-parseable TrueType subset for every generated font", () => {
    for (const id of TINY_IDS) {
      const font = registry.get(id);
      const originalInfo = parseFontInfo(font.bytes);
      const originalFont = fontkit.create(font.bytes) as Font;
      const result = buildFntdata(font, [SAMPLE], true);
      expect(result.subset, id).toBe(true);
      const { header, ttf } = ttfFromEot(result.bytes);
      expect(header.eotSize).toBe(result.bytes.length);
      expect(header.version).toBe(0x00020002);
      expect(header.flags).toBe(0x1); // TTEMBED_SUBSET
      expect(header.magic).toBe(0x504c); // "LP"
      expect(header.charset).toBe(0x86);
      expect(header.italic).toBe(0);
      expect(header.weight).toBe(originalInfo.weight);
      expect(header.fsType).toBe(font.fsType);
      expect(header.panose).toEqual(originalInfo.panose);
      expect(header.unicodeRanges).toEqual(originalInfo.unicodeRanges);
      expect(header.codePageRanges).toEqual(originalInfo.codePageRanges);
      expect(header.family).toBe(font.familyName);
      expect(header.style).toBe(font.subfamilyName);
      expect(header.versionName).toBe("Version 1.0");
      expect(header.fullName).toBe(`${font.familyName} ${font.subfamilyName}`);
      expect(header.eotSize).toBe(header.dataOffset + header.fontDataSize);

      // Inner sfnt: correct version, sorted directory, whole-font checksum magic, sane tables.
      const dv = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
      expect(dv.getUint32(0, false)).toBe(0x00010000);
      const tables = readSfntTables(ttf);
      expect(Object.keys(tables)).toEqual(["OS/2", "cmap", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "name", "post"]);
      expect(sfntChecksum(ttf)).toBe(0xb1b0afba);
      const subsetInfo = parseFontInfo(ttf);
      expect(subsetInfo.family).toBe(font.familyName);
      expect(subsetInfo.checkSumAdjustment).toBe(header.checkSumAdjustment);
      expect(subsetInfo.fsType).toBe(font.fsType);
      expect(subsetInfo.weight).toBe(originalInfo.weight);

      // fontkit re-parses the standalone subset (name/cmap/OS/2/metrics present).
      const subsetFont = fontkit.create(ttf) as Font;
      expect(subsetFont.familyName).toBe(font.familyName);
      expect(subsetFont.subfamilyName).toBe(font.subfamilyName);
      expect(subsetFont.unitsPerEm).toBe(font.unitsPerEm);
      expect(subsetFont.numGlyphs).toBeLessThan(originalFont.numGlyphs);
      expect(subsetFont.numGlyphs).toBeGreaterThan(1);
      expect(subsetFont.numGlyphs).toBe(4); // .notdef + 空格 + A + V
      expect(dv.getUint16(tables.maxp!.offset + 4, false)).toBe(subsetFont.numGlyphs);
      expect(dv.getUint16(tables.hhea!.offset + 34, false)).toBe(subsetFont.numGlyphs);

      // Every used character keeps its cmap mapping, advance and exact outline.
      for (const ch of new Set(SAMPLE)) {
        const cp = ch.codePointAt(0)!;
        const a = originalFont.glyphForCodePoint(cp);
        const b = subsetFont.glyphForCodePoint(cp);
        expect(b.id, `char ${JSON.stringify(ch)}`).toBeGreaterThan(0);
        expect(b.advanceWidth, `char ${JSON.stringify(ch)} advance`).toBe(a.advanceWidth);
        expect(b.path.toSVG(), `char ${JSON.stringify(ch)} outline`).toBe(a.path.toSVG());
      }

      // HarfBuzz re-parses the subset and maps the sample to real (non-zero) glyphs.
      const hbSubset = new hb.Font(new hb.Face(new hb.Blob(ttf)));
      hbSubset.setScale(subsetFont.unitsPerEm, subsetFont.unitsPerEm);
      const buf = new hb.Buffer();
      buf.addText(SAMPLE);
      buf.guessSegmentProperties();
      hb.shape(hbSubset, buf);
      const infos = buf.getGlyphInfos();
      expect(infos.length).toBeGreaterThanOrEqual(4);
      expect(infos.every((g) => g.codepoint > 0)).toBe(true);
      const aGid = hbSubset.glyph("A".codePointAt(0)!);
      expect(aGid).toBeGreaterThan(0);
      expect(hbSubset.glyphToPath(aGid!)).toMatch(/^M/);

      // Size reduction and determinism (subset ttf strictly smaller than the full 8-glyph font).
      expect(ttf.length).toBeLessThan(font.bytes.length);
      expect(result.bytes.length).toBeLessThan(font.bytes.length + 512);
      const again = buildFntdata(font, [SAMPLE], true);
      expect(again.subset).toBe(true);
      expect(sha256Hex(again.bytes)).toBe(sha256Hex(result.bytes));
      // A set of single-character items is also deterministic regardless of iteration order
      // (code points are sorted internally before subsetting).
      const asChars = buildFntdata(font, new Set([...SAMPLE]), true);
      const reversedChars = buildFntdata(font, new Set([...SAMPLE].reverse()), true);
      expect(sha256Hex(reversedChars.bytes)).toBe(sha256Hex(asChars.bytes));
      expect((fontkit.create(ttfFromEot(asChars.bytes).ttf) as Font).numGlyphs).toBe(4);
    }
  });

  it("embeds the full font when subset=false, flags 0 and canonical family names (rewrites only legacy name rows)", () => {
    for (const id of TINY_IDS) {
      const font = registry.get(id);
      const originalFont = fontkit.create(font.bytes) as Font;
      const originalHash = font.hash;
      const result = buildFntdata(font, new Set<string>(), false);
      expect(result.subset).toBe(false);
      const { header, ttf } = ttfFromEot(result.bytes);
      expect(header.version).toBe(0x00020002);
      expect(header.flags).toBe(0);
      expect(header.family).toBe(font.familyName);
      expect(header.style).toBe("Regular");
      expect(header.fsType).toBe(font.fsType);
      expect(ttf.length).toBe(header.fontDataSize);
      const parsed = fontkit.create(ttf) as Font;
      expect(parsed.familyName).toBe(font.familyName);
      expect(parsed.unitsPerEm).toBe(font.unitsPerEm);
      expect(parsed.numGlyphs).toBe(originalFont.numGlyphs);
      expect(parsed.ascent).toBe(font.ascent);
      expect(parsed.descent).toBe(font.descent);
      expect(parseFontInfo(ttf).family).toBe(font.familyName);
      if (id === "display") {
        // 生成器构造的 display 变体：旧 Windows ID1 为 "Tiny Display Bold"，规范 ID16 为 "Tiny Display"。
        // 嵌入副本把 Windows ID1/ID2 规范化为族名 + Regular，使 EOT 头和内部 name 表一致。
        expect(parseFontInfo(font.bytes).family).toBe("Tiny Display");
        expect(nameString(font.bytes, readSfntTables(font.bytes).name!, 1)).toBe("Tiny Display Bold");
        expect(nameString(ttf, readSfntTables(ttf).name!, 1)).toBe("Tiny Display");
        expect(nameString(ttf, readSfntTables(ttf).name!, 2)).toBe("Regular");
        expect(sha256Hex(ttf)).not.toBe(sha256Hex(font.bytes));
        expect(sfntChecksum(ttf)).toBe(0xb1b0afba);
      } else {
        // 规范名原本一致的正文字体无需重写 name：全量 FontData 与输入字节完全相同。
        expect(sha256Hex(ttf)).toBe(sha256Hex(font.bytes));
      }
      // Full embedding is deterministic and never mutates the runtime bytes.
      expect(sha256Hex(buildFntdata(font, [], false).bytes)).toBe(sha256Hex(result.bytes));
      expect(font.hash).toBe(originalHash);
      expect(sha256Hex(font.bytes)).toBe(originalHash);
    }
  });

  it("includes shaping glyphs from GSUB ligature closure as well as nominal glyphs", () => {
    const display = registry.get("display");
    const origDisplay = fontkit.create(display.bytes) as Font;
    const resDisplay = subsetTrueType(display.bytes, [..."offi"].map((c) => c.codePointAt(0)!));
    expect(resDisplay.ligatureGlyphs).toEqual([TINY_GLYPHS.f_f]); // f+f -> f_f
    const newFf = resDisplay.glyphMap.get(TINY_GLYPHS.f_f);
    expect(newFf).toBeDefined();
    const subDisplay = fontkit.create(resDisplay.ttf) as Font;
    expect(subDisplay.getGlyph(newFf!).path.toSVG()).toBe(origDisplay.getGlyph(TINY_GLYPHS.f_f).path.toSVG());
    expect(subDisplay.numGlyphs).toBe(resDisplay.keptGlyphs.length);
    expect(resDisplay.keptGlyphs).toEqual([0, TINY_GLYPHS.f, TINY_GLYPHS.i, TINY_GLYPHS.o, TINY_GLYPHS.f_f]);
    // Every kept id has a mapping (simple glyphs here; no composites in the tiny test font).
    for (let g = 0; g < resDisplay.keptGlyphs.length; g++) {
      expect(resDisplay.glyphMap.get(resDisplay.keptGlyphs[g]!)).toBe(g);
    }
    // Whole-string shaping also contributes glyphs through the public API: "ffi" -> [f_f, i].
    const publicSubset = buildFntdata(display, ["ffi"], true);
    expect(publicSubset.subset).toBe(true);
    const subFont = fontkit.create(ttfFromEot(publicSubset.bytes).ttf) as Font;
    expect(subFont.numGlyphs).toBe(4); // .notdef + f + i + f_f ligature (gid 7 kept by shaping/closure)
  });

  it("handles missing glyphs, empty input, and invalid usedCharacters explicitly", () => {
    const body = registry.get("body");
    const empty = buildFntdata(body, [], true);
    expect(empty.subset).toBe(true);
    const { header, ttf } = ttfFromEot(empty.bytes);
    expect(header.flags).toBe(1);
    const parsed = fontkit.create(ttf) as Font;
    expect(parsed.numGlyphs).toBeGreaterThanOrEqual(1);
    expect(parsed.numGlyphs).toBeLessThan(8);
    // Numeric Unicode code points and strings are both accepted; duplicates are deduplicated.
    const numeric = buildFntdata(body, [0x41, 0x56, 65], true);
    const text = buildFntdata(body, "AVA", true);
    expect(sha256Hex(numeric.bytes)).toBe(sha256Hex(text.bytes));
    // Characters missing from the font simply contribute no glyph (only .notdef remains).
    const missingOnly = buildFntdata(body, ["\u{1F600}", 0x1f601], true);
    expect(missingOnly.subset).toBe(true);
    expect((fontkit.create(ttfFromEot(missingOnly.bytes).ttf) as Font).numGlyphs).toBe(1);

    for (const bad of [-1, 1.5, Number.NaN, 0x110000, 0xd800]) {
      expect(() => buildFntdata(body, [bad], true)).toThrow(RangeError);
    }
    expect(() => buildFntdata(body, [{} as unknown as string], true)).toThrow(TypeError);
    expect(() => buildFntdata(body, 42 as unknown as Iterable<string>, true)).toThrow(TypeError);
    expect(() => buildFntdata(body, null as unknown as Iterable<string>, true)).toThrow(TypeError);
    expect(() => buildFntdata({} as FontFaceRuntime, "A", true)).toThrow(TypeError);
  });

  it("refuses Restricted/Bitmap-only fsType and falls back to full embedding when subsetting is forbidden", () => {
    const body = registry.get("body");
    const restricted: FontFaceRuntime = { ...body, fsType: 0x0002, embeddable: false };
    expect(() => buildFntdata(restricted, SAMPLE, true)).toThrow(/不可嵌入/);
    expect(() => buildFntdata(restricted, SAMPLE, false)).toThrow(/0x0002/);
    expect(() => buildFntdata({ ...body, fsType: 0x0200 }, SAMPLE, true)).toThrow(/0x0200/);

    // fsType bit 0x0100 (no subsetting) still allows embedding: return the full font, subset:false.
    const noSubsetting: FontFaceRuntime = { ...body, fsType: 0x0100 };
    const r = buildFntdata(noSubsetting, SAMPLE, true);
    expect(r.subset).toBe(false);
    const { header, ttf } = ttfFromEot(r.bytes);
    expect(header.flags).toBe(0);
    expect(header.fontDataSize).toBe(body.bytes.length);
    expect(sha256Hex(ttf)).toBe(sha256Hex(body.bytes));
    expect(sha256Hex(r.bytes)).toBe(sha256Hex(buildFntdata(noSubsetting, SAMPLE, false).bytes));
  });
});
