/**
 * MicroType Express (MTX) encoder for TrueType-flavoured sfnt fonts.
 *
 * This is a TypeScript port of the algorithms described in the W3C MTX submission and the
 * Apache-2.0 sfntly conversion tools (MtxWriter / LzcompCompress / HuffmanEncoder /
 * GlyfEncoder / CvtEncoder / HdmxEncoder). It emits the compressed CTF payload used inside
 * EOT `Flags=0x4` (full) and `Flags=0x5` (subset) `.fntdata` parts.
 *
 * Scope: TrueType `glyf` outlines. CFF/OTF, TTC and variable-font instancing remain outside
 * this encoder's scope (the caller keeps their existing fallback path).
 */
import { dataView, readSfntTables, type SfntTables } from "./sfnt";

class ByteBuilder {
  private buf: Uint8Array;
  length = 0;

  constructor(initial = 64) {
    this.buf = new Uint8Array(Math.max(16, initial));
  }

  private ensure(extra: number): void {
    const needed = this.length + extra;
    if (needed <= this.buf.length) return;
    let size = this.buf.length;
    while (size < needed) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.length));
    this.buf = next;
  }

  writeByte(value: number): void {
    this.ensure(1);
    this.buf[this.length++] = value & 0xff;
  }

  writeBytes(bytes: Uint8Array, start = 0, end = bytes.length): void {
    const len = end - start;
    if (len <= 0) return;
    this.ensure(len);
    this.buf.set(bytes.subarray(start, end), this.length);
    this.length += len;
  }

  writeUShortBE(value: number): void {
    this.writeByte(value >> 8);
    this.writeByte(value);
  }

  bytes(): Uint8Array {
    return this.buf.slice(0, this.length);
  }
}

class BitWriter {
  private readonly out = new ByteBuilder();
  private byteBuf = 0;
  private bitCount = 0;

  writeBit(bit: boolean | number): void {
    if (bit) this.byteBuf |= 1 << (7 - this.bitCount);
    this.bitCount++;
    if (this.bitCount === 8) {
      this.out.writeByte(this.byteBuf);
      this.byteBuf = 0;
      this.bitCount = 0;
    }
  }

  writeValue(value: number, numBits: number): void {
    for (let i = numBits - 1; i >= 0; i--) this.writeBit((value >>> i) & 1);
  }

  flush(): void {
    if (this.bitCount > 0) {
      this.out.writeByte(this.byteBuf);
      this.byteBuf = 0;
      this.bitCount = 0;
    }
  }

  bytes(): Uint8Array {
    return this.out.bytes();
  }
}

function bitsUsed(x: number): number {
  let v = x | 0;
  if (v === 0) return 1;
  let n = 0;
  while (v !== 0) {
    v = v >>> 1;
    n++;
  }
  return n;
}

interface HuffNode {
  up: number;
  left: number;
  right: number;
  code: number;
  weight: number;
}

class AdaptiveHuffmanEncoder {
  private readonly tree: HuffNode[] = [];
  private readonly symbolIndex: Int32Array;
  private readonly range: number;

  constructor(private readonly bits: BitWriter, range: number) {
    this.range = range;
    const limit = 2 * range;
    for (let i = 0; i < limit; i++) this.tree.push({ up: 0, left: 0, right: 0, code: 0, weight: 0 });
    for (let i = 2; i < limit; i++) {
      this.tree[i]!.up = Math.trunc(i / 2);
      this.tree[i]!.weight = 1;
    }
    for (let i = 1; i < range; i++) {
      this.tree[i]!.left = 2 * i;
      this.tree[i]!.right = 2 * i + 1;
    }
    for (let i = 0; i < range; i++) {
      this.tree[i]!.code = -1;
      const leaf = this.tree[range + i]!;
      leaf.code = i;
      leaf.left = -1;
      leaf.right = -1;
    }
    this.symbolIndex = new Int32Array(range);
    for (let i = 0; i < range; i++) this.symbolIndex[i] = range + i;
    this.initWeight(1);
    const bitCount2 = range > 256 && range < 512 ? bitsUsed(range - 257) : 0;
    if (bitCount2 !== 0) {
      this.updateWeight(this.symbolIndex[256]!);
      this.updateWeight(this.symbolIndex[257]!);
      for (let i = 0; i < 12; i++) this.updateWeight(this.symbolIndex[range - 3]!);
      for (let i = 0; i < 6; i++) this.updateWeight(this.symbolIndex[range - 2]!);
    } else {
      for (let j = 0; j < 2; j++) for (let i = 0; i < range; i++) this.updateWeight(this.symbolIndex[i]!);
    }
  }

  private initWeight(a: number): number {
    const node = this.tree[a]!;
    if (node.code < 0) node.weight = this.initWeight(node.left) + this.initWeight(node.right);
    return node.weight;
  }

  private updateWeight(a: number): void {
    while (a !== 1) {
      const node = this.tree[a]!;
      let weightA = node.weight;
      let b = a - 1;
      if (this.tree[b]!.weight === weightA) {
        do {
          b--;
        } while (this.tree[b]!.weight === weightA);
        b++;
        if (b > 1) {
          this.swapNodes(a, b);
          a = b;
        }
      }
      weightA++;
      this.tree[a]!.weight = weightA;
      a = this.tree[a]!.up;
    }
    this.tree[a]!.weight++;
  }

