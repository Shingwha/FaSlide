/**
 * 内存生成的微型 TrueType（glyf）测试字体：不落盘、不提交任何二进制资产。
 *
 * 它只有 8 个字形（.notdef、空格、A、V、f、i、o 与 f+f 连字），但包含真实可解析的
 * head/hhea/maxp/hmtx/cmap/name/OS/2/post/glyf/loca、GSUB liga（f+f→f_f）与
 * GPOS kern（A+V 前进宽度 -100），足以让 fontkit、HarfBuzz、子集器与 EOT 嵌入测试
 * 覆盖真实字形轮廓、排序/整形、连字闭包、命名改写与 fsType 限制，而不依赖真实大字体。
 * 其余可打印 ASCII 字符复用现有字形，让使用测试字体的编译器用例有完整英文排版输入；
 * 未映射的码点（如 emoji、符号）仍用于验证 .notdef 行为。
 */
import { assembleSfnt, dataView } from "../../packages/fonts/src/sfnt";

export const TINY_UNITS_PER_EM = 1000;
export const TINY_ASCENT = 800;
export const TINY_DESCENT = -200;
export const TINY_LINE_GAP = 100;
/** A 的标称前进宽度；AV 经 GPOS 字距调整后 A 为 500。 */
export const TINY_ADVANCE = {
  notdef: 500,
  space: 250,
  A: 600,
  V: 600,
  f: 400,
  i: 300,
  o: 500,
  f_f: 700,
} as const;
export const TINY_KERN_AV = -100;

export const TINY_GLYPHS = {
  notdef: 0,
  space: 1,
  A: 2,
  V: 3,
  f: 4,
  i: 5,
  o: 6,
  f_f: 7,
} as const;

interface TinyPoint {
  x: number;
  y: number;
  on: boolean;
}

interface TinyGlyph {
  name: keyof typeof TINY_ADVANCE;
  /** 简单字形轮廓：每个子数组是一条闭合轮廓（字号单位，y 向上）。 */
  contours: TinyPoint[][];
}

const on = (x: number, y: number): TinyPoint => ({ x, y, on: true });
const off = (x: number, y: number): TinyPoint => ({ x, y, on: false });

const GLYPHS: TinyGlyph[] = [
  {
    name: "notdef",
    contours: [[on(100, 0), on(100, 700), on(400, 700), on(400, 0)]],
  },
  { name: "space", contours: [] },
  {
    name: "A",
    contours: [[on(100, 0), on(300, 700), on(500, 0)]],
  },
  {
    name: "V",
    contours: [[on(100, 700), on(500, 700), on(300, 0)]],
  },
  {
    name: "f",
    contours: [[on(80, 0), on(80, 700), on(320, 700), on(320, 0)]],
  },
  {
    name: "i",
    contours: [[on(100, 0), on(100, 700), on(200, 700), on(200, 0)]],
  },
  {
    name: "o",
    contours: [
      [
        on(250, 0),
        off(0, 0),
        on(0, 250),
        off(0, 500),
        on(250, 500),
        off(500, 500),
        on(500, 250),
        off(500, 0),
      ],
    ],
  },
  {
    name: "f_f",
    contours: [[on(50, 0), on(50, 700), on(650, 700), on(650, 0)]],
  },
];

/** Unicode 码点 → 字形 id。只有 A/V/f/i/o 参与 GPOS/GSUB，其余字符仅作为可排版别名。 */
const ALIASES = new Map<number, number>([[0x0020, TINY_GLYPHS.space]]);
for (let cp = 0x0021; cp <= 0x007e; cp++) ALIASES.set(cp, TINY_GLYPHS.o);
ALIASES.set(0x0041, TINY_GLYPHS.A);
ALIASES.set(0x0056, TINY_GLYPHS.V);
ALIASES.set(0x0066, TINY_GLYPHS.f);
ALIASES.set(0x0069, TINY_GLYPHS.i);
ALIASES.set(0x006f, TINY_GLYPHS.o);
ALIASES.set(0x4f60, TINY_GLYPHS.A); // 你：测试中英混排时复用 A 轮廓
ALIASES.set(0x597d, TINY_GLYPHS.o); // 好：复用 o 轮廓
const CMAP: [number, number][] = [...ALIASES.entries()].sort(([a], [b]) => a - b);

