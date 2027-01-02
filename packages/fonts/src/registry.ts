/**
 * Node 侧字体 face 加载：本包不随包内置、也不从仓库读取任何字体字节，所有 source（包括主题里的
 * `builtin:<file>` 约定引用）都必须由调用方提供的 `loadBytes` 按需返回；编译器可把 `builtin:`
 * 映射到字体库的缓存/URL 解析（`resolveLibraryFontBytes`）。
 * 任何失败都带 face id 与 source 明确上抛，不静默跳过；接受静态 TrueType（TTF）与
 * OpenType（OTF，CFF 或 TrueType 轮廓）。
 */
import { createHash } from "node:crypto";
import * as fontkit from "fontkit";
import type { Font } from "fontkit";
import type { FontFaceDef } from "@faslide/ir";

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
  if (!(bytes instanceof Uint8Array)) throw new TypeError("Font data must be a Uint8Array");
  if (bytes.length < 12) throw new Error("Font data is too short to be a valid TTF/OTF");
  const tag = dataView(bytes).getUint32(0, false);
  if (tag === 0x4f54544f) {
    if (format !== "otf") throw new Error('Font uses OTF/CFF outlines (OTTO); FontFaceDef.format must be "otf"');
    const tables = readSfntTables(bytes);
    if (tables.fvar) throw new Error("Variable fonts (fvar) are not supported; use a static TTF/OTF");
    if (!tables["CFF "] && !tables.CFF2) throw new Error("OTF font is missing a CFF or CFF2 outline table");
    const required = ["head", "hhea", "maxp", "hmtx", "cmap", "name", "OS/2"];
    const missing = required.filter((t) => !tables[t]);
    if (missing.length > 0) throw new Error(`OTF font is missing required tables: ${missing.join(", ")}`);
    return "cff";
  }
  if (tag === 0x74746366) throw new Error("TTC collections are not supported; provide a single static TTF/OTF");
  if (tag === 0x774f4646 || tag === 0x774f4632) throw new Error("WOFF/WOFF2 containers are not supported; provide an uncompressed TTF/OTF");
  if (tag !== 0x00010000 && tag !== 0x74727565) {
    throw new Error(`Not a TrueType/OpenType font (sfnt tag 0x${tag.toString(16).padStart(8, "0")})`);
  }
  const tables = readSfntTables(bytes);
  if (tables.fvar) throw new Error("Variable fonts (fvar) are not supported; use a static TTF/OTF");
  const required = ["head", "hhea", "maxp", "hmtx", "loca", "glyf", "cmap", "name", "OS/2"];
  const missing = required.filter((t) => !tables[t]);
  if (missing.length > 0) throw new Error(`TrueType font is missing required tables: ${missing.join(", ")}`);
  return "truetype";
}

const OPTICAL_CENTER_PROBES = ["中", "国", "字", "文", "你"] as const;
const DEFAULT_OPTICAL_CENTER = 0.35;

/**
 * Estimate where the font's glyphs visually sit around the baseline. CJK faces use the average
 * bounding-box centre of common probe glyphs (OS/2 typo metrics are unreliable across display
 * fonts); Latin-only faces fall back to the hhea ascent/descent midpoint.
 */
function opticalCenterRatio(font: Font): number {
  const upm = font.unitsPerEm;
  let sum = 0;
  let count = 0;
  for (const ch of OPTICAL_CENTER_PROBES) {
    try {
      const glyph = font.layout(ch).glyphs[0];
      if (!glyph || glyph.id === 0) continue;
      const bbox = glyph.bbox;
      if (!bbox || !Number.isFinite(bbox.minY) || !Number.isFinite(bbox.maxY)) continue;
      sum += (bbox.minY + bbox.maxY) / 2 / upm;
      count++;
    } catch {
      // Probe shaping is best-effort; missing or malformed glyphs fall back below.
    }
  }
  const ratio = count > 0 ? sum / count : (font.ascent + font.descent) / 2 / upm;
  if (!Number.isFinite(ratio)) return DEFAULT_OPTICAL_CENTER;
  return Math.max(0.1, Math.min(0.6, ratio));
}

