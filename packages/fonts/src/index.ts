/**
 * @faslide/fonts — font loading, HarfBuzz shaping, SVG glyph outlines and
 * PPTX `.fntdata` embedding (subset/complete TrueType with MTX-compressed EOT v2.2; uncompressed EOT for CFF/OTF).
 * Node 侧提供字体库注册表读取、查找、可用性探测与按需缓存/下载解析；字体字节由缓存或下载提供。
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
export { glyphSvgPath, shapeText, type ShapeTextOptions } from "./shaper";
export { checkEmbeddable } from "./eot";
export { buildFntdata } from "./embed";
export { subsetTrueType, type SubsetResult } from "./subset";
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