  private swapNodes(a: number, b: number): void {
    const nodeA = this.tree[a]!;
    const nodeB = this.tree[b]!;
    const upA = nodeA.up;
    const upB = nodeB.up;
    this.tree[a] = nodeB;
    this.tree[b] = nodeA;
    this.tree[a]!.up = upA;
    this.tree[b]!.up = upB;
    let code = this.tree[a]!.code;
    if (code < 0) {
      this.tree[this.tree[a]!.left]!.up = a;
      this.tree[this.tree[a]!.right]!.up = a;
    } else {
      this.symbolIndex[code] = a;
    }
    code = this.tree[b]!.code;
    if (code < 0) {
      this.tree[this.tree[b]!.left]!.up = b;
      this.tree[this.tree[b]!.right]!.up = b;
    } else {
      this.symbolIndex[code] = b;
    }
  }

  writeSymbolCost(symbol: number): number {
    let a = this.symbolIndex[symbol]!;
    let sp = 0;
    do {
      sp++;
      a = this.tree[a]!.up;
    } while (a !== 1);
    return sp * 65536;
  }

  writeSymbol(symbol: number): void {
    let a = this.symbolIndex[symbol]!;
    const aa = a;
    const stack: boolean[] = [];
    do {
      const up = this.tree[a]!.up;
      stack.push(this.tree[up]!.right === a);
      a = up;
    } while (a !== 1);
    while (stack.length > 0) this.bits.writeBit(stack.pop()!);
    this.updateWeight(aa);
  }
}

const PRELOAD_SIZE = 2 * 32 * 96 + 4 * 256;

class LzcompCompressor {
  private readonly bits = new BitWriter();
  private readonly usingRunLength = false;
  private length1 = 0;
  private distEncoder!: AdaptiveHuffmanEncoder;
  private lenEncoder!: AdaptiveHuffmanEncoder;
  private symEncoder!: AdaptiveHuffmanEncoder;
  private numDistRanges = 1;
  private distMax = 0;
  private dup2 = 0;
  private dup4 = 0;
  private dup6 = 0;
  private numSyms = 0;
  private buf = new Int8Array(0);
  private hashHead = new Int32Array(0x10000);
  private hashNext = new Int32Array(0);
  private readonly literalCostCache = new Int32Array(33);
  private matchDist = 0;
  private matchGain = 0;
  private matchCostPerByte = 0;

  compress(dataIn: Uint8Array): Uint8Array {
    this.bits.writeBit(this.usingRunLength);
    this.length1 = dataIn.length;
    this.setDistRange(this.length1);
    this.distEncoder = new AdaptiveHuffmanEncoder(this.bits, 1 << 3);
    this.lenEncoder = new AdaptiveHuffmanEncoder(this.bits, 1 << 3);
    this.symEncoder = new AdaptiveHuffmanEncoder(this.bits, this.numSyms);
    this.buf = new Int8Array(PRELOAD_SIZE + this.length1);
    for (let i = 0; i < this.length1; i++) this.buf[PRELOAD_SIZE + i] = dataIn[i]! << 24 >> 24;
    this.hashNext = new Int32Array(PRELOAD_SIZE + this.length1);
    this.encode();
    this.bits.flush();
    return this.bits.bytes();
  }

  private setDistRange(length: number): void {
    this.numDistRanges = 1;
    this.distMax = 1 + (1 << (3 * this.numDistRanges)) - 1;
    while (this.distMax < length) {
      this.numDistRanges++;
      this.distMax = 1 + (1 << (3 * this.numDistRanges)) - 1;
    }
    this.dup2 = 256 + (1 << 3) * this.numDistRanges;
    this.dup4 = this.dup2 + 1;
    this.dup6 = this.dup4 + 1;
    this.numSyms = this.dup6 + 1;
  }

  private initializeModel(): void {
    this.hashHead.fill(-1);
    this.literalCostCache.fill(0);
    let i = 0;
    for (let k = 0; k < 32; k++) {
      for (let j = 0; j < 96; j++) {
        this.buf[i] = k << 24 >> 24;
        this.updateModel(i++);
        this.buf[i] = j << 24 >> 24;
        this.updateModel(i++);
      }
    }
    for (let j = 0; i < PRELOAD_SIZE && j < 256; j++) {
      for (let n = 0; n < 4; n++) {
        this.buf[i] = j << 24 >> 24;
        this.updateModel(i++);
      }
    }
  }

  private encode(): void {
    const limit = this.length1 + PRELOAD_SIZE;
    this.initializeModel();
    this.bits.writeValue(this.length1, 24);
    const dist = [0];
    for (let i = PRELOAD_SIZE; i < limit; ) {
      const here = i;
      const len = this.makeCopyDecision(i++);
      dist[0] = this.lastDist;
      if (len > 0) {
        const distRanges = this.getNumDistRanges(dist[0]!);
        this.encodeLength(len, dist[0]!, distRanges);
        this.encodeDistance2(dist[0]!, distRanges);
        for (let j = 1; j < len; j++) this.updateModel(i++);
      } else {
        const c = this.buf[here]!;
        if (here >= 2 && c === this.buf[here - 2]) this.symEncoder.writeSymbol(this.dup2);
        else if (here >= 4 && c === this.buf[here - 4]) this.symEncoder.writeSymbol(this.dup4);
        else if (here >= 6 && c === this.buf[here - 6]) this.symEncoder.writeSymbol(this.dup6);
        else this.symEncoder.writeSymbol(this.buf[here]! & 0xff);
      }
    }
  }

