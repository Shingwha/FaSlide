/**
 * Low-level SFNT (TrueType) table access shared by the registry, subsetter and EOT builder.
 *
 * The subsetter / name-normalisation / EOT layout are adapted from the MIT-licensed
 * open-pptd `packages/model/font.js` (checksum and cmap handling corrected here); nothing
 * is imported from that project at runtime.
 */

export interface SfntTableRecord {
  offset: number;
  length: number;
}

export type SfntTables = Record<string, SfntTableRecord>;

/** Parsed metadata needed to fill the EOT header and to describe a face. */
export interface SfntInfo {
  fsType: number;
  weight: number;
  italic: boolean;
  panose: Uint8Array;
  unicodeRanges: [number, number, number, number];
  codePageRanges: [number, number];
  checkSumAdjustment: number;
  /** Canonical registered family: name ID 16 (typographic family) when present, else ID 1. */
  family: string;
  subfamily: string;
}

export function dataView(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

export function u16le(v: number): Uint8Array {
  const b = new Uint8Array(2);
  dataView(b).setUint16(0, v & 0xffff, true);
  return b;
}

export function u32le(v: number): Uint8Array {
  const b = new Uint8Array(4);
  dataView(b).setUint32(0, v >>> 0, true);
  return b;
}

export function concatBytes(chunks: readonly Uint8Array[]): Uint8Array {
  let length = 0;
  for (const c of chunks) length += c.length;
  const out = new Uint8Array(length);
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

function tagAt(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!, bytes[offset + 3]!);
}

/** Read and bounds-check an SFNT table directory. */
export function readSfntTables(bytes: Uint8Array): SfntTables {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) {
    throw new Error("不是有效的 SFNT/TTF 数据（长度不足 12 字节）");
  }
  const view = dataView(bytes);
  const numTables = view.getUint16(4, false);
  if (numTables === 0 || 12 + numTables * 16 > bytes.length) {
    throw new Error(`不是有效的 SFNT/TTF 数据（numTables=${numTables} 超出文件长度）`);
  }
  const tables: SfntTables = Object.create(null) as SfntTables;
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    const tag = tagAt(bytes, rec);
    const offset = view.getUint32(rec + 8, false);
    const length = view.getUint32(rec + 12, false);
    if (offset + length > bytes.length) {
      throw new Error(`字体表 "${tag}" 越界（offset=${offset}, length=${length}, file=${bytes.length}）`);
    }
    tables[tag] = { offset, length };
  }
  return tables;
}

function getTableBytes(bytes: Uint8Array, rec: SfntTableRecord): Uint8Array {
  return bytes.subarray(rec.offset, rec.offset + rec.length);
}

/**
 * Decode a `name` table entry (UTF-16BE). Prefers Windows Unicode en-US, then other
 * Windows Unicode languages, then Unicode-platform records.
 */
