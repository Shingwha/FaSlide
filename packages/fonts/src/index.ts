/**
 * @faslide/fonts — font loading, real HarfBuzz shaping, SVG glyph outlines and
 * PPTX `.fntdata` (subset/complete TrueType + MicroType Express compressed EOT v2.2; legacy raw EOT for CFF/OTF) embedding.
 * Node 侧另提供 27 款字体库注册表读取、查找、可用性探测与按需缓存/下载解析（不随包分发任何字体字节）。
 */
export type {
  BuiltinFontEntry,
  FontFaceDef,
  FontFaceRuntime,
  FontLibraryAvailability,
  FontLibraryAvailabilityStatus,
  FontLibraryDownloadAttempt,
  FontLibraryEntry,
  FontLibraryLocationOptions,
  FontLibraryOptions,
  FontLibraryRef,
  FontLibraryRegistry,
  FontRegistry,
  ShapedGlyph,
  ShapedRun,
  SystemFontEntry,
} from "./types";
export { loadFontRegistry } from "./registry";
export { glyphSvgPath, shapeText } from "./shaper";
export { checkEmbeddable } from "./eot";
export { buildFntdata } from "./embed";
export {
  DEFAULT_FONT_DOWNLOAD_TIMEOUT_MS,
  FontLibraryError,
  MAX_FONT_DOWNLOAD_BYTES,
  defaultFontLibraryHome,
  findFontLibraryEntry,
  fontLibraryCacheDir,
  isBuiltinFontEntry,
  libraryFontAvailability,
  loadFontLibraryRegistry,
  resolveLibraryFontBytes,
  type FontLibraryErrorCode,
} from "./library";
