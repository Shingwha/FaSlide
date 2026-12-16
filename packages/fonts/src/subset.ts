/**
 * TrueType (glyf) subsetter. Adapted from the MIT-licensed open-pptd
 * `packages/model/font.js` algorithm, with corrections:
 * - every table checksum (and head.checkSumAdjustment) follows the OpenType specification;
 * - trailing monospaced advances use the last long hMetrics entry, not entry 0;
 * - non-BMP characters are mapped through format 12 cmap subtables;
 * - GSUB LigatureSubst closure keeps glyphs produced by shaping used characters;
 * - layout/hinting tables (GSUB/GPOS/GDEF, prep/fpgm/cvt, DSIG) are dropped as in the reference.
 */
import {
  assembleSfnt,
  concatBytes,
  dataView,
  embeddingNameTable,
  readSfntTables,
  type SfntTableRecord,
  type SfntTables,
} from "./sfnt";

export interface LigatureRule {
  /** Input glyph ids, first component first. */
  components: number[];
  /** Output ligature glyph id. */
  ligature: number;
}

export interface SubsetResult {
  ttf: Uint8Array;
  /** Original glyph id → subset glyph id. */
  glyphMap: Map<number, number>;
  /** Kept original glyph ids, ascending. */
  keptGlyphs: number[];
  /** Ligature glyph ids added by GSUB closure (for diagnostics/tests). */
  ligatureGlyphs: number[];
}

function sliceTable(bytes: Uint8Array, rec: SfntTableRecord): Uint8Array {
  return bytes.subarray(rec.offset, rec.offset + rec.length);
}

/* -------------------------------------------------------------------------- */
/* cmap                                                                       */
/* -------------------------------------------------------------------------- */

interface CmapSubtable {
  offset: number;
  format: number;
}

interface CmapLookup {
  lookup(codePoint: number): number;
  hasFormat12: boolean;
}

export function readCmap(bytes: Uint8Array, cmapT: SfntTableRecord): CmapLookup {
  const view = dataView(bytes);
  const base = cmapT.offset;
  if (cmapT.length < 4) throw new Error("cmap 表长度不足");
  const count = view.getUint16(base + 2, false);
  let full: CmapSubtable | null = null;
  let bmp: CmapSubtable | null = null;
  let fullRank = 0;
  let bmpRank = 0;
  for (let i = 0; i < count; i++) {
    const rec = base + 4 + i * 8;
    if (rec + 8 > base + cmapT.length) break;
    const pid = view.getUint16(rec, false);
    const eid = view.getUint16(rec + 2, false);
    const sub = base + view.getUint32(rec + 4, false);
    if (sub + 4 > base + cmapT.length) continue;
    const format = view.getUint16(sub, false);
    if (format === 12) {
      let rank = 0;
      if (pid === 3 && eid === 10) rank = 100;
      else if (pid === 0 && (eid === 4 || eid === 6)) rank = 90;
      if (rank > fullRank) {
        fullRank = rank;
        full = { offset: sub, format };
      }
    } else if (format === 4) {
      let rank = 0;
      if (pid === 3 && eid === 1) rank = 100;
      else if (pid === 0 && (eid === 0 || eid === 3)) rank = 90;
      if (rank > bmpRank) {
        bmpRank = rank;
        bmp = { offset: sub, format };
      }
    }
  }
  if (!full && !bmp) throw new Error("字体缺少可用的 Unicode cmap（format 4/12）");
  const limit = base + cmapT.length;

  const lookup12 = (sub: CmapSubtable, cp: number): number => {
    const s = sub.offset;
    if (s + 16 > limit) return 0;
    const groups = view.getUint32(s + 12, false);
    let lo = 0;
    let hi = groups - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const g = s + 16 + mid * 12;
      if (g + 12 > limit) return 0;
      const start = view.getUint32(g, false);
      const end = view.getUint32(g + 4, false);
      if (cp < start) hi = mid - 1;
      else if (cp > end) lo = mid + 1;
      else return (view.getUint32(g + 8, false) + (cp - start)) >>> 0;
    }
    return 0;
  };

  const lookup4 = (sub: CmapSubtable, cp: number): number => {
    if (cp < 0 || cp > 0xffff) return 0;
    const s = sub.offset;
    if (s + 14 > limit) return 0;
    const segCount = view.getUint16(s + 6, false) >> 1;
    if (segCount === 0) return 0;
    const endCodes = s + 14;
    const startCodes = endCodes + segCount * 2 + 2;
    const idDeltas = startCodes + segCount * 2;
    const idRangeOffsets = idDeltas + segCount * 2;
    if (idRangeOffsets + segCount * 2 > limit) return 0;
    let lo = 0;
    let hi = segCount - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const endCode = view.getUint16(endCodes + mid * 2, false);
      if (endCode < cp) lo = mid + 1;
      else {
        const startCode = view.getUint16(startCodes + mid * 2, false);
        if (startCode > cp) {
          hi = mid - 1;
          continue;
        }
        const delta = view.getUint16(idDeltas + mid * 2, false);
        const rangeOffsetEntry = idRangeOffsets + mid * 2;
        const rangeOffset = view.getUint16(rangeOffsetEntry, false);
        if (rangeOffset === 0) return (cp + delta) & 0xffff;
        const glyphAddress = rangeOffsetEntry + rangeOffset + (cp - startCode) * 2;
        if (glyphAddress + 2 > limit) return 0;
        const glyph = view.getUint16(glyphAddress, false);
        return glyph === 0 ? 0 : (glyph + delta) & 0xffff;
      }
    }
    return 0;
  };

  return {
    hasFormat12: full !== null,
    lookup(codePoint: number): number {
      if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) return 0;
      let gid = full ? lookup12(full, codePoint) : 0;
      if (gid === 0 && bmp && codePoint <= 0xffff) gid = lookup4(bmp, codePoint);
      return gid;
    },
  };
}