export interface TinyFontOptions {
  /** 规范注册族名（name ID16，并由 loadFontRegistry 记录为 familyName）。 */
  family?: string;
  /** 旧式 Windows 族名（name ID1）；省略时等于 family。传不同值可测试嵌入 name 表改写。 */
  legacyFamily?: string;
  subfamily?: string;
  weight?: number;
  italic?: boolean;
  fsType?: number;
}

function setU16(bytes: Uint8Array, offset: number, value: number): void {
  dataView(bytes).setUint16(offset, value & 0xffff, false);
}

function setI16(bytes: Uint8Array, offset: number, value: number): void {
  dataView(bytes).setInt16(offset, value, false);
}

function setU32(bytes: Uint8Array, offset: number, value: number): void {
  dataView(bytes).setUint32(offset, value >>> 0, false);
}

function writeAscii(bytes: Uint8Array, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
}

function utf16be(text: string): Uint8Array {
  const out = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i++) dataView(out).setUint16(i * 2, text.charCodeAt(i), false);
  return out;
}

function buildName(table: { id: number; value: string }[]): Uint8Array {
  const sorted = table.slice().sort((a, b) => a.id - b.id);
  const encoded = sorted.map((record) => ({ id: record.id, bytes: utf16be(record.value) }));
  const stringOffset = 6 + encoded.length * 12;
  const storageLength = encoded.reduce((sum, record) => sum + record.bytes.length, 0);
  const out = new Uint8Array(stringOffset + storageLength);
  setU16(out, 0, 0); // format 0
  setU16(out, 2, encoded.length);
  setU16(out, 4, stringOffset);
  let storage = 0;
  encoded.forEach((record, index) => {
    const p = 6 + index * 12;
    setU16(out, p, 3); // Windows
    setU16(out, p + 2, 1); // Unicode BMP
    setU16(out, p + 4, 0x0409); // en-US
    setU16(out, p + 6, record.id);
    setU16(out, p + 8, record.bytes.length);
    setU16(out, p + 10, storage);
    out.set(record.bytes, stringOffset + storage);
    storage += record.bytes.length;
  });
  return out;
}

function buildCmap(): Uint8Array {
  const segments = CMAP.map(([cp, gid]) => ({ start: cp, end: cp, delta: (gid - cp) & 0xffff }));
  const segCount = segments.length + 1; // + 0xFFFF 终止段
  let power = 1;
  let selector = 0;
  while (power * 2 <= segCount) {
    power *= 2;
    selector++;
  }
  const subtableLength = 16 + segCount * 8;
  const out = new Uint8Array(12 + subtableLength);
  setU16(out, 0, 0); // cmap version
  setU16(out, 2, 1); // 一个 encoding record
  setU16(out, 4, 3); // Windows
  setU16(out, 6, 1); // Unicode BMP
  setU32(out, 8, 12);
  const s = 12;
  setU16(out, s, 4); // format 4
  setU16(out, s + 2, subtableLength);
  setU16(out, s + 4, 0); // language
  setU16(out, s + 6, segCount * 2);
  setU16(out, s + 8, power * 2);
  setU16(out, s + 10, selector);
  setU16(out, s + 12, segCount * 2 - power * 2);
  const endCodes = s + 14;
  const startCodes = endCodes + segCount * 2 + 2;
  const deltas = startCodes + segCount * 2;
  const rangeOffsets = deltas + segCount * 2;
  segments.forEach((segment, index) => {
    setU16(out, endCodes + index * 2, segment.end);
    setU16(out, startCodes + index * 2, segment.start);
    setU16(out, deltas + index * 2, segment.delta);
    setU16(out, rangeOffsets + index * 2, 0);
  });
  setU16(out, endCodes + segments.length * 2, 0xffff);
  setU16(out, startCodes + segments.length * 2, 0xffff);
  setU16(out, deltas + segments.length * 2, 1);
  setU16(out, rangeOffsets + segments.length * 2, 0);
  return out;
}

