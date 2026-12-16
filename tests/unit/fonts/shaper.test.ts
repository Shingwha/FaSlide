import { beforeAll, describe, expect, it } from "vitest";
import { glyphSvgPath, loadFontRegistry, shapeText, type FontFaceRuntime, type FontRegistry } from "../../../packages/fonts/src/index";
import { FACES, TINY_FACE_BYTES, TINY_IDS, parseSvgPath } from "./helpers";
import { TINY_GLYPHS, TINY_KERN_AV } from "./tiny-font";

let registry: FontRegistry;
beforeAll(async () => {
  registry = await loadFontRegistry(FACES, async (source) => TINY_FACE_BYTES[source]);
});

// 测试样本只使用内存生成的微型 TTF 中真实映射的码点：A、V、空格、o、f、i，以及映射到已有字形的“你好”。
const MIXED = "AV offi 你好";

describe("shapeText — real HarfBuzz shaping", () => {
  it("applies real GPOS kerning where the generated font defines it (AV) and reports font-unit advances", () => {
    for (const id of TINY_IDS) {
      const font = registry.get(id);
      expect(font.unitsPerEm).toBe(1000);
      expect(shapeText(font, "A", font.unitsPerEm).advance).toBe(600);
      expect(shapeText(font, "V", font.unitsPerEm).advance).toBe(600);
      const av = shapeText(font, "AV", font.unitsPerEm);
      expect(av.glyphs.map((g) => g.glyphId)).toEqual([TINY_GLYPHS.A, TINY_GLYPHS.V]);
      expect(av.glyphs.map((g) => g.xAdvance)).toEqual([500, 600]); // A: 600 + TINY_KERN_AV(-100)
      expect(av.glyphs.map((g) => g.cluster)).toEqual([0, 1]);
      expect(av.fontFaceId).toBe(id);
      expect(av.advance).toBe(600 + 600 + TINY_KERN_AV);
      expect(av.advance).toBeLessThan(shapeText(font, "A", font.unitsPerEm).advance + shapeText(font, "V", font.unitsPerEm).advance);

      // 字距只作用于注册的 A+V 对；VA 保持标称宽度。
      const va = shapeText(font, "VA", font.unitsPerEm);
      expect(va.glyphs.map((g) => g.glyphId)).toEqual([TINY_GLYPHS.V, TINY_GLYPHS.A]);
      expect(va.glyphs.map((g) => g.xAdvance)).toEqual([600, 600]);
      expect(va.advance).toBe(1200);
    }
  });

  it("preserves default GSUB ligature substitutions and clusters (ffi ligature -> f_f)", () => {
    for (const id of TINY_IDS) {
      const font = registry.get(id);
      const ffi = shapeText(font, "ffi", font.unitsPerEm);
      expect(ffi.glyphs.map((g) => g.glyphId)).toEqual([TINY_GLYPHS.f_f, TINY_GLYPHS.i]);
      expect(ffi.glyphs.map((g) => g.cluster)).toEqual([0, 2]);
      expect(ffi.glyphs.map((g) => g.xAdvance)).toEqual([700, 300]);
      expect(ffi.advance).toBe(1000);
      expect(ffi.glyphs.length).toBeLessThan([..."ffi"].length);

      const ff = shapeText(font, "ff", font.unitsPerEm);
      expect(ff.glyphs.map((g) => g.glyphId)).toEqual([TINY_GLYPHS.f_f]);
      expect(ff.glyphs.map((g) => g.cluster)).toEqual([0]);
      expect(ff.advance).toBe(700);

      // 生成字体只注册 f+f→f_f；fi 不发生替换，仍为两个字形。
      expect(shapeText(font, "fi", font.unitsPerEm).glyphs.map((g) => g.glyphId)).toEqual([TINY_GLYPHS.f, TINY_GLYPHS.i]);
      const offi = shapeText(font, "offi", font.unitsPerEm);
      expect(offi.glyphs.map((g) => g.glyphId)).toEqual([TINY_GLYPHS.o, TINY_GLYPHS.f_f, TINY_GLYPHS.i]);
      expect(offi.glyphs.map((g) => g.cluster)).toEqual([0, 1, 3]);
      expect(offi.glyphs.map((g) => g.xAdvance)).toEqual([500, 700, 300]);
      expect(offi.advance).toBe(1500);
    }
  });

  it("shapes mixed Chinese/Latin text with non-zero advances summing to run.advance", () => {
    for (const id of TINY_IDS) {
      const font = registry.get(id);
      const run = shapeText(font, MIXED, 32, 0);
      expect(run.fontFaceId).toBe(id);
      expect(run.glyphs.map((g) => g.glyphId)).toEqual([2, 3, 1, 6, 7, 5, 1, 2, 6]);
      expect(run.glyphs.map((g) => g.cluster)).toEqual([0, 1, 2, 3, 4, 6, 7, 8, 9]);
      expect(run.glyphs).toHaveLength(9);
      expect(run.glyphs.every((g) => Number.isFinite(g.xAdvance) && Number.isFinite(g.xOffset) && Number.isFinite(g.yOffset))).toBe(true);
      for (const ch of "AVoffi你好") {
        const single = shapeText(font, ch, 32);
        expect(single.glyphs).toHaveLength(1);
        expect(single.glyphs[0]!.glyphId).toBeGreaterThan(0);
        expect(single.glyphs[0]!.xAdvance).toBeGreaterThan(0);
        expect(single.glyphs[0]!.cluster).toBe(0);
      }
      // All characters in the mixed sample exist in both generated faces; spaces map to gid 1.
      expect(run.glyphs.every((g) => g.glyphId > 0)).toBe(true);
      expect(run.advance).toBeCloseTo(run.glyphs.reduce((sum, g) => sum + g.xAdvance, 0), 10);
      expect(run.advance).toBeGreaterThan(0);
      // HarfBuzz default horizontal shaping keeps y-up offsets/advances at zero here.
      expect(run.glyphs.every((g) => g.yAdvance === 0 && g.yOffset === 0)).toBe(true);
      expect(shapeText(font, "(", 32).glyphs[0]!.glyphId).toBe(0); // '(' 未映射 → .notdef
    }
    const display = registry.get("display");
    // unitsPerEm=1000：单独的 A 在 1000 与 32 的精确值；AV 的 GPOS 调宽仍按比例缩放。
    expect(shapeText(display, "A", 1000).glyphs[0]).toEqual({
      glyphId: TINY_GLYPHS.A,
      cluster: 0,
      xAdvance: 600,
      yAdvance: 0,
      xOffset: 0,
      yOffset: 0,
    });
    expect(shapeText(display, "A", 32).glyphs[0]!.xAdvance).toBeCloseTo(19.2, 10);
    const av32 = shapeText(display, "AV", 32);
    expect(av32.glyphs[0]!.xAdvance).toBeCloseTo(16, 10);
    expect(av32.glyphs[1]!.xAdvance).toBeCloseTo(19.2, 10);
    expect(av32.advance).toBeCloseTo(35.2, 10);
    // “你好”映射到 A 轮廓与 o 轮廓，验证 CJK 码点在 32px 下的真实整形成果。
    expect(shapeText(display, "你好", 32).glyphs.map((g) => g.glyphId)).toEqual([2, 6]);
    const cn = shapeText(display, "你好", 24);
    expect(cn.glyphs.map((g) => g.glyphId)).toEqual(shapeText(display, "你好", display.unitsPerEm).glyphs.map((g) => g.glyphId));
    expect(cn.glyphs.map((g) => g.xAdvance)).toEqual([14.4, 12]);
    expect(cn.advance).toBeCloseTo(26.4, 10);
  });

  it("keeps missing glyphs as glyphId 0 (.notdef) and reports UTF-16 cluster offsets", () => {
    for (const id of TINY_IDS) {
      const font = registry.get(id);
      const missing = shapeText(font, "\u{1F600}", font.unitsPerEm); // emoji 未在生成字体中映射
      expect(missing.glyphs).toHaveLength(1);
      expect(missing.glyphs[0]!.glyphId).toBe(0);
      expect(missing.glyphs[0]!.cluster).toBe(0);
      expect(missing.glyphs[0]!.xAdvance).toBe(500); // .notdef 前进宽度保留，不丢弃
      expect(missing.advance).toBe(500);

      const run = shapeText(font, "A\u{1F600}V", font.unitsPerEm);
      expect(run.glyphs.map((g) => g.glyphId)).toEqual([TINY_GLYPHS.A, 0, TINY_GLYPHS.V]);
      expect(run.glyphs.map((g) => g.cluster)).toEqual([0, 1, 3]); // UTF-16 code-unit offsets (emoji is 2 units)
      expect(run.glyphs.map((g) => g.xAdvance)).toEqual([600, 500, 600]); // 中间夹 .notdef 不触发 AV 字距
      expect(run.advance).toBe(run.glyphs.reduce((s, g) => s + g.xAdvance, 0));
      expect(run.advance).toBe(1700);
    }
  });

  it("scales font units to px at fontSize and adds tracking between shaped glyphs only", () => {
    const display = registry.get("display");
    const a40 = shapeText(display, "A", 40);
    expect(a40.glyphs[0]!.xAdvance).toBe(24); // 600 * 40 / 1000
    const av = shapeText(display, "AV", 40);
    expect(av.glyphs[0]!.xAdvance).toBeCloseTo(20, 12); // 500 * 0.04
    expect(av.glyphs[1]!.xAdvance).toBeCloseTo(24, 12); // 600 * 0.04
    expect(av.advance).toBe(av.glyphs[0]!.xAdvance + av.glyphs[1]!.xAdvance);
    expect(av.advance).toBeCloseTo(44, 10);

    const tracked = shapeText(display, "AV", 40, 5);
    expect(tracked.glyphs[0]!.xAdvance).toBeCloseTo(25, 12);
    expect(tracked.glyphs[1]!.xAdvance).toBeCloseTo(24, 12); // no trailing tracking on final glyph
    expect(tracked.advance).toBeCloseTo(av.advance + 5, 10);
    const negative = shapeText(display, "AV", 40, -3);
    expect(negative.advance).toBeCloseTo(av.advance - 3, 10);
    expect(negative.glyphs[0]!.xAdvance).toBeCloseTo(17, 12);
    expect(shapeText(display, "A", 40, 100).advance).toBe(a40.advance); // single glyph has no pair gap

    // Tracking is added to the shaped output: the f_f ligature counts as one glyph.
    const ligature = shapeText(display, "ffi", 40, 2);
    expect(ligature.glyphs).toHaveLength(2);
    expect(ligature.glyphs.map((g) => g.glyphId)).toEqual([TINY_GLYPHS.f_f, TINY_GLYPHS.i]);
    expect(ligature.advance).toBeCloseTo(shapeText(display, "ffi", 40).advance + 2, 10);
    expect(shapeText(display, "ffi", 40).advance).toBeCloseTo(40, 10); // 700*0.04 + 300*0.04
    expect(shapeText(display, "", 40).glyphs).toEqual([]);
    expect(shapeText(display, "", 40).advance).toBe(0);
    expect(shapeText(display, "AV", 80).advance).toBeCloseTo(av.advance * 2, 10);
  });

  it("rejects invalid inputs explicitly", () => {
    const display = registry.get("display");
    for (const size of [0, -16, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => shapeText(display, "A", size)).toThrow(RangeError);
      expect(() => shapeText(display, "A", size)).toThrow(/fontSize/);
    }
    expect(() => shapeText(display, "A", 16, Number.NaN)).toThrow(RangeError);
    expect(() => shapeText(display, 123 as unknown as string, 16)).toThrow(TypeError);
    expect(() => shapeText({} as unknown as FontFaceRuntime, "A", 16)).toThrow(TypeError);
  });
});