  private makeCopyDecision(index: number): number {
    const here = index;
    let len1 = this.findMatch(index);
    let dist1 = this.matchDist;
    let gain1 = this.matchGain;
    let costPerByte1 = this.matchCostPerByte;
    this.updateModel(index++);
    if (gain1 > 0) {
      let len2 = this.findMatch(index);
      let gain2 = this.matchGain;
      let costPerByte2 = this.matchCostPerByte;
      const symbolCost = this.symEncoder.writeSymbolCost(this.buf[here]! & 0xff);
      if (gain2 >= gain1 && costPerByte1 > Math.trunc((costPerByte2 * len2 + symbolCost) / (len2 + 1))) {
        len1 = 0;
      } else if (len1 > 3) {
        len2 = this.findMatch(here + len1);
        gain2 = this.matchGain;
        costPerByte2 = this.matchCostPerByte;
        if (len2 >= 2) {
          const len3 = this.findMatch(here + len1 - 1);
          const costPerByte3 = this.matchCostPerByte;
          if (len3 > len2 && costPerByte3 < costPerByte2) {
            const distRanges = this.getNumDistRanges(dist1 + 1);
            const lenBitCount = this.encodeLengthCost(len1 - 1, dist1 + 1, distRanges);
            const distBitCount = this.encodeDistance2Cost(dist1 + 1, distRanges);
            const cost1B = lenBitCount + distBitCount + costPerByte3 * len3;
            const cost1A = costPerByte1 * len1 + costPerByte2 * len2;
            if (Math.trunc(cost1A / (len1 + len2)) > Math.trunc(cost1B / (len1 - 1 + len3))) {
              len1--;
              dist1++;
            }
          }
        }
      }
      if (len1 === 2) {
        if (here >= 2 && this.buf[here] === this.buf[here - 2]) {
          const dup2Cost = this.symEncoder.writeSymbolCost(this.dup2);
          if (costPerByte1 * 2 > dup2Cost + this.symEncoder.writeSymbolCost(this.buf[here + 1]! & 0xff)) len1 = 0;
        } else if (here >= 1 && here + 1 < this.buf.length && this.buf[here + 1] === this.buf[here - 1]) {
          const dup2Cost = this.symEncoder.writeSymbolCost(this.dup2);
          if (costPerByte1 * 2 > symbolCost + dup2Cost) len1 = 0;
        }
      }
    }
    this.lastDist = dist1;
    return len1;
  }

  private lastDist = 0;

  private findMatch(index: number): number {
    const literalCostCache = this.literalCostCache;
    const maxIndexMinusIndex = this.buf.length - index;
    let bestLength = 0;
    let bestDist = 0;
    let bestGain = 0;
    let bestCopyCost = 0;
    let maxComputedLength = 0;
    if (maxIndexMinusIndex > 1) {
      const pos = ((this.buf[index]! & 0xff) << 8) | (this.buf[index + 1]! & 0xff);
      let prevNode = -1;
      let hNodeCount = 0;
      let hNode = this.hashHead[pos]!;
      while (hNode !== -1) {
        let i = hNode;
        let dist = index - i;
        const nextNode = this.hashNext[i]!;
        hNodeCount++;
        if (hNodeCount > 256 || dist > this.distMax) {
          if (this.hashHead[pos] === hNode) this.hashHead[pos] = -1;
          else if (prevNode !== -1) this.hashNext[prevNode] = -1;
          break;
        }
        const maxLen = Math.min(index - i, maxIndexMinusIndex);
        if (maxLen >= 2) {
          i += 2;
          let length = 2;
          for (; length < maxLen && this.buf[i] === this.buf[index + length]; length++) i++;
          if (length >= 2) {
            dist = dist - length + 1;
            if (!(dist > this.distMax || (length === 2 && dist >= 512))) {
              let skip = false;
              if (length <= bestLength && dist > bestDist) {
                if (length <= bestLength - 2) skip = true;
                else if (dist > (bestDist << 3)) {
                  if (length < bestLength || dist > (bestDist << 4)) skip = true;
                }
              }
              if (!skip) {
                let literalCost = 0;
                if (length > maxComputedLength) {
                  const limit = Math.min(length, 32);
                  for (i = maxComputedLength; i < limit; i++) {
                    literalCostCache[i + 1] = literalCostCache[i]! + this.symEncoder.writeSymbolCost(this.buf[index + i]! & 0xff);
                  }
                  maxComputedLength = limit;
                  if (length > 32) {
                    literalCost = literalCostCache[32]!;
                    literalCost += Math.trunc(literalCost / 32) * (length - 32);
                  } else literalCost = literalCostCache[length]!;
                } else literalCost = literalCostCache[length]!;
                if (literalCost > bestGain) {
                  const distRanges = this.getNumDistRanges(dist);
                  let copyCost = this.encodeLengthCost(length, dist, distRanges);
                  if (literalCost - copyCost - (distRanges << 16) > bestGain) {
                    copyCost += this.encodeDistance2Cost(dist, distRanges);
                    const gain = literalCost - copyCost;
                    if (gain > bestGain) {
                      bestGain = gain;
                      bestLength = length;
                      bestDist = dist;
                      bestCopyCost = copyCost;
                    }
                  }
                }
              }
            }
          }
        }
        prevNode = hNode;
        hNode = nextNode;
      }
    }
    this.matchCostPerByte = bestLength > 0 ? Math.trunc(bestCopyCost / bestLength) : 0;
    this.matchDist = bestDist;
    this.matchGain = bestGain;
    return bestLength;
  }