export function nameString(bytes: Uint8Array, nameT: SfntTableRecord, nameID: number): string | null {
  if (nameT.length < 6) return null;
  const base = nameT.offset;
  const view = dataView(bytes);
  const count = view.getUint16(base + 2, false);
  const stringOffset = view.getUint16(base + 4, false);
  const limit = base + nameT.length;
  let bestScore = -1;
  let best: string | null = null;
  for (let i = 0; i < count; i++) {
    const rec = base + 6 + i * 12;
    if (rec + 12 > limit) break;
    const platformID = view.getUint16(rec, false);
    const encodingID = view.getUint16(rec + 2, false);
    const languageID = view.getUint16(rec + 4, false);
    const id = view.getUint16(rec + 6, false);
    if (id !== nameID) continue;
    let score = -1;
    if (platformID === 3 && (encodingID === 1 || encodingID === 10)) {
      score = languageID === 0x0409 ? 100 : 50;
    } else if (platformID === 0) {
      score = 40;
    } else {
      continue;
    }
    const length = view.getUint16(rec + 8, false);
    const offset = view.getUint16(rec + 10, false);
    const start = base + stringOffset + offset;
    if (start + length > limit || length % 2 !== 0) continue;
    let s = "";
    for (let k = 0; k < length; k += 2) s += String.fromCharCode(view.getUint16(start + k, false));
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

/** Read raw metadata from OS/2, head and name directly from the font bytes. */
export function parseFontInfo(bytes: Uint8Array): SfntInfo {
  const tables = readSfntTables(bytes);
  const os2T = tables["OS/2"];
  const headT = tables.head;
  const nameT = tables.name;
  if (!os2T || !headT || !nameT) {
    throw new Error("字体缺少 OS/2 / head / name 表，无法解析元数据或嵌入");
  }
  if (os2T.length < 42 || headT.length < 12) {
    throw new Error("字体 OS/2 或 head 表长度异常");
  }
  const os2 = dataView(getTableBytes(bytes, os2T));
  const head = dataView(getTableBytes(bytes, headT));
  const weight = os2.getUint16(4, false);
  const fsType = os2.getUint16(8, false);
  const panose = new Uint8Array(os2.buffer, os2.byteOffset + 32, 10).slice();
  const unicodeRanges: [number, number, number, number] = [
    os2T.length >= 46 ? os2.getUint32(42, false) : 0,
    os2T.length >= 50 ? os2.getUint32(46, false) : 0,
    os2T.length >= 54 ? os2.getUint32(50, false) : 0,
    os2T.length >= 58 ? os2.getUint32(54, false) : 0,
  ];
  const codePageRanges: [number, number] = [
    os2T.length >= 82 ? os2.getUint32(78, false) : 0,
    os2T.length >= 86 ? os2.getUint32(82, false) : 0,
  ];
  const fsSelection = os2T.length >= 64 ? os2.getUint16(62, false) : 0;
  const fam16 = nameString(bytes, nameT, 16);
  const fam1 = nameString(bytes, nameT, 1);
  const family = fam16 || fam1 || "Unknown";
  const subfamily = nameString(bytes, nameT, 2) || "Regular";
  return {
    fsType,
    weight,
    italic: (fsSelection & 0x0001) !== 0,
    panose,
    unicodeRanges,
    codePageRanges,
    checkSumAdjustment: head.getUint32(8, false),
    family,
    subfamily,
  };
}

/**
 * Old-style family normalisation used by the reference embedder: when a font exposes a
 * typographic family (ID 16) and its legacy Windows family (ID 1) is just that name plus a
 * style suffix, rewrite Windows ID 1 to the typographic family and ID 2 to "Regular".
 * Returns the new table, or null when the name table should stay untouched.
 */
function normalizedNameTable(bytes: Uint8Array, nameT: SfntTableRecord): Uint8Array | null {
  const fam16 = nameString(bytes, nameT, 16);
  const fam1 = nameString(bytes, nameT, 1);
  if (!fam16 || !fam1 || fam16 === fam1 || !fam1.startsWith(fam16)) return null;

  const nameLen = nameT.length;
  const base = nameT.offset;
  const view = dataView(bytes);
  const count = view.getUint16(base + 2, false);
  const stringOffset = view.getUint16(base + 4, false);
  if (6 + count * 12 > nameLen) throw new Error("name 表记录数越界");
  const storage: Uint8Array[] = [];
  let storageLen = 0;
  const add = (data: Uint8Array): number => {
    const off = storageLen;
    storage.push(data);
    storageLen += data.length;
    return off;
  };
  const utf16 = (s: string): Uint8Array => {
    const b = new Uint8Array(s.length * 2);
    const v = dataView(b);
    for (let i = 0; i < s.length; i++) v.setUint16(i * 2, s.charCodeAt(i), false);
    return b;
  };
  const newId1 = add(utf16(fam16));
  const newId2 = add(utf16("Regular"));
  const records: { pid: number; eid: number; lid: number; nid: number; length: number; offset: number }[] = [];
  for (let i = 0; i < count; i++) {
    const rec = base + 6 + i * 12;
    const pid = view.getUint16(rec, false);
    const eid = view.getUint16(rec + 2, false);
    const lid = view.getUint16(rec + 4, false);
    const nid = view.getUint16(rec + 6, false);
    const length = view.getUint16(rec + 8, false);
    const off = view.getUint16(rec + 10, false);
    if (pid === 3 && eid === 1 && lid === 0x0409 && (nid === 1 || nid === 2)) {
      records.push({
        pid,
        eid,
        lid,
        nid,
        length: (nid === 1 ? fam16.length : "Regular".length) * 2,
        offset: nid === 1 ? newId1 : newId2,
      });
    } else {
      const start = stringOffset + off;
      if (start + length > nameLen) throw new Error("name 表字符串越界");
      records.push({ pid, eid, lid, nid, length, offset: add(getTableBytes(bytes, { offset: base + start, length })) });
    }
  }
  const headerLen = 6 + count * 12;
  const out = new Uint8Array(headerLen + storageLen);
  const ov = dataView(out);
  ov.setUint16(0, 0, false);
  ov.setUint16(2, count, false);
  ov.setUint16(4, headerLen, false);
  records.forEach((r, i) => {
    const p = 6 + i * 12;
    ov.setUint16(p, r.pid, false);
    ov.setUint16(p + 2, r.eid, false);
    ov.setUint16(p + 4, r.lid, false);
    ov.setUint16(p + 6, r.nid, false);
    ov.setUint16(p + 8, r.length, false);
    ov.setUint16(p + 10, r.offset, false);
  });
  let p = headerLen;
  for (const chunk of storage) {
    out.set(chunk, p);
    p += chunk.length;
  }
  return out;
}

/** Checksum of 4-byte-aligned data (missing tail bytes count as zero). */
export function sfntChecksum(data: Uint8Array, zeroHeadAdjustment = false): number {
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    let word: number;
    if (i + 4 <= data.length) {
      word = dataView(data).getUint32(i, false);
    } else {
      word = 0;
      for (let k = 0; k < 4; k++) word = ((word << 8) | (i + k < data.length ? data[i + k]! : 0)) >>> 0;
    }
    if (zeroHeadAdjustment && i === 8) word = 0;
    sum = (sum + word) >>> 0;
  }
  return sum;
}

/**
 * Assemble an sfnt font from tables: sorted directory, 4-byte padding, per-table and
 * whole-font checksums with a freshly computed head.checkSumAdjustment.
 * `sfntVersion` defaults to TrueType (0x00010000); pass 0x4f54544f ("OTTO") for CFF/OpenType.
 */
export function assembleSfnt(tables: Record<string, Uint8Array>, sfntVersion = 0x00010000): Uint8Array {
  const tags = Object.keys(tables).sort();
  const numTables = tags.length;
  const headerSize = 12 + numTables * 16;
  const records = tags.map((tag) => {
    const raw = tables[tag]!;
    const padded = new Uint8Array((raw.length + 3) & ~3);
    padded.set(raw);
    if (tag === "head" && padded.length >= 12) dataView(padded).setUint32(8, 0, false);
    return { tag, data: padded, rawLen: raw.length, offset: 0, checksum: 0 };
  });
  let offset = headerSize;
  for (const r of records) {
    r.offset = offset;
    r.checksum = sfntChecksum(r.data, r.tag === "head");
    offset += r.data.length;
  }
  const out = new Uint8Array(offset);
  const ov = dataView(out);
  ov.setUint32(0, sfntVersion >>> 0, false);
  ov.setUint16(4, numTables, false);
  let power = 1;
  let selector = 0;
  while (power * 2 <= numTables) {
    power *= 2;
    selector++;
  }
  ov.setUint16(6, power * 16, false);
  ov.setUint16(8, selector, false);
  ov.setUint16(10, numTables * 16 - power * 16, false);
  records.forEach((r, i) => {
    const p = 12 + i * 16;
    for (let k = 0; k < 4; k++) out[p + k] = r.tag.charCodeAt(k);
    ov.setUint32(p + 4, r.checksum, false);
    ov.setUint32(p + 8, r.offset, false);
    ov.setUint32(p + 12, r.rawLen, false);
    out.set(r.data, r.offset);
  });
  const headRec = records.find((r) => r.tag === "head");
  if (headRec) {
    const total = sfntChecksum(out);
    const adjustment = (0xb1b0afba - total) >>> 0;
    ov.setUint32(headRec.offset + 8, adjustment, false);
  }
  return out;
}

/**
 * Apply the legacy family-name normalisation by rebuilding the whole sfnt (checksums are
 * recomputed). Returns null when no change is needed; the input bytes are never mutated.
 */
export function normalizeFontNames(bytes: Uint8Array): Uint8Array | null {
  const tables = readSfntTables(bytes);
  const nameT = tables.name;
  if (!nameT) return null;
  const nameOut = normalizedNameTable(bytes, nameT);
  if (!nameOut) return null;
  const patched: Record<string, Uint8Array> = {};
  for (const [tag, rec] of Object.entries(tables)) {
    patched[tag] = getTableBytes(bytes, rec).slice();
  }
  patched.name = nameOut;
  // 保留原 sfnt 版本标签（OTTO / 0x00010000 / "true"），避免重写 name 表时把 CFF OTF 改成 TrueType。
  return assembleSfnt(patched, dataView(bytes).getUint32(0, false));
}

/** Name table to place in an embedded font: normalised when needed, otherwise an exact copy. */
export function embeddingNameTable(bytes: Uint8Array, tables: SfntTables = readSfntTables(bytes)): Uint8Array {
  const nameT = tables.name;
  if (!nameT) throw new Error("字体缺少 name 表，无法嵌入");
  return normalizedNameTable(bytes, nameT) ?? getTableBytes(bytes, nameT).slice();
}
