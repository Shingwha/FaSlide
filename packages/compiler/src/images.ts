import { SaxesParser } from "saxes";

const SVG_NS = "http://www.w3.org/2000/svg";
const BLOCKED_ELEMENTS = new Set([
  "script",
  "foreignobject",
  "animate",
  "animatemotion",
  "animatetransform",
  "set",
  "discard",
  "handler",
]);
const LENGTH_UNITS: Record<string, number> = {
  "": 1,
  px: 1,
  pt: 96 / 72,
  pc: 16,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
  q: 96 / 101.6,
};

export interface ImageInfo {
  width: number;
  height: number;
  mime: string;
  ext: "png" | "jpg" | "gif" | "svg";
}

function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!sig.every((b, i) => bytes[i] === b)) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: dv.getUint32(16, false), height: dv.getUint32(20, false) };
}

function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = bytes[offset + 1]!;
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = (bytes[offset + 2]! << 8) | bytes[offset + 3]!;
    if (length < 2 || offset + 2 + length > bytes.length) break;
    const isSof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
    if (isSof) {
      const height = (bytes[offset + 5]! << 8) | bytes[offset + 6]!;
      const width = (bytes[offset + 7]! << 8) | bytes[offset + 8]!;
      return { width, height };
    }
    offset += 2 + length;
  }
  return null;
}

function gifSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 10 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x38) return null;
  if (!((bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61)) return null;
  const width = bytes[6]! | (bytes[7]! << 8);
  const height = bytes[8]! | (bytes[9]! << 8);
  return width > 0 && height > 0 ? { width, height } : null;
}

function parseLength(value: string | undefined): number | null {
  if (!value) return null;
  const match = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)\s*$/i.exec(value);
  if (!match) return null;
  const unit = (match[2] ?? "").toLowerCase();
  if (unit === "%") return null;
  const scale = LENGTH_UNITS[unit];
  if (!scale) return null;
  const length = Number(match[1]) * scale;
  return Number.isFinite(length) && length > 0 ? length : null;
}

function parseViewBox(value: string | undefined): { width: number; height: number } | null {
  if (!value) return null;
  const values = value.trim().split(/[\s,]+/).map(Number);
  if (values.length !== 4 || values.some((item) => !Number.isFinite(item))) return null;
  const width = values[2]!;
  const height = values[3]!;
  return width > 0 && height > 0 ? { width, height } : null;
}

function svgSize(bytes: Uint8Array): { width: number; height: number } | null {
  let source: string;
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    return null;
  }
  if (!source.trim()) return null;

  const parser = new SaxesParser({ xmlns: true, position: false });
  let root: { width?: string; height?: string; viewBox?: string } | undefined;
  let depth = 0;
  let styleDepth = 0;
  let invalid = false;
  let parseError: Error | null = null;

  parser.on("doctype", () => { invalid = true; });
  parser.on("processinginstruction", () => { invalid = true; });
  parser.on("error", (error) => { parseError = error; });
  parser.on("text", (text) => {
    if (styleDepth > 0 && (/@import/i.test(text) || /url\(\s*['"]?\s*(?!#)/i.test(text))) invalid = true;
  });
  parser.on("opentag", (tag) => {
    if (invalid) return;
    depth++;
    if (depth === 1) {
      if (tag.local !== "svg" || tag.uri !== SVG_NS) {
        invalid = true;
        return;
      }
      root = {
        width: tag.attributes.width?.value,
        height: tag.attributes.height?.value,
        viewBox: tag.attributes.viewBox?.value,
      };
    }
    if (BLOCKED_ELEMENTS.has(tag.local.toLowerCase())) {
      invalid = true;
      return;
    }
    if (tag.local.toLowerCase() === "style") styleDepth++;
    for (const attribute of Object.values(tag.attributes)) {
      const local = attribute.local.toLowerCase();
      const value = attribute.value;
      if (local.startsWith("on") || /@import/i.test(value) || /url\(\s*['"]?\s*(?!#)/i.test(value)) {
        invalid = true;
        return;
      }
      if (local === "href" && value.trim() && !value.trim().startsWith("#")) {
        invalid = true;
        return;
      }
    }
  });
  parser.on("closetag", (tag) => {
    if (tag.local.toLowerCase() === "style" && styleDepth > 0) styleDepth--;
    if (depth > 0) depth--;
  });

  try {
    parser.write(source).close();
  } catch {
    return null;
  }
  if (invalid || parseError || !root || depth !== 0) return null;

  const viewBox = parseViewBox(root.viewBox);
  const explicitWidth = parseLength(root.width);
  const explicitHeight = parseLength(root.height);
  if (explicitWidth && explicitHeight) return { width: explicitWidth, height: explicitHeight };
  if (viewBox) return viewBox;
  return null;
}

export function imageSizeAndMime(bytes: Uint8Array): ImageInfo | null {
  const png = pngSize(bytes);
  if (png) return { ...png, mime: "image/png", ext: "png" };
  const jpg = jpegSize(bytes);
  if (jpg) return { ...jpg, mime: "image/jpeg", ext: "jpg" };
  const gif = gifSize(bytes);
  if (gif) return { ...gif, mime: "image/gif", ext: "gif" };
  const svg = svgSize(bytes);
  if (svg) return { ...svg, mime: "image/svg+xml", ext: "svg" };
  return null;
}