function glyphBounds(glyphs: TinyGlyph[]): { xMin: number; yMin: number; xMax: number; yMax: number } {
  let xMin = Number.POSITIVE_INFINITY;
  let yMin = Number.POSITIVE_INFINITY;
  let xMax = Number.NEGATIVE_INFINITY;
  let yMax = Number.NEGATIVE_INFINITY;
  for (const glyph of glyphs) {
    for (const contour of glyph.contours) {
      for (const point of contour) {
        xMin = Math.min(xMin, point.x);
        yMin = Math.min(yMin, point.y);
        xMax = Math.max(xMax, point.x);
        yMax = Math.max(yMax, point.y);
      }
    }
  }
  return { xMin, yMin, xMax, yMax };
}

function encodeSimpleGlyph(glyph: TinyGlyph): Uint8Array {
  if (glyph.contours.length === 0) return new Uint8Array(0);
  const points = glyph.contours.flat();
  const bounds = glyphBounds([glyph]);
  const contourCount = glyph.contours.length;
  const length = 10 + contourCount * 2 + 2 + points.length + points.length * 4;
  const out = new Uint8Array(length);
  setI16(out, 0, contourCount);
  setI16(out, 2, bounds.xMin);
  setI16(out, 4, bounds.yMin);
  setI16(out, 6, bounds.xMax);
  setI16(out, 8, bounds.yMax);
  let cursor = 10;
  let end = -1;
  for (const contour of glyph.contours) {
    end += contour.length;
    setU16(out, cursor, end);
    cursor += 2;
  }
  setU16(out, cursor, 0); // 无 hinting 指令
  cursor += 2;
  for (const point of points) {
    out[cursor++] = point.on ? 0x01 : 0x00; // 所有坐标都用 int16 增量表示
  }
  let previous = 0;
  for (const point of points) {
    setI16(out, cursor, point.x - previous);
    previous = point.x;
    cursor += 2;
  }
  previous = 0;
  for (const point of points) {
    setI16(out, cursor, point.y - previous);
    previous = point.y;
    cursor += 2;
  }
  return out;
}

/** OpenType 布局表公共头部（GSUB/GPOS 结构相同：DFLT+latn 脚本，单特性，单 lookup）。 */
function buildLayoutTable(featureTag: "liga" | "kern", lookupType: 4 | 2, subtable: Uint8Array): Uint8Array {
  const scriptList = 10;
  const featureList = scriptList + 26;
  const lookupList = featureList + 14;
  const lookup = lookupList + 4;
  const subtableAt = lookup + 8;
  const out = new Uint8Array(subtableAt + subtable.length);
  setU32(out, 0, 0x00010000);
  setU16(out, 4, scriptList);
  setU16(out, 6, featureList);
  setU16(out, 8, lookupList);
  // ScriptList：DFLT 与 latn 共用同一个默认 LangSys（feature 0）。
  setU16(out, scriptList, 2);
  writeAscii(out, scriptList + 2, "DFLT");
  setU16(out, scriptList + 6, 14);
  writeAscii(out, scriptList + 8, "latn");
  setU16(out, scriptList + 12, 14);
  const script = scriptList + 14;
  setU16(out, script, 4);
  setU16(out, script + 2, 0);
  const langSys = script + 4;
  setU16(out, langSys, 0);
  setU16(out, langSys + 2, 0xffff);
  setU16(out, langSys + 4, 1);
  setU16(out, langSys + 6, 0);
  // FeatureList：单个特性引用 lookup 0。
  setU16(out, featureList, 1);
  writeAscii(out, featureList + 2, featureTag);
  setU16(out, featureList + 6, 8);
  const feature = featureList + 8;
  setU16(out, feature, 0);
  setU16(out, feature + 2, 1);
  setU16(out, feature + 4, 0);
  // LookupList：单个 lookup，指向紧随其后的子表。
  setU16(out, lookupList, 1);
  setU16(out, lookupList + 2, 4);
  setU16(out, lookup, lookupType);
  setU16(out, lookup + 2, 0);
  setU16(out, lookup + 4, 1);
  setU16(out, lookup + 6, 8);
  out.set(subtable, subtableAt);
  return out;
}

