import { describe, expect, it } from "vitest";
import * as fonts from "../../../packages/fonts/src/index";
import { buildFntdata, loadFontRegistry } from "../../../packages/fonts/src/index";
import { parseFontInfo } from "../../../packages/fonts/src/sfnt";
import {
  TINY_ASCENT,
  TINY_DESCENT,
  TINY_LINE_GAP,
  TINY_UNITS_PER_EM,
  buildTinyTtf,
} from "./tiny-font";
import {
  FACES,
  TINY_DISPLAY_TTF,
  TINY_FACE_BYTES,
  TINY_TTF,
  sha256Hex,
} from "./helpers";

const tinyLoader = async (source: string): Promise<Uint8Array | null | undefined> => TINY_FACE_BYTES[source];

describe("loadFontRegistry — 所有 source 都由调用方按需注入字节", () => {
  it("加载内存生成的 700 字重展示 face 与 400 字重正文字面，报告真实族名、度量、字重与 fsType", async () => {
    const registry = await loadFontRegistry(FACES, tinyLoader);
    expect(registry.faceIds()).toEqual(["display", "body"]);
    expect(registry.has("display")).toBe(true);
    expect(registry.has("body")).toBe(true);
    expect(registry.has("missing")).toBe(false);
    expect(() => registry.get("missing")).toThrow(/未找到字体 face "missing"/);

    const expected = [
      {
        id: "display",
        source: "builtin:TinyDisplay-Bold.ttf",
        familyName: "Tiny Display",
        subfamilyName: "Regular",
        unitsPerEm: TINY_UNITS_PER_EM,
        ascent: TINY_ASCENT,
        descent: TINY_DESCENT,
        lineGap: TINY_LINE_GAP,
        fsType: 8,
        weight: 700,
        bytes: TINY_DISPLAY_TTF,
      },
      {
        id: "body",
        source: "builtin:TinySans-Regular.ttf",
        familyName: "Tiny Sans",
        subfamilyName: "Regular",
        unitsPerEm: TINY_UNITS_PER_EM,
        ascent: TINY_ASCENT,
        descent: TINY_DESCENT,
        lineGap: TINY_LINE_GAP,
        fsType: 0,
        weight: 400,
        bytes: TINY_TTF,
      },
    ];
    for (const e of expected) {
      const font = registry.get(e.id);
      expect(font.def.id).toBe(e.id);
      expect(font.def.source).toBe(e.source);
      expect(font.def.weight).toBe(e.weight);
      expect(font.familyName).toBe(e.familyName);
      expect(font.subfamilyName).toBe(e.subfamilyName);
      expect(font.unitsPerEm).toBe(e.unitsPerEm);
      expect(font.ascent).toBe(e.ascent);
      expect(font.descent).toBe(e.descent);
      expect(font.lineGap).toBe(e.lineGap);
      expect(font.fsType).toBe(e.fsType);
      expect(font.embeddable).toBe(true);
      expect(font.bytes.length).toBe(e.bytes.length);
      expect(font.bytes.length).toBeLessThan(4096); // 小测试字体，非真实大字体
      expect(font.hash).toBe(sha256Hex(font.bytes));
      expect(font.hash).toBe(sha256Hex(e.bytes));
      expect(font.hash).toMatch(/^[0-9a-f]{64}$/);
      // Raw OS/2 usWeightClass agrees with the declared weight for these generated faces.
      expect(parseFontInfo(font.bytes).weight).toBe(e.weight);
      expect(parseFontInfo(font.bytes).family).toBe(e.familyName);
    }
    // 两个真实不同字节的变体（字重、fsType、name 表均不同）哈希不同。
    expect(registry.get("display").hash).not.toBe(registry.get("body").hash);
    expect(parseFontInfo(TINY_DISPLAY_TTF).fsType).toBe(8);
    expect(parseFontInfo(TINY_DISPLAY_TTF).weight).toBe(700);
  });

  it("接受以 face id 为键的 Record，防御性复制 def 与 loader 提供的字节", async () => {
    const def = { ...FACES[1]! };
    const sourceBytes = TINY_TTF.slice();
    const registry = await loadFontRegistry({ body: def }, async (source) => {
      expect(source).toBe("builtin:TinySans-Regular.ttf");
      return sourceBytes;
    });
    def.family = "mutated after load";
    sourceBytes.fill(0); // 加载后修改 loader 的原缓冲区不得污染运行时字节
    expect(registry.faceIds()).toEqual(["body"]);
    expect(registry.get("body").def.family).toBe("Tiny Sans");
    expect(registry.get("body").hash).toBe(sha256Hex(TINY_TTF));
    expect(registry.get("body").bytes[0]).toBe(TINY_TTF[0]);
    expect(await loadFontRegistry([]).then((r) => r.faceIds())).toEqual([]);
    expect(await loadFontRegistry([], tinyLoader).then((r) => r.faceIds())).toEqual([]);
  });

  it("拒绝 key/id 不一致、重复 id 与非法 FontFaceDef", async () => {
    await expect(loadFontRegistry({ alias: FACES[0]! })).rejects.toThrow(/不一致/);
    await expect(loadFontRegistry([FACES[0]!, { ...FACES[1]!, id: "display" }])).rejects.toThrow(/重复的 face id/);
    await expect(loadFontRegistry([{ ...FACES[0]!, format: "woff2" as "ttf" }])).rejects.toThrow(/format/);
    await expect(loadFontRegistry([{ ...FACES[1]!, source: "" }])).rejects.toThrow(/缺少 source/);
    await expect(loadFontRegistry({ body: { ...FACES[1]!, format: "cff" as "ttf" } }, tinyLoader)).rejects.toThrow(/format/);
  });

  it("移除 builtinFontSourceBytes：无 loader 时任何 source（含 builtin:）都不再读取仓库或随包资产", async () => {
    expect("builtinFontSourceBytes" in fonts).toBe(false);
    await expect(loadFontRegistry(FACES)).rejects.toThrow(/未提供 loadBytes/);
    await expect(loadFontRegistry(FACES)).rejects.toThrow(/不再随包内置任何字体字节/);
    for (const source of [
      "builtin:TinyDisplay-Bold.ttf",
      "builtin:LXGWXinXiHei.ttf",
      "builtin:AlimamaShuHeiTi-Bold.ttf",
      "builtin:SourceHanSerifCN.ttf",
      "../assets/fonts/registry.json",
    ]) {
      await expect(loadFontRegistry([{ ...FACES[1]!, source }])).rejects.toThrow(/未提供 loadBytes/);
    }
    // 注入 loader 后 builtin: 仅作为普通 source 字符串透传给调用方，字节完全来自 loader。
    const seen: string[] = [];
    const registry = await loadFontRegistry([FACES[0]!], async (source) => {
      seen.push(source);
      return TINY_TTF;
    });
    expect(seen).toEqual(["builtin:TinyDisplay-Bold.ttf"]);
    expect(registry.get("display").familyName).toBe("Tiny Sans");
  });

  it("始终调用调用方 loader（包括非 builtin source），且任一失败 face 不会被静默跳过", async () => {
    const alimamaLike = TINY_DISPLAY_TTF.slice();
    const customDef = { ...FACES[0]!, id: "custom", source: "fonts/Display.ttf" };
    const seen: string[] = [];
    const registry = await loadFontRegistry([customDef], async (source) => {
      seen.push(source);
      return alimamaLike;
    });
    expect(seen).toEqual(["fonts/Display.ttf"]);
    expect(registry.get("custom").familyName).toBe("Tiny Display");
    // Input bytes are copied, so mutating the loader's buffer later cannot corrupt the face.
    const originalHash = registry.get("custom").hash;
    alimamaLike.fill(0);
    expect(registry.get("custom").hash).toBe(originalHash);
    expect(sha256Hex(registry.get("custom").bytes)).toBe(originalHash);

    await expect(loadFontRegistry([{ ...FACES[0]!, id: "nope", source: "fonts/missing.ttf" }])).rejects.toThrow(/未提供 loadBytes/);
    await expect(loadFontRegistry([customDef], async () => null)).rejects.toThrow(/返回空值/);
    await expect(loadFontRegistry([customDef], async () => undefined)).rejects.toThrow(/返回空值/);
    await expect(loadFontRegistry([customDef], async () => "not bytes" as unknown as Uint8Array)).rejects.toThrow(/Uint8Array/);
    await expect(
      loadFontRegistry([customDef], async () => {
        throw new Error("network down");
      }),
    ).rejects.toThrow(/network down/);
    await expect(
      loadFontRegistry([customDef], async () => {
        throw new Error("network down");
      }),
    ).rejects.toThrow(/face "custom" 加载失败（fonts\/Display\.ttf）/);
    // One failing face rejects the whole registry; it is never silently skipped.
    await expect(
      loadFontRegistry([FACES[1]!, { ...FACES[0]!, id: "second", source: "fonts/missing.ttf" }], async (source) => (source === FACES[1]!.source ? TINY_TTF : null)),
    ).rejects.toThrow(/second/);
  });

  it("builtin: 前缀的 loader 空值同样不回退随包资产，loader 抛错原样带出上下文", async () => {
    const seen: string[] = [];
    const overridden = await loadFontRegistry([FACES[1]!], async (source) => {
      seen.push(source);
      return TINY_DISPLAY_TTF;
    });
    expect(seen).toEqual(["builtin:TinySans-Regular.ttf"]);
    expect(overridden.get("body").familyName).toBe("Tiny Display"); // loader's bytes won over declared family

    for (const nullish of [null, undefined]) {
      const loader = async (): Promise<Uint8Array | null | undefined> => nullish;
      await expect(loadFontRegistry([FACES[1]!], loader)).rejects.toThrow(/返回空值/);
      await expect(loadFontRegistry([FACES[1]!], loader)).rejects.toThrow(/不提供随包字体兜底/);
    }
    await expect(
      loadFontRegistry([FACES[1]!], async () => {
        throw new Error("override failed");
      }),
    ).rejects.toThrow(/override failed/);
  });

  it("拒绝空数据、非 TTF/OTF、TTC、WOFF、截断与损坏数据并给出明确错误", async () => {
    const make = (bytes: Uint8Array) => ({ ...FACES[0]!, id: "bad", source: "fonts/bad.ttf" });
    await expect(loadFontRegistry([make(new Uint8Array(0))], async () => new Uint8Array(0))).rejects.toThrow(/过短/);
    await expect(loadFontRegistry([make(new Uint8Array(64))], async () => new Uint8Array(64))).rejects.toThrow(/不是 TrueType\/OpenType/);
    const otto = new Uint8Array(16);
    otto.set([0x4f, 0x54, 0x54, 0x4f], 0);
    await expect(loadFontRegistry([make(otto)], async () => otto)).rejects.toThrow(/OTF\/CFF/);
    const ttcf = new Uint8Array(16);
    ttcf.set([0x74, 0x74, 0x63, 0x66], 0);
    await expect(loadFontRegistry([make(ttcf)], async () => ttcf)).rejects.toThrow(/TTC/);
    const woff = new Uint8Array(16);
    woff.set([0x77, 0x4f, 0x46, 0x46], 0);
    await expect(loadFontRegistry([make(woff)], async () => woff)).rejects.toThrow(/WOFF/);
    // Truncated synthetic TTF: valid magic, invalid table directory bounds.
    const truncated = TINY_TTF.slice(0, 200);
    await expect(loadFontRegistry([make(truncated)], async () => truncated)).rejects.toThrow(/face "bad"/);
    // WOFF2 同样被拒绝；dfnt/fvar 等不受支持的包装不会误当静态 TTF。
    const woff2 = new Uint8Array(16);
    woff2.set([0x77, 0x4f, 0x46, 0x32], 0);
    await expect(loadFontRegistry([make(woff2)], async () => woff2)).rejects.toThrow(/WOFF\/WOFF2/);
  });

  it("保留真实 TrueType 的 CFF/OTF 格式语义：OTTO 字节声明 ttf 被拒，声明 otf 则由 OTF 测试覆盖", async () => {
    const otto = new Uint8Array(16);
    otto.set([0x4f, 0x54, 0x54, 0x4f], 0);
    await expect(loadFontRegistry([{ ...FACES[1]!, format: "ttf", source: "fonts/real.otf" }], async () => otto)).rejects.toThrow(
      /必须为 "otf"/,
    );
  });

  it("embeddable=false 保留给 Restricted fsType 字体，buildFntdata 明确拒绝嵌入", async () => {
    // 用生成器直接产出 fsType=0x0002 的限制字体变体（不依赖真实大字体）。
    const restricted = buildTinyTtf({ fsType: 0x0002 });
    expect(parseFontInfo(TINY_TTF).fsType).toBe(0);
    expect(parseFontInfo(restricted).fsType).toBe(2);
    const registry = await loadFontRegistry([FACES[1]!], async () => restricted);
    const face = registry.get("body");
    expect(face.fsType).toBe(2);
    expect(face.embeddable).toBe(false);
    expect(() => buildFntdata(face, "AV", true)).toThrow(/不可嵌入/);
    expect(() => buildFntdata(face, "AV", false)).toThrow(/0x0002/);
  });

  it("仅凭 loader 注入的内存字节即可完成加载，不依赖任何仓库字体资产", async () => {
    const registry = await loadFontRegistry(FACES, async (source) => {
      const bytes = TINY_FACE_BYTES[source];
      return bytes ? bytes.slice() : null;
    });
    expect(registry.faceIds()).toEqual(["display", "body"]);
    expect(registry.get("display").bytes.length).toBe(TINY_DISPLAY_TTF.length);
    expect(registry.get("body").bytes.length).toBe(TINY_TTF.length);
  });
});