  private getNumDistRanges(dist: number): number {
    const needed = bitsUsed(dist - 1);
    return Math.trunc((needed + 3 - 1) / 3);
  }

  private encodeLength(value: number, dist: number, numDistRanges: number): void {
    let v = dist >= 512 ? value - 3 : value - 2;
    const used = bitsUsed(v);
    let i = 2;
    while (i < used) i += 2;
    let mask = 1 << (i - 1);
    let symbol = used > 2 ? 2 : 0;
    if ((v & mask) !== 0) symbol |= 1;
    mask >>= 1;
    symbol <<= 1;
    if ((v & mask) !== 0) symbol |= 1;
    mask >>= 1;
    this.symEncoder.writeSymbol(256 + symbol + (numDistRanges - 1) * 8);
    for (i = used - 2; i >= 1; i -= 2) {
      symbol = i > 2 ? 2 : 0;
      if ((v & mask) !== 0) symbol |= 1;
      mask >>= 1;
      symbol <<= 1;
      if ((v & mask) !== 0) symbol |= 1;
      mask >>= 1;
      this.lenEncoder.writeSymbol(symbol);
    }
  }

  private encodeLengthCost(value: number, dist: number, numDistRanges: number): number {
    const v = dist >= 512 ? value - 3 : value - 2;
    const used = bitsUsed(v);
    let i = 2;
    while (i < used) i += 2;
    let mask = 1 << (i - 1);
    let symbol = used > 2 ? 2 : 0;
    if ((v & mask) !== 0) symbol |= 1;
    mask >>= 1;
    symbol <<= 1;
    if ((v & mask) !== 0) symbol |= 1;
    mask >>= 1;
    let cost = this.symEncoder.writeSymbolCost(256 + symbol + (numDistRanges - 1) * 8);
    for (i = used - 2; i >= 1; i -= 2) {
      symbol = i > 2 ? 2 : 0;
      if ((v & mask) !== 0) symbol |= 1;
      mask >>= 1;
      symbol <<= 1;
      if ((v & mask) !== 0) symbol |= 1;
      mask >>= 1;
      cost += this.lenEncoder.writeSymbolCost(symbol);
    }
    return cost;
  }

  private encodeDistance2(value: number, distRanges: number): void {
    const v = value - 1;
    for (let i = (distRanges - 1) * 3; i >= 0; i -= 3) this.distEncoder.writeSymbol((v >>> i) & 7);
  }

  private encodeDistance2Cost(value: number, distRanges: number): number {
    let cost = 0;
    const v = value - 1;
    for (let i = (distRanges - 1) * 3; i >= 0; i -= 3) cost += this.distEncoder.writeSymbolCost((v >>> i) & 7);
    return cost;
  }

  private updateModel(index: number): void {
    if (index <= 0) return;
    const c = this.buf[index]!;
    const prev = this.buf[index - 1]!;
    const pos = ((prev & 0xff) << 8) | (c & 0xff);
    this.hashNext[index - 1] = this.hashHead[pos]!;
    this.hashHead[pos] = index - 1;
  }
}

function write255UShort(builder: ByteBuilder, value: number): void {
  if (value < 0) throw new Error("MTX write255UShort negative value");
  if (value < 253) builder.writeByte(value);
  else if (value < 506) {
    builder.writeByte(255);
    builder.writeByte(value - 253);
  } else if (value < 762) {
    builder.writeByte(254);
    builder.writeByte(value - 506);
  } else {
    builder.writeByte(253);
    builder.writeByte(value >> 8);
    builder.writeByte(value);
  }
}

function write255Short(builder: ByteBuilder, raw: number): void {
  let value = raw << 16 >> 16;
  const lowestCode = 250;
  if (value >= 3 * lowestCode || value <= -3 * lowestCode) {
    builder.writeByte(253);
    builder.writeByte(value >> 8);
    builder.writeByte(value);
    return;
  }
  if (value < 0) {
    builder.writeByte(250);
    value = -value;
  }
  if (value >= lowestCode) {
    value -= lowestCode;
    if (value >= lowestCode) {
      value -= lowestCode;
      builder.writeByte(254);
    } else builder.writeByte(255);
  }
  builder.writeByte(value);
}

interface GlyphData {
  numberOfContours: number;
  bbox: [number, number, number, number];
  simple?: {
    contours: Array<{ numPoints: number }>;
    points: Array<{ x: number; y: number; onCurve: boolean }>;
    instructions: Uint8Array;
  };
  composite?: {
    components: Array<{ flags: number; glyphIndex: number; argBytes: Uint8Array; transformBytes: Uint8Array }>;
    instructions?: Uint8Array;
  };
}

