/**
 * Node 侧字体 face 加载：本包不随包内置、也不从仓库读取任何字体字节，所有 source（包括主题里的
 * `builtin:<file>` 约定引用）都必须由调用方提供的 `loadBytes` 按需返回；编译器可把 `builtin:`
 * 映射到字体库的缓存/URL 解析（`resolveLibraryFontBytes`），27 款均无 bundled 特例。
 * 任何失败都带 face id 与 source 明确上抛，不静默跳过；接受静态 TrueType（TTF）与
 * OpenType（OTF，CFF 或 TrueType 轮廓）。
 */
import { createHash } from "node:crypto";
import * as fontkit from "fontkit";
import type { Font } from "fontkit";
import type { FontFaceDef } from "@faslide/core";
import { checkEmbeddable } from "./eot";
import { dataView, parseFontInfo, readSfntTables } from "./sfnt";
import type { FontFaceRuntime, FontRegistry } from "./types";

/**
 * Validate that bytes are a static single-font sfnt and return its outline kind.
 * - TrueType tags (0x00010000 / "true") require glyf/loca; accepted for both `ttf` and `otf`
 *   containers because upstream `.otf` files may actually carry TrueType outlines
 *   (e.g. zcoolxiaoweiLOGO.otf).
 * - OTTO requires CFF / CFF2 outlines and `format: "otf"`.
 * TTC collections, WOFF/WOFF2 wrappers and variable fonts (fvar) are rejected.
 */
function assertStaticSfnt(bytes: Uint8Array, format: FontFaceDef["format"]): "truetype" | "cff" {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("字体数据必须是 Uint8Array");
  if (bytes.length < 12) throw new Error("字体数据过短，不是有效的 TTF/OTF");
  const tag = dataView(bytes).getUint32(0, false);
  if (tag === 0x4f54544f) {
    if (format !== "otf") throw new Error('字体为 OTF/CFF 轮廓（OTTO），FontFaceDef.format 必须为 "otf"');
    const tables = readSfntTables(bytes);
    if (tables.fvar) throw new Error("不支持可变字体（fvar），只承诺静态 TTF/OTF");
    if (!tables["CFF "] && !tables.CFF2) throw new Error("OTF 缺少 CFF / CFF2 轮廓表");
    const required = ["head", "hhea", "maxp", "hmtx", "cmap", "name", "OS/2"];
    const missing = required.filter((t) => !tables[t]);
    if (missing.length > 0) throw new Error(`OTF 缺少必需表：${missing.join(", ")}`);
    return "cff";
  }
  if (tag === 0x74746366) throw new Error("不支持 TTC 字体集合，请提供单个静态 TTF/OTF");
  if (tag === 0x774f4646 || tag === 0x774f4632) throw new Error("不支持 WOFF/WOFF2 包装，请提供未压缩的 TTF/OTF");
  if (tag !== 0x00010000 && tag !== 0x74727565) {
    throw new Error(`不是 TrueType/OpenType 字体（sfnt 标签 0x${tag.toString(16).padStart(8, "0")}）`);
  }
  const tables = readSfntTables(bytes);
  if (tables.fvar) throw new Error("不支持可变字体（fvar），只承诺静态 TTF/OTF");
  const required = ["head", "hhea", "maxp", "hmtx", "loca", "glyf", "cmap", "name", "OS/2"];
  const missing = required.filter((t) => !tables[t]);
  if (missing.length > 0) throw new Error(`TrueType 字体缺少必需表：${missing.join(", ")}`);
  return "truetype";
}

function validateDef(def: FontFaceDef, expectedId?: string): void {
  if (!def || typeof def !== "object") throw new TypeError("@faslide/fonts: FontFaceDef 必须是对象");
  if (typeof def.id !== "string" || def.id.length === 0) throw new Error("@faslide/fonts: FontFaceDef.id 必须是非空字符串");
  if (expectedId !== undefined && def.id !== expectedId) {
    throw new Error(`@faslide/fonts: faces 的键 "${expectedId}" 与 FontFaceDef.id "${def.id}" 不一致`);
  }
  if (typeof def.source !== "string" || def.source.length === 0) {
    throw new Error(`@faslide/fonts: face "${def.id}" 缺少 source`);
  }
  if (def.format !== "ttf" && def.format !== "otf") {
    throw new Error(`@faslide/fonts: face "${def.id}" 的 format=${String(def.format)} 不支持（只支持 "ttf" 或 "otf"）`);
  }
}

