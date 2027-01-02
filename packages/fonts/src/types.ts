import type { FontFaceDef } from "@faslide/ir";


/** Loaded, ready-to-use font face (see ref/interfaces.md §2). */
export interface FontFaceRuntime {
  def: FontFaceDef;
  bytes: Uint8Array;
  /** SHA-256 of the original loaded bytes, lowercase hex. */
  hash: string;
  /** Registered family name shared with the embedded EOT/name tables (ID 16 preferred over ID 1). */
  familyName: string;
  subfamilyName: string;
  unitsPerEm: number;
  /** Font units, positive. */
  ascent: number;
  /** Font units, negative. */
  descent: number;
  lineGap: number;
  /**
   * Distance from the baseline to the font's optical vertical centre, in em units (positive up).
   * Derived from common CJK probe glyph bounding boxes when present, otherwise the hhea midpoint.
   */
  opticalCenterRatio: number;
  /** Whether the face carries a legacy `kern` table, which is what PowerPoint kerns from. */
  legacyKern: boolean;
  /** Whether `fsType` permits outline embedding (see checkEmbeddable). */
  embeddable: boolean;
  /** Raw OS/2 fsType bit field. */
  fsType: number;
}

export interface FontRegistry {
  /** Return the loaded face; throws when the id is unknown. */
  get(faceId: string): FontFaceRuntime;
  has(faceId: string): boolean;
  faceIds(): string[];
}

export interface ShapedGlyph {
  glyphId: number;
  /** Cluster index in the input string (UTF-16 code-unit offset, HarfBuzz default clustering). */
  cluster: number;
  /** Horizontal advance in px at the requested font size, including tracking on non-final glyphs. */
  xAdvance: number;
  yAdvance: number;
  xOffset: number;
  yOffset: number;
}

export interface ShapedRun {
  glyphs: ShapedGlyph[];
  /** Sum of `glyphs[i].xAdvance`. */
  advance: number;
  fontFaceId: string;
}

/* -------------------------------------------------------------------------- */
/* 字体库注册表与缓存/下载（Node 侧）                                            */
/* -------------------------------------------------------------------------- */

/**
 * `assets/fonts/registry.json` 中的一款字体库字体。注册表只携带元数据与下载源，
 * 仓库与发布包只携带元数据；字体字节按需从缓存读取或经 URL 下载。
 */
export interface BuiltinFontEntry {
  /** 中文展示名，也是注册表查找键。 */
  key: string;
  /** 嵌入注册族名（对应字体 name 表 ID16/ID1），PowerPoint 按此匹配。 */
  family: string;
  /** 缓存文件名（`<home>/assets/fonts/<file>`），也是注册表查找与下载落盘的文件名。 */
  file: string;
  url: string;
  mirrors: string[];
  aliases?: string[];
  category: string;
  style: string;
  usage: string;
  license: string;
  subset: boolean;
  weight: number;
  italic: boolean;
  fsType: number;
  size: number;
}

/** 系统字体参考项：仅声明，不提供字节、不嵌入。 */
export interface SystemFontEntry {
  key: string;
  family: string;
  platform: string;
  style: string;
  usage: string;
}

export interface FontLibraryRegistry {
  note?: string;
  fonts: BuiltinFontEntry[];
  systemFonts: SystemFontEntry[];
}

export type FontLibraryEntry = BuiltinFontEntry | SystemFontEntry;

/** A library font reference is its exact registered family name. */
export type FontLibraryRef = string;

/** 只涉及本机目录的字体库选项。 */
export interface FontLibraryLocationOptions {
  /** 覆盖 FaSlide home（默认 `FASLIDE_HOME`，否则 `~/.faslide`）；缓存位于 `<home>/assets/fonts`。 */
  home?: string;
}

/** `resolveLibraryFontBytes` 的解析/下载选项。 */
export interface FontLibraryOptions extends FontLibraryLocationOptions {
  /** 注入的 fetch（测试/离线适配器）；默认使用 `globalThis.fetch`。 */
  fetch?: typeof fetch;
  /** 是否允许缺失时联网下载；默认 true。 */
  allowDownload?: boolean;
  /** 单个下载响应允许的最大字节数；默认 64 MiB。 */
  maxDownloadBytes?: number;
  /** 单个下载源（响应头 + 响应体）的超时毫秒数；默认 120000。 */
  downloadTimeoutMs?: number;
}

/** 可用性只有三种真实状态：本机缓存命中、注册表提供下载源、无字节可用（系统参考项/未知引用）。 */
export type FontLibraryAvailabilityStatus = "cached" | "downloadable" | "missing";

export interface FontLibraryAvailability {
  status: FontLibraryAvailabilityStatus;
  /** 命中的内置或系统注册项；未知引用为 null。 */
  entry: FontLibraryEntry | null;
  /** 内置字体的注册文件名；系统字体/未知引用为 null。 */
  file: string | null;
  /** `cached` 时实际存在的缓存磁盘路径，其余为 null。 */
  path: string | null;
  /** 内置字体的缓存目标路径（`cached` 时为实际路径）；其余为 null。 */
  cachePath: string | null;
  /** 注册表给出的有序下载源（主 URL + 镜像）；系统字体/未知引用为空。 */
  sources: string[];
  /** 注册表是否提供至少一个下载源。 */
  downloadable: boolean;
}

/** 一次下载尝试的结果（用于失败错误与诊断）。 */
export interface FontLibraryDownloadAttempt {
  url: string;
  ok: boolean;
  /** `ok === false` 时的失败原因。 */
  error?: string;
}

export type { FontFaceDef };