function i16(bytes: Uint8Array, offset: number): number {
  return dataView(bytes).getInt16(offset, false);
}
function u16(bytes: Uint8Array, offset: number): number {
  return dataView(bytes).getUint16(offset, false);
}
function u32(bytes: Uint8Array, offset: number): number {
  return dataView(bytes).getUint32(offset, false);
}
function i8(bytes: Uint8Array, offset: number): number {
  return dataView(bytes).getInt8(offset);
}
function i32(bytes: Uint8Array, offset: number): number {
  return dataView(bytes).getInt32(offset, false);
}

function parseSimpleGlyph(glyph: Uint8Array, numContours: number, bbox: [number, number, number, number]): GlyphData {
  let p = 10;
  const endPts: number[] = [];
  for (let i = 0; i < numContours; i++) {
    endPts.push(u16(glyph, p));
    p += 2;
  }
  const instructionLength = u16(glyph, p);
  p += 2;
  const instructions = glyph.slice(p, p + instructionLength);
  p += instructionLength;
  const totalPoints = numContours > 0 ? endPts[numContours - 1]! + 1 : 0;
  const flags: number[] = [];
  while (flags.length < totalPoints) {
    const flag = glyph[p++]!;
    flags.push(flag);
    if (flag & 0x08) {
      const repeat = glyph[p++]!;
      for (let r = 0; r < repeat; r++) flags.push(flag);
    }
  }
  const xs = new Array<number>(totalPoints).fill(0);
  const ys = new Array<number>(totalPoints).fill(0);
  let lastX = 0;
  for (let i = 0; i < totalPoints; i++) {
    const flag = flags[i]!;
    let dx = 0;
    if (flag & 0x02) {
      dx = glyph[p++]!;
      if (!(flag & 0x10)) dx = -dx;
    } else if (!(flag & 0x10)) {
      dx = i16(glyph, p);
      p += 2;
    }
    lastX += dx;
    xs[i] = lastX;
  }
  let lastY = 0;
  for (let i = 0; i < totalPoints; i++) {
    const flag = flags[i]!;
    let dy = 0;
    if (flag & 0x04) {
      dy = glyph[p++]!;
      if (!(flag & 0x20)) dy = -dy;
    } else if (!(flag & 0x20)) {
      dy = i16(glyph, p);
      p += 2;
    }
    lastY += dy;
    ys[i] = lastY;
  }
  const contours: Array<{ numPoints: number }> = [];
  let start = 0;
  for (let i = 0; i < numContours; i++) {
    const end = endPts[i]!;
    contours.push({ numPoints: end - start + 1 });
    start = end + 1;
  }
  const points = flags.map((flag, i) => ({ x: xs[i]!, y: ys[i]!, onCurve: (flag & 1) !== 0 }));
  return { numberOfContours: numContours, bbox, simple: { contours, points, instructions } };
}

function parseGlyph(glyph: Uint8Array): GlyphData | null {
  if (glyph.length === 0) return null;
  const numContours = i16(glyph, 0);
  const bbox: [number, number, number, number] = [i16(glyph, 2), i16(glyph, 4), i16(glyph, 6), i16(glyph, 8)];
  if (numContours >= 0) return parseSimpleGlyph(glyph, numContours, bbox);
  if (numContours !== -1) return null;
  let p = 10;
  const components: Array<{ flags: number; glyphIndex: number; argBytes: Uint8Array; transformBytes: Uint8Array }> = [];
  let haveInstructions = false;
  while (p + 4 <= glyph.length) {
    const flags = u16(glyph, p);
    const glyphIndex = u16(glyph, p + 2);
    p += 4;
    const argBytesLen = flags & 0x0001 ? 4 : 2;
    const argBytes = glyph.slice(p, p + argBytesLen);
    p += argBytesLen;
    let transformLen = 0;
    if (flags & 0x0008) transformLen = 2;
    else if (flags & 0x0040) transformLen = 4;
    else if (flags & 0x0080) transformLen = 8;
    const transformBytes = glyph.slice(p, p + transformLen);
    p += transformLen;
    components.push({ flags, glyphIndex, argBytes, transformBytes });
    haveInstructions = (flags & 0x0100) !== 0;
    if (!(flags & 0x0020)) break;
  }
  let instructions: Uint8Array | undefined;
  if (haveInstructions && p + 2 <= glyph.length) {
    const len = u16(glyph, p);
    p += 2;
    instructions = glyph.slice(p, p + len);
  }
  return { numberOfContours: -1, bbox, composite: { components, ...(instructions ? { instructions } : {}) } };
}

class GlyfEncoder {
  readonly glyf = new ByteBuilder();
  readonly push = new ByteBuilder();
  readonly code = new ByteBuilder();

  constructor(private readonly glyfTable: Uint8Array, private readonly glyphOffsets: number[]) {}

  encode(): void {
    for (let glyphId = 0; glyphId < this.glyphOffsets.length - 1; glyphId++) {
      const start = this.glyphOffsets[glyphId]!;
      const end = this.glyphOffsets[glyphId + 1]!;
      const glyph = end > start ? this.glyfTable.subarray(start, Math.min(end, this.glyfTable.length)) : new Uint8Array(0);
      this.writeGlyph(parseGlyph(glyph));
    }
  }