describe("glyphSvgPath — SVG outlines, y-down px, baseline-left origin", () => {
  it("returns valid path data for every glyph of shaped samples in both generated fonts", () => {
    for (const id of TINY_IDS) {
      const font = registry.get(id);
      const run = shapeText(font, MIXED, 32);
      let nonEmpty = 0;
      for (const glyph of run.glyphs) {
        const d = glyphSvgPath(font, glyph.glyphId, 32);
        expect(d).not.toMatch(/NaN|undefined|Infinity|e[+-]/i);
        expect(d).toBe(glyphSvgPath(font, glyph.glyphId, 32)); // deterministic
        const parsed = parseSvgPath(d);
        if (d.length > 0) {
          nonEmpty++;
          expect(parsed[0]!.cmd).toBe("M");
          expect(parsed[parsed.length - 1]!.cmd).toBe("Z");
          expect(parsed.every((c) => c.values.every(Number.isFinite))).toBe(true);
        }
      }
      expect(nonEmpty).toBe(7); // 样本仅两个空格为空轮廓，其余字形（含 f_f 连字与“你好”）都有真实轮廓
      // Space (gid 1) is empty and safe; .notdef (gid 0) has an outline.
      expect(glyphSvgPath(font, 1, 32)).toBe("");
      expect(parseSvgPath(glyphSvgPath(font, 0, 32)).length).toBeGreaterThan(0);
      // 每个字形（含连字 f_f=7）都可独立取轮廓。
      for (const gid of [0, 2, 3, 4, 5, 6, 7]) {
        expect(glyphSvgPath(font, gid, 32).length, `gid ${gid}`).toBeGreaterThan(0);
      }
    }
  });

  it("flips HarfBuzz y-up outlines to y-down SVG coordinates at baseline-left in px", () => {
    const display = registry.get("display");
    // 生成字形 A（gid 2）的真实轮廓点（字体单位 y 向上）：(100,0) (300,700) (500,0)。
    // fontSize == unitsPerEm == 1000 时比例为 1 → y 轴翻转。
    const at1000 = parseSvgPath(glyphSvgPath(display, 2, 1000));
    expect(at1000).toEqual([
      { cmd: "M", values: [100, 0] },
      { cmd: "L", values: [300, -700] },
      { cmd: "L", values: [500, 0] },
      { cmd: "L", values: [100, 0] },
      { cmd: "Z", values: [] },
    ]);
    // The glyph sits above the baseline: in y-down SVG its y values are non-positive.
    const ys = at1000.flatMap((c) => c.values.filter((_v, i) => i % 2 === 1));
    expect(Math.max(...ys)).toBeLessThanOrEqual(0);
    expect(Math.min(...ys)).toBeLessThan(-100);
    // 32px 时线性缩放：100*0.032=3.2，300*0.032=9.6，700*0.032=22.4。
    const at32 = parseSvgPath(glyphSvgPath(display, 2, 32));
    expect(at32[0]).toEqual({ cmd: "M", values: [3.2, 0] });
    expect(at32[1]).toEqual({ cmd: "L", values: [9.6, -22.4] });
    expect(at32[2]).toEqual({ cmd: "L", values: [16, 0] });
    expect(glyphSvgPath(display, 0, 32)).toMatch(/^M /);
  });

  it("scales linearly with fontSize and keeps quadratic TrueType curves", () => {
    for (const id of TINY_IDS) {
      const font = registry.get(id);
      const glyphId = shapeText(font, "o", font.unitsPerEm).glyphs[0]!.glyphId;
      expect(glyphId).toBe(TINY_GLYPHS.o);
      const p1000 = parseSvgPath(glyphSvgPath(font, glyphId, 1000));
      const p32 = parseSvgPath(glyphSvgPath(font, glyphId, 32));
      expect(p32.map((c) => c.cmd)).toEqual(p1000.map((c) => c.cmd));
      const factor = 32 / 1000;
      p1000.forEach((cmd, i) => cmd.values.forEach((v, j) => expect(p32[i]!.values[j]!).toBeCloseTo(v * factor, 2)));
      expect(p1000.some((c) => c.cmd === "Q")).toBe(true); // TrueType quadratic curves
      expect(p1000.some((c) => c.cmd === "C")).toBe(false);
      expect(p1000[0]).toEqual({ cmd: "M", values: [250, 0] });
      expect(p1000[1]).toEqual({ cmd: "Q", values: [0, 0, 0, -250] }); // y-up 控制点/终点 (0,0)/(0,250) → y-down 取负
    }
    const body = registry.get("body");
    const gid = shapeText(body, "o", body.unitsPerEm).glyphs[0]!.glyphId;
    const a = parseSvgPath(glyphSvgPath(body, gid, 20));
    const b = parseSvgPath(glyphSvgPath(body, gid, 40));
    a.forEach((cmd, i) => cmd.values.forEach((v, j) => expect(b[i]!.values[j]!).toBeCloseTo(v * 2, 2)));
  });

  it("rejects invalid glyph ids and font sizes explicitly", () => {
    const display = registry.get("display");
    for (const gid of [-1, 1.5, Number.NaN, 999999]) {
      expect(() => glyphSvgPath(display, gid, 16)).toThrow(RangeError);
    }
    for (const size of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => glyphSvgPath(display, 2, size)).toThrow(RangeError);
    }
  });
});
