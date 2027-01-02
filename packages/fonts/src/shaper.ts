/**
 * Real HarfBuzz shaping (harfbuzzjs WASM) and outline extraction.
 * HarfBuzz shapes at `unitsPerEm` scale so positions stay integral in font units; results
 * are then converted to logical px with the floating-point factor `fontSize / unitsPerEm`.
 */
import * as hb from "harfbuzzjs";
import { dataView, readSfntTables } from "./sfnt";
import type { FontFaceRuntime, ShapedGlyph, ShapedRun } from "./types";

interface HarfBuzzContext {
  blob: hb.Blob;
  face: hb.Face;
  font: hb.Font;
  numGlyphs: number;
}

const contexts = new WeakMap<FontFaceRuntime, HarfBuzzContext>();

function assertRuntime(font: FontFaceRuntime): void {
  if (!font || typeof font !== "object" || !(font.bytes instanceof Uint8Array) || !font.def) {
    throw new TypeError("@faslide/fonts: 需要由 loadFontRegistry 返回的 FontFaceRuntime");
  }
  if (!Number.isInteger(font.unitsPerEm) || font.unitsPerEm <= 0) {
    throw new Error(`@faslide/fonts: 字体 "${font.def.id}" 的 unitsPerEm 非法`);
  }
}

function contextFor(font: FontFaceRuntime): HarfBuzzContext {
  assertRuntime(font);
  const cached = contexts.get(font);
  if (cached) return cached;
  let numGlyphs = 0;
  const tables = readSfntTables(font.bytes);
  const maxp = tables.maxp;
  if (maxp && maxp.length >= 6) numGlyphs = dataView(font.bytes).getUint16(maxp.offset + 4, false);
  if (numGlyphs <= 0) throw new Error(`@faslide/fonts: 字体 "${font.def.id}" 的 maxp.numGlyphs 非法`);
  const blob = new hb.Blob(font.bytes);
  const face = new hb.Face(blob);
  const hbFont = new hb.Font(face);
  hbFont.setScale(font.unitsPerEm, font.unitsPerEm);
  const ctx: HarfBuzzContext = { blob, face, font: hbFont, numGlyphs };
  contexts.set(font, ctx);
  return ctx;
}

function assertFontSize(fontSize: number): void {
  if (typeof fontSize !== "number" || !Number.isFinite(fontSize) || fontSize <= 0) {
    throw new RangeError(`@faslide/fonts: fontSize 必须是有限正数（收到 ${String(fontSize)}）`);
  }
}

/**
 * Shape a single horizontal run with HarfBuzz.
 *
 * - Buffer direction/script/language are derived by HarfBuzz `guessSegmentProperties()`;
 *   mixed Chinese/Latin text is shaped in one buffer and keeps kerning and default ligatures
 *   (e.g. Latin `AV` kerning, `ffi`/`fi` ligatures) for every bundled font.
 * - `tracking` (logical px, may be negative) is added to `xAdvance` of every glyph except the
 *   final one, i.e. once between each pair of shaped glyphs. Ligature glyphs count as one
 *   glyph. `advance` is the exact left-to-right sum of the returned `xAdvance` values.
 * - `options.kerning` / `options.ligatures` disable GPOS/legacy kerning and GSUB ligatures
 *   for renderers (PowerPoint) that do not apply them.
 * - Coordinates are y-up and already scaled to px at `fontSize`. Missing characters stay in
 *   the run as glyphId 0 (.notdef); nothing is dropped or substituted here.
 */
export interface ShapeTextOptions {
  kerning?: boolean;
  ligatures?: boolean;
}

const LIGATURE_FEATURES = ["liga", "clig", "dlig", "hlig"] as const;