  private writeGlyph(glyph: GlyphData | null): void {
    if (!glyph) {
      this.writeUShort(0);
      return;
    }
    if (glyph.simple) this.writeSimpleGlyph(glyph);
    else if (glyph.composite) this.writeCompositeGlyph(glyph);
    else this.writeUShort(0);
  }

  private writeUShort(value: number): void {
    this.glyf.writeUShortBE(value);
  }

  private writeInstructions(instructions: Uint8Array): void {
    let i = 0;
    const result: number[] = [];
    const instrSize = instructions.length;
    while (i + 1 < instrSize) {
      let ix = i;
      const instr = instructions[ix++]!;
      let n = 0;
      let size = 0;
      if (instr === 0x40 || instr === 0x41) {
        n = instructions[ix++]!;
        size = (instr & 1) + 1;
      } else if (instr >= 0xb0 && instr < 0xc0) {
        n = 1 + (instr & 7);
        size = ((instr & 8) >> 3) + 1;
      } else break;
      if (i + size * n > instrSize) break;
      for (let j = 0; j < n; j++) {
        if (size === 1) result.push(instructions[ix]!);
        else result.push(i16(instructions, ix));
        ix += size;
      }
      i = ix;
    }
    const codeSize = instrSize - i;
    write255UShort(this.glyf, result.length);
    write255UShort(this.glyf, codeSize);
    this.encodePushSequence(result);
    if (codeSize > 0) this.code.writeBytes(instructions, i, instrSize);
  }

  private encodePushSequence(data: number[]): void {
    const n = data.length;
    let hopSkip = 0;
    for (let i = 0; i < n; i++) {
      if ((hopSkip & 1) === 0) {
        const val = data[i]!;
        if (hopSkip === 0 && i >= 2 && i + 2 < n && val === data[i - 2] && val === data[i + 2]) {
          if (i + 4 < n && val === data[i + 4]) {
            this.push.writeByte(252);
            hopSkip = 0x14;
          } else {
            this.push.writeByte(251);
            hopSkip = 4;
          }
        } else write255Short(this.push, val);
      }
      hopSkip >>= 1;
    }
  }

  private writeSimpleGlyph(glyph: GlyphData): void {
    const simple = glyph.simple!;
    const numContours = glyph.numberOfContours;
    this.writeUShort(numContours);
    for (let i = 0; i < numContours; i++) {
      write255UShort(this.glyf, simple.contours[i]!.numPoints - (i === 0 ? 1 : 0));
    }
    const payload = new ByteBuilder(simple.points.length + 16);
    let lastX = 0;
    let lastY = 0;
    let pointIndex = 0;
    for (let i = 0; i < numContours; i++) {
      const numPoints = simple.contours[i]!.numPoints;
      for (let j = 0; j < numPoints; j++, pointIndex++) {
        const pt = simple.points[pointIndex]!;
        const dx = pt.x - lastX;
        const dy = pt.y - lastY;
        this.writeTriplet(payload, pt.onCurve, dx, dy);
        lastX = pt.x;
        lastY = pt.y;
      }
    }
    this.glyf.writeBytes(payload.bytes());
    if (numContours > 0) this.writeInstructions(simple.instructions);
  }

  private writeTriplet(payload: ByteBuilder, onCurve: boolean, x: number, y: number): void {
    const absX = Math.abs(x);
    const absY = Math.abs(y);
    const onCurveBit = onCurve ? 0 : 128;
    const xSignBit = x < 0 ? 0 : 1;
    const ySignBit = y < 0 ? 0 : 1;
    const xySignBits = xSignBit + 2 * ySignBit;
    if (x === 0 && absY < 1280) {
      this.glyf.writeByte(onCurveBit + ((absY & 0xf00) >> 7) + ySignBit);
      payload.writeByte(absY & 0xff);
    } else if (y === 0 && absX < 1280) {
      this.glyf.writeByte(onCurveBit + 10 + ((absX & 0xf00) >> 7) + xSignBit);
      payload.writeByte(absX & 0xff);
    } else if (absX < 65 && absY < 65) {
      this.glyf.writeByte(onCurveBit + 20 + ((absX - 1) & 0x30) + (((absY - 1) & 0x30) >> 2) + xySignBits);
      payload.writeByte((((absX - 1) & 0xf) << 4) | ((absY - 1) & 0xf));
    } else if (absX < 769 && absY < 769) {
      this.glyf.writeByte(onCurveBit + 84 + 12 * (((absX - 1) & 0x300) >> 8) + (((absY - 1) & 0x300) >> 6) + xySignBits);
      payload.writeByte((absX - 1) & 0xff);
      payload.writeByte((absY - 1) & 0xff);
    } else if (absX < 4096 && absY < 4096) {
      this.glyf.writeByte(onCurveBit + 120 + xySignBits);
      payload.writeByte(absX >> 4);
      payload.writeByte(((absX & 0xf) << 4) | (absY >> 8));
      payload.writeByte(absY & 0xff);
    } else {
      this.glyf.writeByte(onCurveBit + 124 + xySignBits);
      payload.writeByte(absX >> 8);
      payload.writeByte(absX & 0xff);
      payload.writeByte(absY >> 8);
      payload.writeByte(absY & 0xff);
    }
  }