/* -------------------------------------------------------------------------- */
/* GSUB ligature closure                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Parse every LigatureSubst (lookup type 4, including extension type 7) of the GSUB table.
 * This is only used to decide which glyphs a subset must keep; the subsetter itself drops
 * layout tables like the reference implementation.
 */
export function readLigatureRules(bytes: Uint8Array, tables: SfntTables): LigatureRule[] {
  const gsub = tables.GSUB;
  if (!gsub) return [];
  const base = gsub.offset;
  const limit = base + gsub.length;
  const view = dataView(bytes);
  const u16 = (offset: number): number => {
    if (offset < base || offset + 2 > limit) throw new Error("GSUB 越界读取 u16");
    return view.getUint16(offset, false);
  };
  const u32 = (offset: number): number => {
    if (offset < base || offset + 4 > limit) throw new Error("GSUB 越界读取 u32");
    return view.getUint32(offset, false);
  };
  if (gsub.length < 10) return [];
  const rules: LigatureRule[] = [];

  const readCoverage = (offset: number): number[] => {
    const format = u16(offset);
    const glyphs: number[] = [];
    if (format === 1) {
      const count = u16(offset + 2);
      if (offset + 4 + count * 2 > limit) throw new Error("GSUB Coverage 越界");
      for (let i = 0; i < count; i++) glyphs.push(u16(offset + 4 + i * 2));
      return glyphs;
    }
    if (format === 2) {
      const count = u16(offset + 2);
      if (offset + 4 + count * 6 > limit) throw new Error("GSUB Coverage 越界");
      for (let i = 0; i < count; i++) {
        const p = offset + 4 + i * 6;
        const start = u16(p);
        const end = u16(p + 2);
        const startIndex = u16(p + 4);
        for (let g = start; g <= end; g++) glyphs[startIndex + (g - start)] = g;
      }
      return glyphs;
    }
    throw new Error(`GSUB Coverage 格式 ${format} 不支持`);
  };

  const readLigatureSubtable = (sub: number): void => {
    if (u16(sub) !== 1) return; // only LigatureSubstFormat1 exists
    const coverageOffset = u16(sub + 2);
    const ligatureSetCount = u16(sub + 4);
    if (sub + 6 + ligatureSetCount * 2 > limit) throw new Error("GSUB LigatureSubst 越界");
    const coverage = readCoverage(sub + coverageOffset);
    for (let i = 0; i < ligatureSetCount; i++) {
      const firstGlyph = coverage[i];
      if (firstGlyph === undefined) continue;
      const set = sub + u16(sub + 6 + i * 2);
      const ligatureCount = u16(set);
      if (set + 2 + ligatureCount * 2 > limit) throw new Error("GSUB LigatureSet 越界");
      for (let j = 0; j < ligatureCount; j++) {
        const lig = set + u16(set + 2 + j * 2);
        const ligature = u16(lig);
        const componentCount = u16(lig + 2);
        if (componentCount < 2) continue;
        if (lig + 4 + (componentCount - 1) * 2 > limit) throw new Error("GSUB Ligature 越界");
        const components = [firstGlyph];
        for (let k = 0; k < componentCount - 1; k++) components.push(u16(lig + 4 + k * 2));
        rules.push({ components, ligature });
      }
    }
  };

  const lookupList = base + u16(base + 8);
  const lookupCount = u16(lookupList);
  for (let i = 0; i < lookupCount; i++) {
    const lookup = lookupList + u16(lookupList + 2 + i * 2);
    const lookupType = u16(lookup);
    const subtableCount = u16(lookup + 4);
    for (let j = 0; j < subtableCount; j++) {
      const sub = lookup + u16(lookup + 6 + j * 2);
      if (lookupType === 4) {
        readLigatureSubtable(sub);
      } else if (lookupType === 7) {
        const extensionType = u16(sub + 2);
        if (extensionType === 4) readLigatureSubtable(sub + u32(sub + 4));
      }
    }
  }
  return rules;
}