export function shapeText(
  font: FontFaceRuntime,
  text: string,
  fontSize: number,
  tracking = 0,
  options: ShapeTextOptions = {},
): ShapedRun {
  if (typeof text !== "string") throw new TypeError("@faslide/fonts: text 必须是 string");
  assertFontSize(fontSize);
  if (typeof tracking !== "number" || !Number.isFinite(tracking)) {
    throw new RangeError(`@faslide/fonts: tracking 必须是有限数值（收到 ${String(tracking)}）`);
  }
  const ctx = contextFor(font);
  if (text.length === 0) return { glyphs: [], advance: 0, fontFaceId: font.def.id };
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  const features: hb.Feature[] = [];
  if (options.kerning === false) features.push(new hb.Feature("kern", 0));
  if (options.ligatures === false) {
    for (const tag of LIGATURE_FEATURES) features.push(new hb.Feature(tag, 0));
  }
  hb.shape(ctx.font, buffer, features);
  const infos = buffer.getGlyphInfos();
  const positions = buffer.getGlyphPositions();
  if (infos.length !== positions.length) {
    throw new Error("@faslide/fonts: HarfBuzz 返回的 glyph info/position 数量不一致");
  }
  const scale = fontSize / font.unitsPerEm;
  const glyphs: ShapedGlyph[] = [];
  for (let i = 0; i < infos.length; i++) {
    const info = infos[i]!;
    const pos = positions[i]!;
    let xAdvance = pos.xAdvance * scale;
    if (i < infos.length - 1) xAdvance += tracking;
    glyphs.push({
      glyphId: info.codepoint,
      cluster: info.cluster,
      xAdvance,
      yAdvance: pos.yAdvance * scale,
      xOffset: pos.xOffset * scale,
      yOffset: pos.yOffset * scale,
    });
  }
  let advance = 0;
  for (const g of glyphs) advance += g.xAdvance;
  return { glyphs, advance, fontFaceId: font.def.id };
}

const PATH_DIGITS = 1e4;

function formatPathNumber(value: number): string {
  if (!Number.isFinite(value)) throw new Error("@faslide/fonts: 字形路径出现非有限坐标");
  const rounded = Math.round(value * PATH_DIGITS) / PATH_DIGITS;
  if (rounded === 0) return "0"; // also normalises -0
  return String(rounded);
}

/**
 * SVG path data for one glyph: origin at baseline-left, y pointing down, coordinates already
 * scaled to px at `fontSize`. TrueType quadratic segments come out as `Q`; cubic as `C`.
 * Empty glyphs (e.g. space) return `""`. Coordinates are rounded to 4 decimal places.
 */
export function glyphSvgPath(font: FontFaceRuntime, glyphId: number, fontSize: number): string {
  assertFontSize(fontSize);
  if (!Number.isInteger(glyphId) || glyphId < 0) {
    throw new RangeError(`@faslide/fonts: glyphId 必须是非负整数（收到 ${String(glyphId)}）`);
  }
  const ctx = contextFor(font);
  if (glyphId >= ctx.numGlyphs) {
    throw new RangeError(`@faslide/fonts: glyphId ${glyphId} 超出字体 glyph 数 ${ctx.numGlyphs}`);
  }
  const commands = ctx.font.glyphToJson(glyphId);
  if (!Array.isArray(commands) || commands.length === 0) return "";
  const scale = fontSize / font.unitsPerEm;
  const point = (x: number, y: number): string => `${formatPathNumber(x * scale)} ${formatPathNumber(-y * scale)}`;
  const parts: string[] = [];
  for (const cmd of commands) {
    const v = cmd.values;
    switch (cmd.type) {
      case "M":
      case "L":
        if (v.length !== 2) throw new Error(`@faslide/fonts: 非法 ${cmd.type} 命令`);
        parts.push(`${cmd.type} ${point(v[0]!, v[1]!)}`);
        break;
      case "Q":
        if (v.length !== 4) throw new Error("@faslide/fonts: 非法 Q 命令");
        parts.push(`Q ${point(v[0]!, v[1]!)} ${point(v[2]!, v[3]!)}`);
        break;
      case "C":
        if (v.length !== 6) throw new Error("@faslide/fonts: 非法 C 命令");
        parts.push(`C ${point(v[0]!, v[1]!)} ${point(v[2]!, v[3]!)} ${point(v[4]!, v[5]!)}`);
        break;
      case "Z":
        parts.push("Z");
        break;
      default:
        throw new Error(`@faslide/fonts: HarfBuzz 返回了未知路径命令 "${String(cmd.type)}"`);
    }
  }
  return parts.join(" ");
}
