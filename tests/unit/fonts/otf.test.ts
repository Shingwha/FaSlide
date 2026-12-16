import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildFntdata,
  findFontLibraryEntry,
  glyphSvgPath,
  isBuiltinFontEntry,
  libraryFontAvailability,
  loadFontRegistry,
  resolveLibraryFontBytes,
  shapeText,
  type FontFaceDef,
} from "../../../packages/fonts/src/index";
import { assembleSfnt, dataView, nameString, normalizeFontNames, parseFontInfo, readSfntTables } from "../../../packages/fonts/src/sfnt";
import { FONT_TEST_FIXTURES_DIR, TINY_TTF, parseEotHeader, sha256Hex } from "./helpers";

// KaTeX 的最小静态 OTF/CFF 夹具（来源与许可见 test/fixtures/README.md）。
const OTF_BYTES = new Uint8Array(readFileSync(join(FONT_TEST_FIXTURES_DIR, "Extra.otf")));
const OTF_SHA = sha256Hex(OTF_BYTES);

const OTF_DEF: FontFaceDef = {
  id: "otf",
  family: "Extra",
  weight: 200,
  style: "normal",
  format: "otf",
  source: "fonts/Extra.otf",
  embed: true,
};

function mintNameTable(records: { id: number; value: string }[]): Uint8Array {
  const encoded = records.map((record) => {
    const bytes = new Uint8Array(record.value.length * 2);
    const view = dataView(bytes);
    for (let i = 0; i < record.value.length; i++) view.setUint16(i * 2, record.value.charCodeAt(i), false);
    return { id: record.id, bytes };
  });
  const headerLen = 6 + encoded.length * 12;
  const storageLen = encoded.reduce((sum, record) => sum + record.bytes.length, 0);
  const out = new Uint8Array(headerLen + storageLen);
  const view = dataView(out);
  view.setUint16(0, 0, false);
  view.setUint16(2, encoded.length, false);
  view.setUint16(4, headerLen, false);
  let offset = 0;
  encoded
    .slice()
    .sort((a, b) => a.id - b.id)
    .forEach((record, index) => {
      const p = 6 + index * 12;
      view.setUint16(p, 3, false); // Windows
      view.setUint16(p + 2, 1, false); // Unicode BMP
      view.setUint16(p + 4, 0x0409, false); // en-US
      view.setUint16(p + 6, record.id, false);
      view.setUint16(p + 8, record.bytes.length, false);
      view.setUint16(p + 10, offset, false);
      out.set(record.bytes, headerLen + offset);
      offset += record.bytes.length;
    });
  return out;
}