  private writeCompositeGlyph(glyph: GlyphData): void {
    const comp = glyph.composite!;
    this.writeUShort(-1);
    for (const v of glyph.bbox) this.writeUShort(v);
    for (const part of comp.components) {
      this.writeUShort(part.flags);
      this.writeUShort(part.glyphIndex);
      this.glyf.writeBytes(part.argBytes);
      this.glyf.writeBytes(part.transformBytes);
    }
    if (comp.instructions) this.writeInstructions(comp.instructions);
  }
}

function encodeCvt(cvt: Uint8Array): Uint8Array {
  const numEntries = Math.trunc(cvt.length / 2);
  const out = new ByteBuilder(1 + cvt.length);
  out.writeUShortBE(numEntries);
  let lastValue = 0;
  for (let i = 0; i < numEntries; i++) {
    const value = i16(cvt, i * 2);
    const deltaValue = (value - lastValue) << 16 >> 16;
    const absValue = Math.abs(deltaValue);
    const index = Math.trunc(absValue / 238);
    if (index <= 8) {
      if (deltaValue < 0) {
        out.writeByte(239 + index); // CVT_NEG0 (239) + index
        out.writeByte(absValue - index * 238);
      } else {
        if (index > 0) out.writeByte(248 + index - 1); // CVT_POS1 (248) + index - 1
        out.writeByte(absValue - index * 238);
      }
    } else {
      out.writeByte(238); // CVT_WORDCODE
      out.writeByte(deltaValue >> 8);
      out.writeByte(deltaValue);
    }
    lastValue = value;
  }
  return out.bytes();
}

function encodeHdmx(tables: SfntTables, font: Uint8Array): Uint8Array | null {
  const hdmxT = tables.hdmx;
  if (!hdmxT) return null;
  const hmtxT = tables.hmtx;
  const hheaT = tables.hhea;
  const maxpT = tables.maxp;
  const headT = tables.head;
  if (!hmtxT || !hheaT || !maxpT || !headT) return null;
  const hdmx = font.subarray(hdmxT.offset, hdmxT.offset + hdmxT.length);
  const numRecords = u16(hdmx, 2);
  const recordSize = u32(hdmx, 4);
  const numGlyphs = u16(font, maxpT.offset + 4);
  const unitsPerEm = u16(font, headT.offset + 18);
  const numHMetrics = u16(font, hheaT.offset + 34);
  const advanceWidth = (gid: number): number => {
    const metric = gid < numHMetrics ? gid : numHMetrics - 1;
    return u16(font, hmtxT.offset + metric * 4);
  };
  const magBits = new Array<number>();
  const appendMag = (value: number) => {
    if (value === 0) {
      magBits.push(0);
      return;
    }
    const abs = Math.abs(value);
    for (let i = 0; i < abs; i++) magBits.push(1);
    magBits.push(0, value > 0 ? 0 : 1);
  };
  for (let i = 0; i < numRecords; i++) {
    const record = 8 + i * recordSize;
    const ppem = hdmx[record]!;
    for (let j = 0; j < numGlyphs; j++) {
      const rounded = Math.trunc(Math.trunc((64 * ppem * advanceWidth(j) + Math.trunc(unitsPerEm / 2)) / unitsPerEm) + 32) / 64;
      const roundedInt = Math.trunc(rounded);
      const actual = hdmx[record + 2 + j]!;
      appendMag(actual - roundedInt);
    }
  }
  // MagnitudeDependentWriter writes bits LSB-first.
  const magBytes = new ByteBuilder(Math.ceil(magBits.length / 8) + 1);
  let byteBuf = 0;
  let bitCount = 0;
  for (const bit of magBits) {
    if (bit) byteBuf |= 1 << bitCount;
    bitCount++;
    if (bitCount === 8) {
      magBytes.writeByte(byteBuf);
      byteBuf = 0;
      bitCount = 0;
    }
  }
  if (bitCount > 0) magBytes.writeByte(byteBuf);
  const headerSize = 8;
  const recordHeaderSize = 2;
  const out = new ByteBuilder(headerSize + recordHeaderSize * numRecords + magBytes.length);
  out.writeUShortBE(0);
  out.writeUShortBE(numRecords);
  out.writeByte(0);
  out.writeByte(0);
  out.writeByte(recordSize >> 8);
  out.writeByte(recordSize);
  for (let i = 0; i < numRecords; i++) {
    const record = 8 + i * recordSize;
    out.writeByte(hdmx[record]!);
    out.writeByte(hdmx[record + 1]!);
  }
  out.writeBytes(magBytes.bytes());
  return out.bytes();
}