function validateDef(def: FontFaceDef, expectedId?: string): void {
  if (!def || typeof def !== "object") throw new TypeError("@faslide/fonts: FontFaceDef must be an object");
  if (typeof def.id !== "string" || def.id.length === 0) throw new Error("@faslide/fonts: FontFaceDef.id must be a non-empty string");
  if (expectedId !== undefined && def.id !== expectedId) {
    throw new Error(`@faslide/fonts: faces key "${expectedId}" does not match FontFaceDef.id "${def.id}"`);
  }
  if (typeof def.source !== "string" || def.source.length === 0) {
    throw new Error(`@faslide/fonts: face "${def.id}" is missing source`);
  }
  if (def.format !== "ttf" && def.format !== "otf") {
    throw new Error(`@faslide/fonts: face "${def.id}" has unsupported format=${String(def.format)} (expected "ttf" or "otf")`);
  }
}

async function readFaceBytes(
  key: string,
  def: FontFaceDef,
  loadBytes?: (source: string) => Promise<Uint8Array | null | undefined>,
): Promise<Uint8Array> {
  if (!loadBytes) {
    throw new Error(
      `@faslide/fonts: face "${key}" source "${def.source}" has no loadBytes provider; inject an on-demand byte loader`,
    );
  }
  let loaded: Uint8Array | null | undefined;
  try {
    loaded = await loadBytes(def.source);
  } catch (error) {
    throw new Error(
      `@faslide/fonts: face "${key}" failed to load (${def.source}): ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  if (loaded == null) {
    throw new Error(
      `@faslide/fonts: face "${key}" failed to load: loader returned nothing for "${def.source}"`,
    );
  }
  if (!(loaded instanceof Uint8Array)) throw new TypeError(`@faslide/fonts: loader for face "${key}" must return Uint8Array`);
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
      `@faslide/fonts: face "${key}" (${def.source}) is not a supported static TTF/OTF: ${error instanceof Error ? error.message : String(error)}`,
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
      `@faslide/fonts: face "${key}" (${def.source}) failed to parse: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  const { unitsPerEm, ascent, descent, lineGap } = font;
  if (!Number.isInteger(unitsPerEm) || unitsPerEm <= 0) {
    throw new Error(`@faslide/fonts: face "${key}" has invalid unitsPerEm (${String(unitsPerEm)})`);
  }
  for (const [name, value] of [
    ["ascent", ascent],
    ["descent", descent],
    ["lineGap", lineGap],
  ] as const) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`@faslide/fonts: face "${key}" has invalid ${name} (${String(value)})`);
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
    opticalCenterRatio: opticalCenterRatio(font),
    legacyKern: Boolean(readSfntTables(bytes)["kern"]),
    embeddable: permission.ok,
    fsType: info.fsType,
  };
}

/**
 * 加载 `faces` 中的每个 face（以 face id 为键的记录，或使用 `def.id` 的数组）。
 * 所有 source（包括 `builtin:<file>` 约定引用）都必须由 `loadBytes` 按需返回字节；
 * 未提供 loader 或 loader 返回空值都明确失败；所有字体字节均由调用方按需提供。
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
      if (!def || typeof def !== "object") throw new TypeError("@faslide/fonts: faces array items must be FontFaceDef objects");
      entries.push({ key: def.id, def });
    }
  } else if (faces && typeof faces === "object") {
    for (const [key, def] of Object.entries(faces)) entries.push({ key, def });
  } else {
    throw new TypeError("@faslide/fonts: faces must be Record<string, FontFaceDef> or FontFaceDef[]");
  }
  const seen = new Set<string>();
  for (const { key, def } of entries) {
    validateDef(def, Array.isArray(faces) ? undefined : key);
    if (seen.has(key)) throw new Error(`@faslide/fonts: duplicate face id "${key}"`);
    seen.add(key);
  }
  const loaded = new Map<string, FontFaceRuntime>();
  for (const { key, def } of entries) {
    loaded.set(key, await loadOne(key, def, loadBytes));
  }
  return {
    get(faceId: string): FontFaceRuntime {
      const runtime = loaded.get(faceId);
      if (!runtime) throw new Error(`@faslide/fonts: font face "${faceId}" was not found`);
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