describe("OTF 字体加载与嵌入", () => {
  it("加载真实 OTF/CFF（OTTO）字体并保留 HarfBuzz 整形与轮廓提取", async () => {
    const registry = await loadFontRegistry([OTF_DEF], async () => new Uint8Array(OTF_BYTES));
    const face = registry.get("otf");
    expect(face.familyName).toBe("Extra");
    expect(face.subfamilyName).toBe("Regular");
    expect(face.unitsPerEm).toBe(1000);
    expect(face.bytes.length).toBe(1332);
    expect(Buffer.from(face.bytes.subarray(0, 4)).toString("latin1")).toBe("OTTO");
    expect(face.hash).toBe(OTF_SHA);
    expect(face.fsType).toBe(0);
    expect(face.embeddable).toBe(true);

    const run = shapeText(face, "Hello", 32);
    expect(run.fontFaceId).toBe("otf");
    expect(run.glyphs.length).toBeGreaterThan(0);
    expect(glyphSvgPath(face, 1, 32).startsWith("M ")).toBe(true);
  });

  it("builtin: 下的 .otf 文件名只是透传给 loader 的 source；无 loader 或为空值都明确失败", async () => {
    const def: FontFaceDef = { ...OTF_DEF, id: "logo", source: "builtin:zcoolxiaoweiLOGO.otf" };
    const seen: string[] = [];
    const registry = await loadFontRegistry([def], async (source) => {
      seen.push(source);
      return new Uint8Array(OTF_BYTES);
    });
    expect(seen).toEqual(["builtin:zcoolxiaoweiLOGO.otf"]);
    expect(registry.get("logo").familyName).toBe("Extra");
    await expect(loadFontRegistry([def])).rejects.toThrow(/未提供 loadBytes/);
    await expect(loadFontRegistry([def], async () => null)).rejects.toThrow(/返回空值/);

    // OTF/CFF 字节必须声明 format: "otf"；声明 ttf 时不能静默加载。
    await expect(loadFontRegistry([{ ...OTF_DEF, format: "ttf" }], async () => new Uint8Array(OTF_BYTES))).rejects.toThrow(
      /OTF\/CFF/,
    );
  });

  it("真实 OTF/CFF 不走 glyf 子集，始终全量 EOT（Flags=0，OTTO 字节完整保留）", async () => {
    const registry = await loadFontRegistry([OTF_DEF], async () => new Uint8Array(OTF_BYTES));
    const face = registry.get("otf");
    const result = buildFntdata(face, ["A to Z", "汉字"], true);
    expect(result.subset).toBe(false);
    const header = parseEotHeader(result.bytes);
    expect(header.version).toBe(0x00020002);
    expect(header.flags).toBe(0);
    expect(header.family).toBe("Extra");
    expect(header.weight).toBe(200);
    expect(header.fsType).toBe(0);
    expect(header.fontDataSize).toBe(OTF_BYTES.length);
    const fontData = result.bytes.subarray(header.dataOffset);
    expect(fontData.length).toBe(OTF_BYTES.length);
    expect(Buffer.from(fontData.subarray(0, 4)).toString("latin1")).toBe("OTTO");
    expect(sha256Hex(fontData)).toBe(OTF_SHA);
    expect(sha256Hex(result.bytes.subarray(header.dataOffset))).toBe(OTF_SHA);
    expect(sha256Hex(result.bytes)).toBe(sha256Hex(buildFntdata(face, [], false).bytes));
    expect(sha256Hex(buildFntdata(face, ["另一组字符"], true).bytes)).toBe(sha256Hex(result.bytes));
    expect(() => buildFntdata(face, [-1], true)).toThrow(RangeError);
  });

  it("声明为 otf 的 TrueType 容器文件同样跳过 glyf 子集，返回完整字体", async () => {
    // 用 1332 字节内存生成的真 TrueType(glyf) 夹具冒充 .otf 声明，验证不会走 glyf 子集。
    const ttfBytes = TINY_TTF;
    const def: FontFaceDef = { ...OTF_DEF, id: "pseudo", family: "Tiny Sans", weight: 400, source: "fonts/zcoolxiaoweiLOGO.otf" };
    const registry = await loadFontRegistry([def], async () => new Uint8Array(ttfBytes));
    const face = registry.get("pseudo");
    expect(face.familyName).toBe("Tiny Sans");
    const result = buildFntdata(face, ["你好，世界！", "AV To ffi"], true);
    expect(result.subset).toBe(false);
    const header = parseEotHeader(result.bytes);
    expect(header.flags).toBe(0);
    expect(header.fontDataSize).toBe(ttfBytes.length);
    expect(sha256Hex(result.bytes.subarray(header.dataOffset))).toBe(sha256Hex(ttfBytes));
  });

  it("OTF/CFF 重写 name 表时保留 OTTO sfnt 版本并可全量嵌入", async () => {
    const originalTables = readSfntTables(OTF_BYTES);
    const tables: Record<string, Uint8Array> = {};
    for (const [tag, rec] of Object.entries(originalTables)) {
      tables[tag] = OTF_BYTES.slice(rec.offset, rec.offset + rec.length);
    }
    tables.name = mintNameTable([
      { id: 1, value: "Extra Regular" },
      { id: 2, value: "Regular" },
      { id: 4, value: "Extra Regular" },
      { id: 6, value: "Extra-Regular" },
      { id: 16, value: "Extra" },
      { id: 17, value: "Regular" },
    ]);
    const synthetic = assembleSfnt(tables, 0x4f54544f);
    expect(Buffer.from(synthetic.subarray(0, 4)).toString("latin1")).toBe("OTTO");
    expect(parseFontInfo(synthetic).family).toBe("Extra");
    const normalized = normalizeFontNames(synthetic);
    expect(normalized).not.toBeNull();
    expect(Buffer.from(normalized!.subarray(0, 4)).toString("latin1")).toBe("OTTO");
    const normalizedTables = readSfntTables(normalized!);
    expect(nameString(normalized!, normalizedTables.name!, 1)).toBe("Extra");
    expect(nameString(normalized!, normalizedTables.name!, 2)).toBe("Regular");
    expect(parseFontInfo(normalized!).family).toBe("Extra");

    const registry = await loadFontRegistry([{ ...OTF_DEF, id: "renamed" }], async () => synthetic);
    const result = buildFntdata(registry.get("renamed"), ["A"], true);
    expect(result.subset).toBe(false);
    const header = parseEotHeader(result.bytes);
    expect(header.flags).toBe(0);
    expect(header.family).toBe("Extra");
    const fontData = result.bytes.subarray(header.dataOffset);
    expect(Buffer.from(fontData.subarray(0, 4)).toString("latin1")).toBe("OTTO");
    expect(parseFontInfo(fontData).family).toBe("Extra");
  });

  it("字体库把 .otf 注册项识别为 otf 并支持缓存/下载回退", async () => {
    const entry = findFontLibraryEntry("站酷小薇LOGO体");
    expect(entry).toMatchObject({ key: "站酷小薇LOGO体", family: "xiaowei", file: "zcoolxiaoweiLOGO.otf" });
    if (!entry || !isBuiltinFontEntry(entry)) throw new Error("registry entry missing");
    const primary = new URL(entry.url).href;
    const mirror = new URL(entry.mirrors[0]!).href;
    const home = mkdtempSync(join(tmpdir(), "sf-fonts-otf-"));
    try {
      expect(libraryFontAvailability("站酷小薇LOGO体", { home }).status).toBe("downloadable");
      // 主源合成响应体（4096 字节）超过 2000 上限被拒；镜像的 1332 字节 OTF 成功并写入缓存。
      const largePayload = new Uint8Array(4096);
      const calls: string[] = [];
      const fake: typeof fetch = async (input) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        calls.push(url);
        if (url === primary) return new Response(largePayload, { status: 200 });
        if (url === mirror) return new Response(OTF_BYTES, { status: 200 });
        throw new Error(`unexpected ${url}`);
      };
      const bytes = await resolveLibraryFontBytes("站酷小薇LOGO体", { home, fetch: fake, maxDownloadBytes: 2000 });
      expect(calls).toEqual([primary, mirror]);
      expect(sha256Hex(bytes)).toBe(OTF_SHA);
      const cachePath = join(home, "assets", "fonts", "zcoolxiaoweiLOGO.otf");
      expect(sha256Hex(new Uint8Array(readFileSync(cachePath)))).toBe(OTF_SHA);
      expect(libraryFontAvailability("站酷小薇LOGO体", { home })).toMatchObject({ status: "cached", path: cachePath });

      const before = calls.length;
      const cached = await resolveLibraryFontBytes("站酷小薇LOGO体", { home, fetch: fake });
      expect(sha256Hex(cached)).toBe(OTF_SHA);
      expect(calls).toHaveLength(before);

      const registry = await loadFontRegistry(
        [{ ...OTF_DEF, id: "cached-otf", source: "builtin:zcoolxiaoweiLOGO.otf" }],
        async () => cached,
      );
      const embedded = buildFntdata(registry.get("cached-otf"), ["A"], true);
      expect(embedded.subset).toBe(false);
      expect(parseEotHeader(embedded.bytes).flags).toBe(0);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});