/* -------------------------------------------------------------------------- */
/* cmap builders                                                              */
/* -------------------------------------------------------------------------- */

function u16Array(values: readonly number[]): Uint8Array {
  const out = new Uint8Array(values.length * 2);
  const view = dataView(out);
  values.forEach((v, i) => view.setUint16(i * 2, v & 0xffff, false));
  return out;
}

/** Build a format 4 subtable: consecutive code points share a segment when possible. */
function buildCmapFormat4(pairs: readonly [number, number][]): Uint8Array {
  interface Segment {
    start: number;
    end: number;
    glyphs: number[];
  }
  const segments: Segment[] = [];
  for (const [cp, gid] of pairs) {
    const last = segments[segments.length - 1];
    if (last && cp === last.end + 1) {
      last.end = cp;
      last.glyphs.push(gid);
    } else {
      segments.push({ start: cp, end: cp, glyphs: [gid] });
    }
  }
  const segCount = segments.length + 1; // + terminating 0xFFFF segment
  if (segCount > 0xffff) throw new Error("cmap format 4 段数溢出");
  const glyphIdArray: number[] = [];
  const endCodes: number[] = [];
  const startCodes: number[] = [];
  const deltas: number[] = [];
  const rangeOffsets: number[] = [];
  segments.forEach((seg, k) => {
    endCodes.push(seg.end);
    startCodes.push(seg.start);
    if (seg.glyphs.every((g, idx) => g === seg.glyphs[0]! + idx)) {
      deltas.push((seg.glyphs[0]! - seg.start) & 0xffff);
      rangeOffsets.push(0);
    } else {
      deltas.push(0);
      const offset = segCount * 2 + glyphIdArray.length * 2 - k * 2;
      if (offset > 0xffff) throw new Error("cmap format 4 idRangeOffset 溢出");
      rangeOffsets.push(offset);
      glyphIdArray.push(...seg.glyphs);
    }
  });
  endCodes.push(0xffff);
  startCodes.push(0xffff);
  deltas.push(1);
  rangeOffsets.push(0);
  const body = concatBytes([
    u16Array(endCodes),
    new Uint8Array(2), // reservedPad
    u16Array(startCodes),
    u16Array(deltas),
    u16Array(rangeOffsets),
    u16Array(glyphIdArray),
  ]);
  const length = 14 + body.length;
  if (length > 0xffff) throw new Error("cmap format 4 长度溢出");
  const head = new Uint8Array(14);
  const h = dataView(head);
  let power = 1;
  let selector = 0;
  while (power * 2 <= segCount) {
    power *= 2;
    selector++;
  }
  h.setUint16(0, 4, false);
  h.setUint16(2, length, false);
  h.setUint16(4, 0, false);
  h.setUint16(6, segCount * 2, false);
  h.setUint16(8, power * 2, false);
  h.setUint16(10, selector, false);
  h.setUint16(12, segCount * 2 - power * 2, false);
  return concatBytes([head, body]);
}