/** GSUB LigatureSubstFormat1：f(4) + f(4) → f_f(7)，默认 liga 特性。 */
function buildGsub(): Uint8Array {
  const sub = new Uint8Array(24);
  setU16(sub, 0, 1); // LigatureSubstFormat1
  setU16(sub, 2, 18); // coverageOffset
  setU16(sub, 4, 1); // ligatureSetCount
  setU16(sub, 6, 8); // ligatureSetOffsets[0]
  // LigatureSet@8 → Ligature@12
  setU16(sub, 8, 1);
  setU16(sub, 10, 4);
  setU16(sub, 12, TINY_GLYPHS.f_f);
  setU16(sub, 14, 2);
  setU16(sub, 16, TINY_GLYPHS.f);
  // Coverage@18：format 1，[f]
  setU16(sub, 18, 1);
  setU16(sub, 20, 1);
  setU16(sub, 22, TINY_GLYPHS.f);
  return buildLayoutTable("liga", 4, sub);
}

/** GPOS PairPosFormat1：A(2)+V(3) 将 A 的 XAdvance 调 -100，默认 kern 特性。 */
function buildGpos(): Uint8Array {
  const sub = new Uint8Array(24);
  setU16(sub, 0, 1); // PairPosFormat1
  setU16(sub, 2, 18); // coverageOffset
  setU16(sub, 4, 0x0004); // ValueFormat1: XAdvance
  setU16(sub, 6, 0); // ValueFormat2: 无
  setU16(sub, 8, 1); // pairSetCount
  setU16(sub, 10, 12); // pairSetOffsets[0]
  // PairSet@12 → PairValueRecord@14: secondGlyph V，XAdvance -100。
  setU16(sub, 12, 1);
  setU16(sub, 14, TINY_GLYPHS.V);
  setI16(sub, 16, TINY_KERN_AV);
  // Coverage@18：format 1，[A]
  setU16(sub, 18, 1);
  setU16(sub, 20, 1);
  setU16(sub, 22, TINY_GLYPHS.A);
  return buildLayoutTable("kern", 2, sub);
}

/**
 * 生成一份完整、校验和正确的静态 TrueType 字体字节。每次调用返回新数组。
 */
