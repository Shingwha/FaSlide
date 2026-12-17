/**
 * EOT v2.2 ("Embedded OpenType", the payload of PPTX `.fntdata` font parts) wrapping and
 * OS/2 fsType permission checks. Layout follows the proven companion EOT writer of the
 * MIT-licensed open-pptd project (read-only reference); this is an independent module.
 */
import {
  concatBytes,
  dataView,
  normalizeFontNames,
  parseFontInfo,
  u16le,
  u32le,
  type SfntInfo,
} from "./sfnt";
import { compressMtx } from "./mtx";

/** EOT Version field for v2.2 (major 2, minor 2). */
export const EOT_VERSION_2_2 = 0x00020002;
/** EOT Flags bit: FontData is a subset. */
export const EOT_FLAG_SUBSET = 0x00000001;
/** EOT Flags bit: FontData is MicroType Express compressed (used by native PowerPoint). */
export const EOT_FLAG_COMPRESSED = 0x00000004;

/**
 * Check whether an OS/2 fsType value allows embedding outlines in a PPTX font part.
 * - bit 1 (0x0002, Restricted License) forbids embedding.
 * - bit 9 (0x0200, Bitmap embedding only) forbids outline embedding.
 * Installable (0x0000), Preview & Print (0x0004), Editable (0x0008) and the
 * no-subsetting bit (0x0100, embedding still allowed) pass.
 */
export function checkEmbeddable(fsType: number): { ok: boolean; reason?: string } {
  if ((fsType & 0x0002) !== 0) {
    return {
      ok: false,
      reason: `字体 fsType=0x${(fsType & 0xffff).toString(16).padStart(4, "0")} 含 Restricted License 位（0x0002），禁止嵌入`,
    };
  }
  if ((fsType & 0x0200) !== 0) {
    return {
      ok: false,
      reason: `字体 fsType=0x${(fsType & 0xffff).toString(16).padStart(4, "0")} 含 Bitmap embedding only 位（0x0200），不允许嵌入 TrueType 轮廓`,
    };
  }
  return { ok: true };
}

function utf16leName(s: string): Uint8Array {
  // UTF-16LE code units plus a trailing NUL; EOT size fields include the NUL.
  const out = new Uint8Array((s.length + 1) * 2);
  const view = dataView(out);
  for (let i = 0; i < s.length; i++) view.setUint16(i * 2, s.charCodeAt(i), true);
  return out;
}

function normalizeForEot(ttf: Uint8Array, info: SfntInfo | null): { bytes: Uint8Array; meta: SfntInfo } {
  const normalised = normalizeFontNames(ttf);
  if (normalised) {
    return { bytes: normalised, meta: parseFontInfo(normalised) };
  }
  return { bytes: ttf, meta: info ?? parseFontInfo(ttf) };
}

/**
 * Wrap TTF bytes into uncompressed EOT v2.2. When the font exposes a Windows family name that
 * only adds a style suffix to the typographic family (name ID 16), the Windows name IDs are
 * normalised first so the embedded registration name and the EOT header agree.
 *
 * @param ttf TrueType font data.
 * @param info Optional pre-parsed metadata for `ttf` (recomputed if names get normalised).
 * @param flags EOT Flags (0 for uncompressed full font; MTX flags are set by buildCompressedEot).
 */
export function buildEot(ttf: Uint8Array, info: SfntInfo | null = null, flags = 0): Uint8Array {
  const prepared = normalizeForEot(ttf, info);
  return wrapEotPayload(prepared.bytes, prepared.meta, flags);
}

/**
 * Compress a TrueType-flavoured sfnt to MTX and wrap it as EOT v2.2.
 * Native PowerPoint writes Flags 0x4 (full) or 0x5 (subset) for compressed payloads.
 */
export function buildCompressedEot(ttf: Uint8Array, info: SfntInfo | null = null, flags = EOT_FLAG_COMPRESSED): Uint8Array {
  const prepared = normalizeForEot(ttf, info);
  return wrapEotPayload(compressMtx(prepared.bytes), prepared.meta, flags);
}

function wrapEotPayload(payload: Uint8Array, meta: SfntInfo, flags: number): Uint8Array {
  const headerChunks: Uint8Array[] = [
    u32le(0), // EOTSize (patched below)
    u32le(0), // FontDataSize (patched below)
    u32le(EOT_VERSION_2_2),
    u32le(flags),
    meta.panose, // 10 bytes PANOSE
    new Uint8Array([0x86, meta.italic ? 1 : 0]), // charset 134 (GB2312/Chinese), italic flag
    u32le(meta.weight),
    u16le(meta.fsType),
    u16le(0x504c), // MagicNumber "LP" little-endian
    ...meta.unicodeRanges.map(u32le),
    ...meta.codePageRanges.map(u32le),
    u32le(meta.checkSumAdjustment),
    new Uint8Array(16), // Reserved1..4
    u16le(0), // Padding1
  ];
  const versionName = "Version 1.0";
  for (const s of [meta.family, meta.subfamily, versionName, `${meta.family} ${meta.subfamily}`]) {
    const encoded = utf16leName(s);
    headerChunks.push(u16le(encoded.length), encoded, u16le(0));
  }
  headerChunks.push(
    u16le(0), // RootStringSize
    u32le(0x50475342), // RootStringCheckSum "BSGP"
    u32le(0x000004e4), // EUDCCodePage
    u16le(0), // Padding6
    u16le(0), // SignatureSize
    u32le(0), // EUDCFlags
    u32le(0), // EUDCFontSize
  );
  const header = concatBytes(headerChunks);
  const eot = new Uint8Array(header.length + payload.length);
  eot.set(header, 0);
  eot.set(payload, header.length);
  const view = dataView(eot);
  view.setUint32(0, eot.length, true);
  view.setUint32(4, payload.length, true);
  return eot;
}