/** Build a format 12 subtable for supplementary-plane code points. */
function buildCmapFormat12(pairs: readonly [number, number][]): Uint8Array {
  const groups: { start: number; end: number; startGlyph: number }[] = [];
  for (const [cp, gid] of pairs) {
    const last = groups[groups.length - 1];
    if (last && cp === last.end + 1 && gid === last.startGlyph + (cp - last.start)) last.end = cp;
    else groups.push({ start: cp, end: cp, startGlyph: gid });
  }
  const body = concatBytes(
    groups.map((gr) => {
      const b = new Uint8Array(12);
      const v = dataView(b);
      v.setUint32(0, gr.start >>> 0, false);
      v.setUint32(4, gr.end >>> 0, false);
      v.setUint32(8, gr.startGlyph >>> 0, false);
      return b;
    }),
  );
  const head = new Uint8Array(16);
  const h = dataView(head);
  h.setUint16(0, 12, false);
  h.setUint16(2, 0, false);
  h.setUint32(4, 16 + body.length, false);
  h.setUint32(8, 0, false);
  h.setUint32(12, groups.length, false);
  return concatBytes([head, body]);
}

function buildCmap(entries: readonly [number, number][]): Uint8Array {
  const bmp = entries.filter(([cp]) => cp >= 0 && cp <= 0xfffe).sort((a, b) => a[0] - b[0]);
  const nonBmp = entries.filter(([cp]) => cp >= 0x10000 && cp <= 0x10ffff).sort((a, b) => a[0] - b[0]);
  const format4 = buildCmapFormat4(bmp);
  const subtables: { pid: number; eid: number; data: Uint8Array }[] = [
    { pid: 0, eid: 3, data: format4 },
    { pid: 3, eid: 1, data: format4 },
  ];
  if (nonBmp.length > 0) {
    const format12 = buildCmapFormat12(nonBmp);
    subtables.push({ pid: 0, eid: 4, data: format12 }, { pid: 3, eid: 10, data: format12 });
  }
  const header = new Uint8Array(4 + subtables.length * 8);
  const view = dataView(header);
  view.setUint16(0, 0, false);
  view.setUint16(2, subtables.length, false);
  let offset = header.length;
  subtables.forEach((sub, i) => {
    const rec = 4 + i * 8;
    view.setUint16(rec, sub.pid, false);
    view.setUint16(rec + 2, sub.eid, false);
    view.setUint32(rec + 4, offset, false);
    offset += sub.data.length;
  });
  return concatBytes([header, ...subtables.map((s) => s.data)]);
}

/* -------------------------------------------------------------------------- */
/* Subsetter                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Subset a static TrueType (glyf) font to the glyphs needed for `codePoints` plus any
 * `extraGlyphIds` (for example glyph ids returned by HarfBuzz shaping), transitively including
 * composite components and glyphs reachable through GSUB ligatures of the used characters.
 * The result is a complete standalone TTF (cmap/name/OS/2/hmtx/... included).
 */
