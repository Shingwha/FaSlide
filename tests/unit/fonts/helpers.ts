import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { FontFaceDef } from "@faslide/core";
import { buildTinyTtf } from "./tiny-font";

export const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../packages/fonts");
export const REPO_ROOT = resolve(PACKAGE_DIR, "../..");
/** 仅含注册表元数据与许可说明的仓库目录；不应再出现任何字体二进制。 */
export const FONT_ASSETS_DIR = resolve(REPO_ROOT, "assets/fonts");
export const FONT_TEST_FIXTURES_DIR = resolve(REPO_ROOT, "tests/unit/fonts/fixtures");

/** 测试用内存生成的微型 TTF（默认族 Tiny Sans、Regular、fsType=0）。 */
export const TINY_TTF = buildTinyTtf();
/** 带旧式 Windows 族名 + 规范 ID16 的 700 字重变体，用于验证 name 表规范化与 fsType=8。 */
export const TINY_DISPLAY_TTF = buildTinyTtf({
  family: "Tiny Display",
  legacyFamily: "Tiny Display Bold",
  weight: 700,
  fsType: 8,
});
/** 所有测试 face 都把字节注入 loader；仓库不提供任何随包字体资产。 */
export const TINY_FACE_BYTES: Record<string, Uint8Array> = {
  "builtin:TinyDisplay-Bold.ttf": TINY_DISPLAY_TTF,
  "builtin:TinySans-Regular.ttf": TINY_TTF,
};
export const FACES: FontFaceDef[] = [
  {
    id: "display",
    family: "Tiny Display",
    weight: 700,
    style: "normal",
    format: "ttf",
    source: "builtin:TinyDisplay-Bold.ttf",
    embed: true,
  },
  {
    id: "body",
    family: "Tiny Sans",
    weight: 400,
    style: "normal",
    format: "ttf",
    source: "builtin:TinySans-Regular.ttf",
    embed: true,
  },
];
export const TINY_IDS = ["display", "body"] as const;

export function sha256Hex(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export interface EotHeader {
  eotSize: number;
  fontDataSize: number;
  version: number;
  flags: number;
  panose: Uint8Array;
  charset: number;
  italic: number;
  weight: number;
  fsType: number;
  magic: number;
  unicodeRanges: number[];
  codePageRanges: number[];
  checkSumAdjustment: number;
  family: string;
  style: string;
  versionName: string;
  fullName: string;
  dataOffset: number;
}

/** Test-side EOT v2.2 header reader (independent from the writer implementation). */
export function parseEotHeader(eot: Uint8Array): EotHeader {
  const dv = new DataView(eot.buffer, eot.byteOffset, eot.byteLength);
  const u16 = (o: number) => dv.getUint16(o, true);
  const u32 = (o: number) => dv.getUint32(o, true);
  let p = 82;
  const readName = (): string => {
    const size = u16(p);
    p += 2;
    let s = "";
    for (let i = 0; i + 1 < size; i += 2) {
      const code = u16(p + i);
      if (code !== 0) s += String.fromCharCode(code);
    }
    p += size;
    const padding = u16(p);
    p += 2;
    if (padding !== 0) throw new Error("EOT 字符串 padding 非 0");
    return s;
  };
  const family = readName();
  const style = readName();
  const versionName = readName();
  const fullName = readName();
  const rootStringSize = u16(p);
  p += 2 + rootStringSize;
  const rootChecksum = u32(p);
  p += 4;
  const eudcCodePage = u32(p);
  p += 4;
  const padding6 = u16(p);
  p += 2;
  const signatureSize = u16(p);
  p += 2 + signatureSize;
  p += 4 + 4; // EUDCFlags + EUDCFontSize
  if (rootChecksum !== 0x50475342) throw new Error(`EOT RootStringCheckSum 异常 0x${rootChecksum.toString(16)}`);
  if (eudcCodePage !== 0x4e4) throw new Error(`EOT EUDCCodePage 异常 0x${eudcCodePage.toString(16)}`);
  if (padding6 !== 0) throw new Error("EOT Padding6 非 0");
  return {
    eotSize: u32(0),
    fontDataSize: u32(4),
    version: u32(8),
    flags: u32(12),
    panose: eot.slice(16, 26),
    charset: eot[26]!,
    italic: eot[27]!,
    weight: u32(28),
    fsType: u16(32),
    magic: u16(34),
    unicodeRanges: [u32(36), u32(40), u32(44), u32(48)],
    codePageRanges: [u32(52), u32(56)],
    checkSumAdjustment: u32(60),
    family,
    style,
    versionName,
    fullName,
    dataOffset: p,
  };
}

/** Parse SVG path data produced by glyphSvgPath; throws on malformed tokens. */
export function parseSvgPath(d: string): { cmd: string; values: number[] }[] {
  if (d === "") return [];
  const tokens = d.split(" ");
  const out: { cmd: string; values: number[] }[] = [];
  let i = 0;
  while (i < tokens.length) {
    const cmd = tokens[i++]!;
    if (!/^[MLQCZ]$/.test(cmd) || cmd.length !== 1) throw new Error(`非法 SVG 命令 "${cmd}"`);
    const arity = cmd === "Z" ? 0 : cmd === "M" || cmd === "L" ? 2 : cmd === "Q" ? 4 : 6;
    const values: number[] = [];
    for (let k = 0; k < arity; k++) {
      const raw = tokens[i++];
      if (raw === undefined) throw new Error(`SVG 命令 ${cmd} 参数不足`);
      if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(raw)) throw new Error(`非法 SVG 数字 token "${raw}"`);
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new Error(`非有限 SVG 坐标 "${raw}"`);
      values.push(n);
    }
    out.push({ cmd, values });
  }
  return out;
}