function tagToInt(tag: string): number {
  return ((tag.charCodeAt(0) << 24) | (tag.charCodeAt(1) << 16) | (tag.charCodeAt(2) << 8) | tag.charCodeAt(3)) >>> 0;
}
function intToTag(value: number): string {
  return String.fromCharCode((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);
}

function buildMtxFontBlock(tables: SfntTables, font: Uint8Array, glyfBytes: Uint8Array, cvtBytes: Uint8Array | undefined, hdmxBytes: Uint8Array | null): Uint8Array {
  const remove = new Set(["VDMX", "glyf", "cvt ", "loca", "hdmx", "head"]);
  const map = new Map<number, Uint8Array | null>();
  for (const [tag, rec] of Object.entries(tables)) {
    if (remove.has(tag)) continue;
    map.set(tagToInt(tag), font.slice(rec.offset, rec.offset + rec.length));
  }
  // The compiled head flips indexToLocFormat to long (1) because loca is null/compressed.
  const headRec = tables.head!;
  const headBytes = font.slice(headRec.offset, headRec.offset + Math.min(54, headRec.length));
  map.set(tagToInt("head"), headBytes);
  map.set(tagToInt("glyf"), glyfBytes);
  map.set(tagToInt("loca"), null);
  if (cvtBytes) map.set(tagToInt("cvt "), cvtBytes);
  if (hdmxBytes) map.set(tagToInt("hdmx"), hdmxBytes);
  const tags = [...map.keys()].sort((a, b) => a - b);
  const nTables = tags.length;
  let size = 12 + 16 * nTables;
  const offsets = new Map<number, number>();
  for (const tag of tags) {
    const data = map.get(tag);
    offsets.set(tag, size);
    if (data) size += (data.length + 3) & ~3;
  }
  const out = new Uint8Array(size);
  const view = dataView(out);
  view.setUint32(0, 0x00010000, false);
  view.setUint16(4, nTables, false);
  let highest = 1;
  while ((highest << 1) <= nTables) highest <<= 1;
  let entrySelector = 0;
  for (let v = highest; v > 1; v >>= 1) entrySelector++;
  view.setUint16(6, highest * 16, false);
  view.setUint16(8, entrySelector, false);
  view.setUint16(10, (nTables - highest) * 16, false);
  let header = 12;
  for (const tag of tags) {
    view.setUint32(header, tag >>> 0, false);
    const data = map.get(tag);
    if (!data) {
      view.setUint32(header + 4, 0, false);
      view.setUint32(header + 8, 0, false);
      view.setUint32(header + 12, 0, false);
    } else {
      view.setUint32(header + 4, 0, false);
      const off = offsets.get(tag)!;
      view.setUint32(header + 8, off, false);
      view.setUint32(header + 12, data.length, false);
      out.set(data, off);
    }
    header += 16;
  }
  return out;
}

function writeBE24(out: Uint8Array, value: number, off: number): void {
  out[off] = (value >> 16) & 0xff;
  out[off + 1] = (value >> 8) & 0xff;
  out[off + 2] = value & 0xff;
}

/**
 * Compress a TrueType (`glyf`) sfnt font to a MicroType Express payload.
 * Throws for non-TrueType fonts or malformed required tables.
 */
export function compressMtx(font: Uint8Array): Uint8Array {
  if (!(font instanceof Uint8Array) || font.length < 12) throw new Error("MTX: 字体数据不足");
  const version = u32(font, 0);
  if (version !== 0x00010000 && version !== 0x74727565) throw new Error("MTX: 仅支持 TrueType glyf 轮廓字体");
  const tables = readSfntTables(font);
  for (const required of ["head", "glyf", "loca", "maxp"]) if (!tables[required]) throw new Error(`MTX: 缺少 ${required} 表`);
  const headRec = tables.head!;
  const locaRec = tables.loca!;
  const glyfRec = tables.glyf!;
  const format = i16(font, headRec.offset + 50);
  const numGlyphs = u16(font, tables.maxp!.offset + 4);
  const loca = font.subarray(locaRec.offset, locaRec.offset + locaRec.length);
  const offsets: number[] = [];
  for (let i = 0; i <= numGlyphs; i++) {
    offsets.push(format === 0 ? u16(loca, i * 2) * 2 : u32(loca, i * 4));
  }
  const glyfBytes = font.subarray(glyfRec.offset, glyfRec.offset + glyfRec.length);
  const glyfEncoder = new GlyfEncoder(glyfBytes, offsets);
  glyfEncoder.encode();
  const cvt = tables["cvt "] ? encodeCvt(font.subarray(tables["cvt "].offset, tables["cvt "].offset + tables["cvt "].length)) : undefined;
  const hdmxBytes = encodeHdmx(tables, font);
  const block1 = buildMtxFontBlock(tables, font, glyfEncoder.glyf.bytes(), cvt, hdmxBytes);
  const block2 = glyfEncoder.push.bytes();
  const block3 = glyfEncoder.code.bytes();
  const copyDist = Math.max(block1.length, block2.length, block3.length) + PRELOAD_SIZE;
  const compressed1 = new LzcompCompressor().compress(block1);
  const compressed2 = new LzcompCompressor().compress(block2);
  const compressed3 = new LzcompCompressor().compress(block3);
  const result = new Uint8Array(10 + compressed1.length + compressed2.length + compressed3.length);
  result[0] = 3;
  writeBE24(result, copyDist, 1);
  const offset2 = 10 + compressed1.length;
  const offset3 = offset2 + compressed2.length;
  writeBE24(result, offset2, 4);
  writeBE24(result, offset3, 7);
  result.set(compressed1, 10);
  result.set(compressed2, offset2);
  result.set(compressed3, offset3);
  return result;
}