export function subsetTrueType(
  bytes: Uint8Array,
  codePoints: Iterable<number>,
  extraGlyphIds: Iterable<number> = [],
): SubsetResult {
  const view = dataView(bytes);
  const sfntVersion = view.getUint32(0, false);
  if (sfntVersion !== 0x00010000 && sfntVersion !== 0x74727565) {
    throw new Error("只支持 TrueType（glyf）静态字体的子集化");
  }
  const tables = readSfntTables(bytes);
  const required = ["head", "hhea", "maxp", "hmtx", "loca", "glyf", "cmap", "name", "OS/2"] as const;
  for (const tag of required) {
    if (!tables[tag]) throw new Error(`字体缺少 ${tag} 表，无法子集化`);
  }
  const headT = tables.head!;
  const hheaT = tables.hhea!;
  const maxpT = tables.maxp!;
  const hmtxT = tables.hmtx!;
  const locaT = tables.loca!;
  const glyfT = tables.glyf!;
  if (maxpT.length < 6 || hheaT.length < 36 || headT.length < 54) throw new Error("字体 head/hhea/maxp 表长度异常");
  const numGlyphsOrig = view.getUint16(maxpT.offset + 4, false);
  const locFormat = view.getInt16(headT.offset + 50, false);
  if (numGlyphsOrig === 0 || (locFormat !== 0 && locFormat !== 1)) throw new Error("字体 glyph 数或 loca 格式非法");
  const locaData = sliceTable(bytes, locaT);
  const glyfData = sliceTable(bytes, glyfT);
  const locaValue = (g: number): number => {
    if (g < 0 || g > numGlyphsOrig) throw new Error(`loca glyph 索引 ${g} 越界`);
    if (locFormat === 0) {
      if (g * 2 + 2 > locaData.length) throw new Error("loca 表越界");
      return view.getUint16(locaT.offset + g * 2, false) * 2;
    }
    if (g * 4 + 4 > locaData.length) throw new Error("loca 表越界");
    return view.getUint32(locaT.offset + g * 4, false);
  };

  const cmap = readCmap(bytes, tables.cmap!);
  const keep = new Set<number>([0]);
  const mappedChars = new Map<number, number>();
  for (const cp of codePoints) {
    if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
      throw new RangeError(`@faslide/fonts: 非法 Unicode 码点 ${String(cp)}`);
    }
    const gid = cmap.lookup(cp);
    if (gid > 0 && gid < numGlyphsOrig) {
      keep.add(gid);
      mappedChars.set(cp, gid);
    }
  }
  for (const gid of extraGlyphIds) {
    if (!Number.isInteger(gid) || gid < 0 || gid >= numGlyphsOrig) {
      throw new RangeError(`@faslide/fonts: 非法 glyphId ${String(gid)}`);
    }
    if (gid > 0) keep.add(gid);
  }

  // GSUB ligature closure: if all components of a ligature are kept, keep its output glyph.
  const rules = readLigatureRules(bytes, tables);
  const ligatureGlyphs: number[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const rule of rules) {
      if (rule.ligature <= 0 || rule.ligature >= numGlyphsOrig || keep.has(rule.ligature)) continue;
      let all = true;
      for (const component of rule.components) {
        if (!keep.has(component)) {
          all = false;
          break;
        }
      }
      if (all) {
        keep.add(rule.ligature);
        ligatureGlyphs.push(rule.ligature);
        changed = true;
      }
    }
  }

  // Recursively keep composite-glyph components.
  const stack = [...keep];
  const scanned = new Set<number>();
  while (stack.length > 0) {
    const g = stack.pop()!;
    if (scanned.has(g)) continue;
    scanned.add(g);
    if (g <= 0 || g >= numGlyphsOrig) continue;
    const s = locaValue(g);
    const e = locaValue(g + 1);
    if (e <= s) continue;
    if (e > glyfData.length) throw new Error(`glyf 字形 ${g} 越界`);
    if (e - s < 10 || view.getInt16(glyfT.offset + s, false) >= 0) continue;
    let p = s + 10;
    for (;;) {
      if (p + 4 > e) throw new Error(`复合字形 ${g} 数据截断`);
      const flags = view.getUint16(glyfT.offset + p, false);
      const componentGid = view.getUint16(glyfT.offset + p + 2, false);
      if (componentGid >= numGlyphsOrig) throw new Error(`复合字形 ${g} 引用越界 glyph ${componentGid}`);
      if (!keep.has(componentGid)) {
        keep.add(componentGid);
        stack.push(componentGid);
      }
      p += 4;
      p += flags & 0x0001 ? 4 : 2;
      if (flags & 0x0008) p += 2;
      else if (flags & 0x0040) p += 4;
      else if (flags & 0x0080) p += 8;
      if (!(flags & 0x0020)) break;
    }
  }

  const keptGlyphs = [...keep].sort((a, b) => a - b);
  const glyphMap = new Map<number, number>();
  keptGlyphs.forEach((g, i) => glyphMap.set(g, i));
  const numGlyphs = keptGlyphs.length;
  if (numGlyphs > 0xffff) throw new Error("子集 glyph 数超过 65535");

  // glyf / loca: copy outlines, renumber composite components, keep 2-byte alignment.
  const glyfChunks: Uint8Array[] = [];
  const locaOffsets: number[] = [0];
  let totalGlyf = 0;
  for (const g of keptGlyphs) {
    const s = locaValue(g);
    const e = locaValue(g + 1);
    if (e < s || e > glyfData.length) throw new Error(`glyf 字形 ${g} 范围非法`);
    if (e === s) {
      locaOffsets.push(totalGlyf);
      continue;
    }
    let data = new Uint8Array(glyfData.subarray(s, e));
    if (data.length >= 10 && dataView(data).getInt16(0, false) < 0) {
      const gv = dataView(data);
      let p = 10;
      for (;;) {
        if (p + 4 > data.length) throw new Error(`复合字形 ${g} 复制时截断`);
        const flags = gv.getUint16(p, false);
        const oldGid = gv.getUint16(p + 2, false);
        const newGid = glyphMap.get(oldGid);
        if (newGid === undefined) throw new Error(`复合字形 ${g} 的组件 ${oldGid} 未被保留`);
        gv.setUint16(p + 2, newGid, false);
        p += 4;
        p += flags & 0x0001 ? 4 : 2;
        if (flags & 0x0008) p += 2;
        else if (flags & 0x0040) p += 4;
        else if (flags & 0x0080) p += 8;
        if (!(flags & 0x0020)) break;
      }
    }
    if (data.length % 2 === 1) {
      const padded = new Uint8Array(data.length + 1);
      padded.set(data);
      data = padded;
    }
    glyfChunks.push(data);
    totalGlyf += data.length;
    locaOffsets.push(totalGlyf);
  }
  const glyfOut = concatBytes(glyfChunks);
  const useShortLoca = totalGlyf < 0x20000;
  const locaOut = new Uint8Array((numGlyphs + 1) * (useShortLoca ? 2 : 4));
  const lv = dataView(locaOut);
  locaOffsets.forEach((v, i) => {
    if (useShortLoca) lv.setUint16(i * 2, v / 2, false);
    else lv.setUint32(i * 4, v, false);
  });

  // hmtx: one long metric per kept glyph; trailing monospaced glyphs inherit the LAST long advance.
  const hmtxSrc = sliceTable(bytes, hmtxT);
  const numHMetricsSrc = view.getUint16(hheaT.offset + 34, false);
  if (numHMetricsSrc < 1 || numHMetricsSrc > numGlyphsOrig || numHMetricsSrc * 4 > hmtxSrc.length) {
    throw new Error("hmtx/hhea 度量数量非法");
  }
  const lastFullAdvance = view.getUint16(hmtxT.offset + (numHMetricsSrc - 1) * 4, false);
  const hmtxOut = new Uint8Array(numGlyphs * 4);
  const hv = dataView(hmtxOut);
  keptGlyphs.forEach((g, i) => {
    let advance: number;
    let lsb: number;
    if (g < numHMetricsSrc) {
      advance = view.getUint16(hmtxT.offset + g * 4, false);
      lsb = view.getInt16(hmtxT.offset + g * 4 + 2, false);
    } else {
      advance = lastFullAdvance;
      const lsbOffset = numHMetricsSrc * 4 + (g - numHMetricsSrc) * 2;
      if (lsbOffset + 2 > hmtxSrc.length) throw new Error(`hmtx 缺少 glyph ${g} 的 left side bearing`);
      lsb = view.getInt16(hmtxT.offset + lsbOffset, false);
    }
    hv.setUint16(i * 4, advance, false);
    hv.setInt16(i * 4 + 2, lsb, false);
  });

  const hheaOut = new Uint8Array(sliceTable(bytes, hheaT));
  dataView(hheaOut).setUint16(34, numGlyphs, false);
  const maxpOut = new Uint8Array(sliceTable(bytes, maxpT));
  dataView(maxpOut).setUint16(4, numGlyphs, false);
  const headOut = new Uint8Array(sliceTable(bytes, headT));
  dataView(headOut).setUint16(50, useShortLoca ? 0 : 1, false);
  const os2Out = new Uint8Array(sliceTable(bytes, tables["OS/2"]!));
  const nameOut = embeddingNameTable(bytes, tables);
  const postOut = new Uint8Array(32);
  dataView(postOut).setUint32(0, 0x00030000, false); // post format 3.0 (no glyph names)
  const postT = tables.post;
  if (postT && postT.length >= 12) postOut.set(bytes.subarray(postT.offset + 4, postT.offset + 12), 4);

  const cmapEntries: [number, number][] = [];
  for (const [cp, origGid] of mappedChars) {
    const newGid = glyphMap.get(origGid);
    if (newGid !== undefined && newGid > 0) cmapEntries.push([cp, newGid]);
  }
  const cmapOut = buildCmap(cmapEntries);

  const ttf = assembleSfnt({
    "OS/2": os2Out,
    cmap: cmapOut,
    glyf: glyfOut,
    head: headOut,
    hhea: hheaOut,
    hmtx: hmtxOut,
    loca: locaOut,
    maxp: maxpOut,
    name: nameOut,
    post: postOut,
  });
  return { ttf, glyphMap, keptGlyphs, ligatureGlyphs };
}