export function buildTinyTtf(options: TinyFontOptions = {}): Uint8Array {
  const family = options.family ?? "Tiny Sans";
  const legacyFamily = options.legacyFamily ?? family;
  const subfamily = options.subfamily ?? "Regular";
  const weight = options.weight ?? 400;
  const italic = options.italic ?? false;
  const fsType = options.fsType ?? 0;
  const unitsPerEm = TINY_UNITS_PER_EM;
  const glyphCount = GLYPHS.length;
  const bounds = glyphBounds(GLYPHS);
  const isBold = weight >= 700;
  const maxPoints = Math.max(...GLYPHS.map((glyph) => glyph.contours.reduce((sum, contour) => sum + contour.length, 0)));
  const maxContours = Math.max(...GLYPHS.map((glyph) => glyph.contours.length));

  const head = new Uint8Array(54);
  setU32(head, 0, 0x00010000);
  setU32(head, 4, 0x00010000);
  setU32(head, 8, 0); // assembleSfnt 重算 checkSumAdjustment
  setU32(head, 12, 0x5f0f3cf5);
  setU16(head, 16, 0x000b);
  setU16(head, 18, unitsPerEm);
  // created(20)/modified(28) 8+8 字节保持 0
  setI16(head, 36, bounds.xMin);
  setI16(head, 38, bounds.yMin);
  setI16(head, 40, bounds.xMax);
  setI16(head, 42, bounds.yMax);
  setU16(head, 44, (isBold ? 0x01 : 0) | (italic ? 0x02 : 0));
  setU16(head, 46, 8);
  setI16(head, 48, 2);
  setI16(head, 50, 0); // 短 loca
  setI16(head, 52, 0);

  const advanceEntries = GLYPHS.map((glyph) => TINY_ADVANCE[glyph.name]);
  const hhea = new Uint8Array(36);
  setU32(hhea, 0, 0x00010000);
  setI16(hhea, 4, TINY_ASCENT);
  setI16(hhea, 6, TINY_DESCENT);
  setI16(hhea, 8, TINY_LINE_GAP);
  setU16(hhea, 10, Math.max(...advanceEntries));
  setI16(hhea, 12, 0);
  setI16(hhea, 14, 0);
  setI16(hhea, 16, bounds.xMax);
  setI16(hhea, 18, 1);
  setI16(hhea, 20, 0);
  setI16(hhea, 22, 0);
  setI16(hhea, 32, 0);
  setU16(hhea, 34, glyphCount);

  const maxp = new Uint8Array(32);
  setU32(maxp, 0, 0x00010000);
  setU16(maxp, 4, glyphCount);
  setU16(maxp, 6, maxPoints);
  setU16(maxp, 8, maxContours);
  setU16(maxp, 14, 2); // maxZones

  const hmtx = new Uint8Array(glyphCount * 4);
  GLYPHS.forEach((glyph, index) => {
    const glyphPoints = glyph.contours.flat();
    const lsb = glyphPoints.length > 0 ? Math.min(...glyphPoints.map((point) => point.x)) : 0;
    setU16(hmtx, index * 4, TINY_ADVANCE[glyph.name]);
    setI16(hmtx, index * 4 + 2, lsb);
  });

  const glyfChunks: Uint8Array[] = [];
  const locaOffsets: number[] = [0];
  let glyfLength = 0;
  for (const glyph of GLYPHS) {
    let data = encodeSimpleGlyph(glyph);
    if (data.length % 2 === 1) {
      const padded = new Uint8Array(data.length + 1);
      padded.set(data);
      data = padded;
    }
    glyfChunks.push(data);
    glyfLength += data.length;
    locaOffsets.push(glyfLength);
  }
  const glyf = new Uint8Array(glyfLength);
  let glyfCursor = 0;
  for (const chunk of glyfChunks) {
    glyf.set(chunk, glyfCursor);
    glyfCursor += chunk.length;
  }
  const loca = new Uint8Array((glyphCount + 1) * 2);
  locaOffsets.forEach((offset, index) => setU16(loca, index * 2, offset / 2));

  const os2 = new Uint8Array(96);
  setU16(os2, 0, 4); // version 4
  setI16(os2, 2, Math.round(advanceEntries.reduce((sum, value) => sum + value, 0) / glyphCount));
  setU16(os2, 4, weight);
  setU16(os2, 6, 5);
  setU16(os2, 8, fsType);
  setI16(os2, 10, 650);
  setI16(os2, 12, 600);
  setI16(os2, 14, 0);
  setI16(os2, 16, 75);
  setI16(os2, 18, 650);
  setI16(os2, 20, 600);
  setI16(os2, 22, 0);
  setI16(os2, 24, 350);
  setI16(os2, 26, 50);
  setI16(os2, 28, 250);
  setI16(os2, 30, 0);
  os2.set([2, 0, 0, 0, 0, 0, 0, 0, 0, 0], 32); // panose
  setU32(os2, 42, 1); // Basic Latin
  writeAscii(os2, 58, "TINY");
  setU16(os2, 62, (italic ? 0x0001 : 0) | (isBold ? 0x0020 : 0) | 0x0040);
  setU16(os2, 64, 0x0020);
  setU16(os2, 66, 0x597d);
  setI16(os2, 68, TINY_ASCENT);
  setI16(os2, 70, TINY_DESCENT);
  setI16(os2, 72, TINY_LINE_GAP);
  setU16(os2, 74, TINY_ASCENT);
  setU16(os2, 76, Math.abs(TINY_DESCENT));
  setU32(os2, 78, 1); // Latin 1 code page
  setU32(os2, 82, 0);
  setI16(os2, 86, 500); // sxHeight
  setI16(os2, 88, 700); // sCapHeight
  setU16(os2, 90, 0);
  setU16(os2, 92, 0x0020);
  setU16(os2, 94, 3);

  const post = new Uint8Array(32);
  setU32(post, 0, 0x00030000);
  setI16(post, 8, -100);
  setI16(post, 10, 50);

  const names = buildName([
    { id: 1, value: legacyFamily },
    { id: 2, value: subfamily },
    { id: 3, value: `${legacyFamily} ${subfamily} 1.0` },
    { id: 4, value: `${legacyFamily} ${subfamily}` },
    { id: 5, value: "Version 1.0" },
    { id: 6, value: `${legacyFamily.replace(/\s+/g, "")}-${subfamily}` },
    { id: 16, value: family },
    { id: 17, value: subfamily },
  ]);

  return assembleSfnt(
    {
      "OS/2": os2,
      cmap: buildCmap(),
      glyf,
      GPOS: buildGpos(),
      GSUB: buildGsub(),
      head,
      hhea,
      hmtx,
      loca,
      maxp,
      name: names,
      post,
    },
    0x00010000,
  );
}
