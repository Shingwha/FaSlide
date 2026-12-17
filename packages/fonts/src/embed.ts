/**
 * PPTX `.fntdata` builder: subsetting + EOT v2.2 wrapping.
 */
import type { FontFaceRuntime } from "./types";
import { buildCompressedEot, buildEot, checkEmbeddable, EOT_FLAG_COMPRESSED, EOT_FLAG_SUBSET } from "./eot";
import { parseFontInfo } from "./sfnt";
import { shapeText } from "./shaper";
import { subsetTrueType } from "./subset";

interface UsedInputs {
  codePoints: number[];
  shapedGlyphs: number[];
}

function collectUsedInputs(font: FontFaceRuntime, usedCharacters: Iterable<string | number>): UsedInputs {
  if (usedCharacters == null || typeof (usedCharacters as Iterable<unknown>)[Symbol.iterator] !== "function") {
    throw new TypeError("@faslide/fonts: usedCharacters 必须是可迭代的字符串或 Unicode 码点数字");
  }
  const codePoints = new Set<number>();
  const shapedGlyphs = new Set<number>();
  const addCodePoint = (cp: number): void => {
    if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
      throw new RangeError(`@faslide/fonts: 非法 Unicode 码点 ${String(cp)}`);
    }
    codePoints.add(cp);
  };
  for (const item of usedCharacters) {
    if (typeof item === "number") {
      addCodePoint(item);
    } else if (typeof item === "string") {
      if (item.length === 0) continue;
      for (const ch of item) addCodePoint(ch.codePointAt(0)!);
      // Whole-string items (e.g. a text run) also contribute the exact glyphs HarfBuzz produces,
      // including ligatures and any other substitution glyphs.
      const run = shapeText(font, item, font.unitsPerEm, 0);
      for (const g of run.glyphs) if (g.glyphId > 0) shapedGlyphs.add(g.glyphId);
    } else {
      throw new TypeError(`@faslide/fonts: usedCharacters 元素必须是 string 或 number（收到 ${typeof item}）`);
    }
  }
  return {
    codePoints: [...codePoints].sort((a, b) => a - b),
    shapedGlyphs: [...shapedGlyphs].sort((a, b) => a - b),
  };
}

/**
 * Build the EOT v2.2 payload for a PPTX `ppt/fonts/fontN.fntdata` part.
 *
 * - Refuses fonts whose OS/2 fsType forbids outline embedding (throws, never falls back).
 * - `font.def.format === "otf"` never attempts glyf subsetting: embeds the complete font with
 *   EOT Flags 0 and returns `subset: false` (沿旧 fontToFntdata 的 CFF/OTF 全量嵌入语义).
 * - TTF with `subset !== false` produces a TrueType subset limited to `usedCharacters` plus glyphs
 *   HarfBuzz produces for multi-character string items and GSUB ligature closure; fsType
 *   bit 0x0100 (no subsetting) or an fsType-allowed fallback embeds the full font and returns
 *   `subset: false`.
 * - `subset === false` always embeds the full font with EOT Flags 0; a subset uses Flags 0x1.
 *
 * Output is deterministic for the same runtime and the same `usedCharacters` input: code points
 * are de-duplicated and sorted, so a set of single-character items is independent of iteration
 * order. Multi-character string items additionally contribute the exact glyphs HarfBuzz
 * produces for that whole run (including single/contextual substitutions beyond ligatures), so
 * passing whole runs and passing the same characters one-by-one can differ slightly in size.
 */
export function buildFntdata(
  font: FontFaceRuntime,
  usedCharacters: Iterable<string | number>,
  subset = true,
): { bytes: Uint8Array; subset: boolean } {
  if (!font || typeof font !== "object" || !(font.bytes instanceof Uint8Array) || !font.def) {
    throw new TypeError("@faslide/fonts: 需要由 loadFontRegistry 返回的 FontFaceRuntime");
  }
  const permission = checkEmbeddable(font.fsType);
  if (!permission.ok) {
    throw new Error(
      `@faslide/fonts: 字体 "${font.familyName}"（face "${font.def.id}"）不可嵌入：${permission.reason ?? "fsType 受限"}`,
    );
  }
  const inputs = collectUsedInputs(font, usedCharacters);
  const allowsSubsetting = (font.fsType & 0x0100) === 0;
  if (font.def.format === "ttf" && subset !== false && allowsSubsetting) {
    try {
      const result = subsetTrueType(font.bytes, inputs.codePoints, inputs.shapedGlyphs);
      const info = parseFontInfo(result.ttf);
      return { bytes: buildCompressedEot(result.ttf, info, EOT_FLAG_COMPRESSED | EOT_FLAG_SUBSET), subset: true };
    } catch {
      // Subsetting is only an optimisation when fsType allows outline embedding; fall through
      // to full MTX embedding and report it truthfully via the `subset` flag.
    }
  }
  const info = parseFontInfo(font.bytes);
  if (font.def.format === "ttf") {
    return { bytes: buildCompressedEot(font.bytes, info, EOT_FLAG_COMPRESSED), subset: false };
  }
  return { bytes: buildEot(font.bytes, info, 0), subset: false };
}
