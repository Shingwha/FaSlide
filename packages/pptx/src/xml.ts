/** Shared XML builders, escaping and DrawingML color helpers for the whole PPTX package. */
import { parseHex } from "@faslide/contracts";

export const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

export const NS = {
  p: "http://schemas.openxmlformats.org/presentationml/2006/main",
  a: "http://schemas.openxmlformats.org/drawingml/2006/main",
  r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  rel: "http://schemas.openxmlformats.org/package/2006/relationships",
  ct: "http://schemas.openxmlformats.org/package/2006/content-types",
  c: "http://schemas.openxmlformats.org/drawingml/2006/chart",
} as const;

export const CHART_URI = NS.c;
export const PACKAGE_REL_TYPE = `${NS.r}/package`;
export const CHART_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.drawingml.chart+xml";

export function xmlHeader(): string {
  return `${XML_DECL}\n`;
}

/** Remove characters that XML 1.0 does not allow while preserving valid text and surrogate pairs. */
function stripInvalidXmlChars(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code === 0x9 || code === 0xa || code === 0xd) {
      out += value[i];
      continue;
    }
    if (code < 0x20 || (code >= 0x7f && code <= 0x84) || (code >= 0x86 && code <= 0x9f)) continue;
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += value[i]! + value[i + 1]!;
        i++;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) continue;
    if (code === 0xfffe || code === 0xffff) continue;
    out += value[i];
  }
  return out;
}

/** Escape XML text-node content. */
export function esc(value: unknown): string {
  return stripInvalidXmlChars(String(value ?? ""))
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Escape XML attribute values, including quotes and whitespace that must be preserved. */
export function escAttr(value: unknown): string {
  return stripInvalidXmlChars(String(value ?? ""))
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/\r/g, "&#13;")
    .replace(/\n/g, "&#10;")
    .replace(/\t/g, "&#9;");
}

export function attrs(values: Record<string, string | number | boolean | undefined | null>): string {
  let out = "";
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null) continue;
    out += ` ${key}="${escAttr(value)}"`;
  }
  return out;
}

/** Element builder; empty children produce a self-closing element. */
export function el(name: string, attributes: Record<string, string | number | boolean | undefined | null> = {}, children = ""): string {
  const serialized = attrs(attributes);
  return children ? `<${name}${serialized}>${children}</${name}>` : `<${name}${serialized}/>`;
}

export interface ParsedHexColor {
  /** Six uppercase hex digits used by OOXML a:srgbClr/@val. */
  rgb: string;
  /** Alpha in 0..1; six-digit colors are opaque. */
  alpha: number;
}

export function parseHexColor(color: string): ParsedHexColor {
  let rgba;
  try {
    rgba = parseHex(color.trim());
  } catch {
    throw new Error(`颜色必须是 #RRGGBB 或 #RRGGBBAA，收到 ${color}`);
  }
  const hex = (value: number) => Math.round(value).toString(16).padStart(2, "0");
  return { rgb: `${hex(rgba.r)}${hex(rgba.g)}${hex(rgba.b)}`.toUpperCase(), alpha: rgba.a };
}

/** DrawingML sRGB color with optional alpha. */
export function srgbXml(color: string, opacityMultiplier = 1): string {
  const { rgb, alpha } = parseHexColor(color);
  const effective = Math.max(0, Math.min(1, alpha * opacityMultiplier));
  return effective < 0.9995
    ? `<a:srgbClr val="${rgb}"><a:alpha val="${Math.round(effective * 100000)}"/></a:srgbClr>`
    : `<a:srgbClr val="${rgb}"/>`;
}

export function solidFill(color: string, opacityMultiplier = 1): string {
  return `<a:solidFill>${srgbXml(color, opacityMultiplier)}</a:solidFill>`;
}

/** Convert a 0-based column index to Excel column letters. */
export function colLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const remainder = (n - 1) % 26;
    out = String.fromCharCode(65 + remainder) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}