async function readFaceBytes(
  key: string,
  def: FontFaceDef,
  loadBytes?: (source: string) => Promise<Uint8Array | null | undefined>,
): Promise<Uint8Array> {
  if (!loadBytes) {
    throw new Error(
      `@faslide/fonts: face "${key}" 的 source "${def.source}" 未提供 loadBytes；本包不再随包内置任何字体字节，请由调用方注入按需加载器`,
    );
  }
  let loaded: Uint8Array | null | undefined;
  try {
    loaded = await loadBytes(def.source);
  } catch (error) {
    throw new Error(
      `@faslide/fonts: face "${key}" 加载失败（${def.source}）：${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  if (loaded == null) {
    throw new Error(
      `@faslide/fonts: face "${key}" 加载失败：loader 对 "${def.source}" 返回空值（本包不提供随包字体兜底，所有 source 都必须由 loadBytes 返回字节）`,
    );
  }
  if (!(loaded instanceof Uint8Array)) throw new TypeError(`@faslide/fonts: face "${key}" 的 loader 必须返回 Uint8Array`);
  return new Uint8Array(loaded); // defensive copy
}

async function loadOne(
  key: string,
  def: FontFaceDef,
  loadBytes?: (source: string) => Promise<Uint8Array | null | undefined>,
): Promise<FontFaceRuntime> {
  const bytes = await readFaceBytes(key, def, loadBytes);
  try {
    assertStaticSfnt(bytes, def.format);
  } catch (error) {
    throw new Error(
      `@faslide/fonts: face "${key}"（${def.source}）不是受支持的静态 TTF/OTF：${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  let font: Font;
  let info: ReturnType<typeof parseFontInfo>;
  try {
    font = fontkit.create(bytes) as Font;
    info = parseFontInfo(bytes);
  } catch (error) {
    throw new Error(
      `@faslide/fonts: face "${key}"（${def.source}）解析失败：${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  const { unitsPerEm, ascent, descent, lineGap } = font;
  if (!Number.isInteger(unitsPerEm) || unitsPerEm <= 0) {
    throw new Error(`@faslide/fonts: face "${key}" unitsPerEm 非法（${String(unitsPerEm)}）`);
  }
  for (const [name, value] of [
    ["ascent", ascent],
    ["descent", descent],
    ["lineGap", lineGap],
  ] as const) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`@faslide/fonts: face "${key}" ${name} 非法（${String(value)}）`);
    }
  }
  const permission = checkEmbeddable(info.fsType);
  const hash = createHash("sha256").update(bytes).digest("hex");
  return {
    def: { ...def },
    bytes,
    hash,
    familyName: info.family !== "Unknown" ? info.family : (font.familyName ?? info.family),
    subfamilyName: font.subfamilyName ?? info.subfamily,
    unitsPerEm,
    ascent,
    descent,
    lineGap,
    embeddable: permission.ok,
    fsType: info.fsType,
  };
}

/**
 * 加载 `faces` 中的每个 face（以 face id 为键的记录，或使用 `def.id` 的数组）。
 * 所有 source（包括 `builtin:<file>` 约定引用）都必须由 `loadBytes` 按需返回字节；
 * 未提供 loader 或 loader 返回空值都明确失败，不再读取仓库/随包资产，也没有任何 bundled 特殊分支。
 * 任一缺失、格式错误或不支持的 face 都会拒绝整个调用。合法但不可嵌入的字体仍可加载并记录
 * `embeddable: false` 与原始 `fsType`，由 `buildFntdata` 拒绝嵌入。
 */
export async function loadFontRegistry(
  faces: Record<string, FontFaceDef> | FontFaceDef[],
  loadBytes?: (source: string) => Promise<Uint8Array | null | undefined>,
): Promise<FontRegistry> {
  const entries: { key: string; def: FontFaceDef }[] = [];
  if (Array.isArray(faces)) {
    for (const def of faces) {
      if (!def || typeof def !== "object") throw new TypeError("@faslide/fonts: faces 数组元素必须是 FontFaceDef");
      entries.push({ key: def.id, def });
    }
  } else if (faces && typeof faces === "object") {
    for (const [key, def] of Object.entries(faces)) entries.push({ key, def });
  } else {
    throw new TypeError("@faslide/fonts: faces 必须是 Record<string, FontFaceDef> 或 FontFaceDef[]");
  }
  const seen = new Set<string>();
  for (const { key, def } of entries) {
    validateDef(def, Array.isArray(faces) ? undefined : key);
    if (seen.has(key)) throw new Error(`@faslide/fonts: 重复的 face id "${key}"`);
    seen.add(key);
  }
  const loaded = new Map<string, FontFaceRuntime>();
  for (const { key, def } of entries) {
    loaded.set(key, await loadOne(key, def, loadBytes));
  }
  return {
    get(faceId: string): FontFaceRuntime {
      const runtime = loaded.get(faceId);
      if (!runtime) throw new Error(`@faslide/fonts: 未找到字体 face "${faceId}"`);
      return runtime;
    },
    has(faceId: string): boolean {
      return loaded.has(faceId);
    },
    faceIds(): string[] {
      return [...loaded.keys()];
    },
  };
}
