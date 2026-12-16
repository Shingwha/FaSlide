export const NS = {
  p: "http://schemas.openxmlformats.org/presentationml/2006/main",
  a: "http://schemas.openxmlformats.org/drawingml/2006/main",
  r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  rel: "http://schemas.openxmlformats.org/package/2006/relationships",
  ct: "http://schemas.openxmlformats.org/package/2006/content-types",
} as const;

export function xmlHeader(): string {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
}

function stripInvalidXml(value: string): string {
  // XML 1.0 forbids most C0 control characters (tab/LF/CR are allowed).
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

export function esc(value: unknown): string {
  return stripInvalidXml(String(value ?? ""))
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function escAttr(value: unknown): string {
  return stripInvalidXml(String(value ?? ""))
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
  const a = attrs(attributes);
  return children ? `<${name}${a}>${children}</${name}>` : `<${name}${a}/>`;
}

export interface RgbValue {
  hex: string;
  alpha: number;
}

export function parseCssColor(color: string): RgbValue {
  const raw = color.trim();
  const match = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(raw);
  if (!match) throw new Error(`颜色必须是 #RRGGBB 或 #RRGGBBAA，收到 ${color}`);
  const hex = match[1]!.toUpperCase();
  const alpha = match[2] ? Number.parseInt(match[2], 16) / 255 : 1;
  return { hex, alpha };
}

export function srgbXml(color: string, opacityMultiplier = 1): string {
  const { hex, alpha } = parseCssColor(color);
  const a = Math.max(0, Math.min(1, alpha * opacityMultiplier));
  const alphaXml = a < 0.9995 ? `<a:alpha val="${Math.round(a * 100000)}"/>` : "";
  return a < 0.9995 ? `<a:srgbClr val="${hex}">${alphaXml}</a:srgbClr>` : `<a:srgbClr val="${hex}"/>`;
}

export function solidFill(color: string, opacityMultiplier = 1): string {
  return `<a:solidFill>${srgbXml(color, opacityMultiplier)}</a:solidFill>`;
}
