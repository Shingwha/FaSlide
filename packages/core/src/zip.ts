/**
 * Minimal deterministic ZIP reader/writer backed by Node's built-in zlib.
 * Replaces the third-party fflate dependency for PPTX/XLSX/release archives.
 */
import { deflateRawSync, inflateRawSync } from "node:zlib";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function strToU8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function strFromU8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8").decode(bytes);
}

export interface ZipOptions {
  /** 1-9 deflate level; 0 stores every entry. Default 6. */
  level?: number;
  /** DOS timestamp for reproducible archives; defaults to 1980-01-01 when omitted. */
  mtime?: Date;
}

function dosDateTime(date: Date | undefined): { time: number; date: number } {
  if (!date) return { time: 0, date: (1 << 5) | 1 };
  const year = Math.max(1980, date.getFullYear());
  return {
    time: ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | ((date.getSeconds() >> 1) & 31),
    date: ((year - 1980) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31),
  };
}

/** Write a standard non-ZIP64 archive; entries are emitted in object key order. */
export function zipSync(files: Record<string, Uint8Array>, options: ZipOptions = {}): Uint8Array {
  const level = options.level ?? 6;
  const stamp = dosDateTime(options.mtime);
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  for (const [name, data] of Object.entries(files)) {
    const raw = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
    const nameBytes = strToU8(name);
    const crc = crc32(raw);
    const compressed = level > 0 && raw.length > 0 ? new Uint8Array(deflateRawSync(raw, { level })) : null;
    const useDeflate = !!compressed && compressed.length < raw.length;
    const body = useDeflate ? compressed : raw;
    const method = useDeflate ? 8 : 0;
    const flags = 0x0800; // UTF-8 file names
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, flags, true);
    lv.setUint16(8, method, true);
    lv.setUint16(10, stamp.time, true);
    lv.setUint16(12, stamp.date, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, body.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    localParts.push(local, body);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, flags, true);
    cv.setUint16(10, method, true);
    cv.setUint16(12, stamp.time, true);
    cv.setUint16(14, stamp.date, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, body.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);
    offset += local.length + body.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, centralParts.length, true);
  ev.setUint16(10, centralParts.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const all = [...localParts, ...centralParts, end];
  const output = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let cursor = 0;
  for (const part of all) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}

/** Read stored/deflated entries from a standard ZIP archive. */
export function unzipSync(input: Uint8Array): Record<string, Uint8Array> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("ZIP: 找不到中央目录结尾");
  const count = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  const files: Record<string, Uint8Array> = {};
  for (let index = 0; index < count; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("ZIP: 中央目录损坏");
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = new TextDecoder(flags & 0x0800 ? "utf-8" : "utf-8").decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    if (flags & 0x0001) throw new Error(`ZIP: 不支持加密条目 ${name}`);
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error(`ZIP: 本地文件头损坏 ${name}`);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const body = bytes.subarray(start, start + compressedSize);
    if (method === 0) files[name] = new Uint8Array(body);
    else if (method === 8) files[name] = new Uint8Array(inflateRawSync(body));
    else throw new Error(`ZIP: 不支持的压缩方法 ${method}（${name}）`);
  }
  return files;
}
