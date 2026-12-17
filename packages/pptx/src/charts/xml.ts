/** 图表包内部的最小 XML 构造/转义工具（不依赖任何第三方 XML 库）。 */

export const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

export const C_NS = "http://schemas.openxmlformats.org/drawingml/2006/chart";
export const A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
export const R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
export const P_NS = "http://schemas.openxmlformats.org/presentationml/2006/main";
export const PKG_RELS_NS = "http://schemas.openxmlformats.org/package/2006/relationships";

/** 图标关系类型：chartN.xml.rels 指向内嵌工作簿。 */
export const PACKAGE_REL_TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/package";
/** PowerPoint 经典图表部件的内容类型。 */
export const CHART_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.drawingml.chart+xml";
export const CHART_URI = "http://schemas.openxmlformats.org/drawingml/2006/chart";

/**
 * 去掉 XML 1.0 不允许的字符（控制字符、孤立代理项、U+FFFE/U+FFFF）。
 * 合法字符（含中文与常见补充平面字符）原样保留。
 */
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

/** 转义 XML 文本节点内容。 */
export function escText(value: string): string {
  return stripInvalidXmlChars(String(value))
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** 转义 XML 属性值（含引号、制表/换行）。 */
export function escAttr(value: string): string {
  return stripInvalidXmlChars(String(value))
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/\t/g, "&#9;")
    .replace(/\n/g, "&#10;")
    .replace(/\r/g, "&#13;");
}

/** 空 children 输出自闭合元素；属性值为 null/undefined 时省略。 */
export function el(
  name: string,
  attrs: Record<string, string | number | null | undefined> = {},
  children = "",
): string {
  let attrStr = "";
  for (const [key, raw] of Object.entries(attrs)) {
    if (raw == null) continue;
    attrStr += ` ${key}="${escAttr(String(raw))}"`;
  }
  if (children === "") return `<${name}${attrStr}/>`;
  return `<${name}${attrStr}>${children}</${name}>`;
}

export interface ParsedHexColor {
  /** 6 位大写 RGB（用于 OOXML a:srgbClr/@val）。 */
  rgb: string;
  /** #RRGGBBAA 的 alpha（0..1），6 位色为 undefined。 */
  alpha?: number;
}

/** 解析主题解析层产出的 #rrggbb / #rrggbbaa；非法颜色直接抛清晰错误。 */
export function parseHexColor(color: string): ParsedHexColor {
  const match = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(String(color));
  if (!match) throw new Error(`[charts] 非法 sRGB 颜色值：${String(color)}`);
  const rgb = match[1]!.toUpperCase();
  if (match[2] === undefined) return { rgb };
  return { rgb, alpha: Number.parseInt(match[2], 16) / 255 };
}

/** a:srgbClr；带 alpha 的 8 位色拆为 a:alpha 子元素。 */
export function srgbClrXml(color: string): string {
  const parsed = parseHexColor(color);
  if (parsed.alpha === undefined) return `<a:srgbClr val="${parsed.rgb}"/>`;
  const alphaVal = Math.round(parsed.alpha * 100000);
  return `<a:srgbClr val="${parsed.rgb}"><a:alpha val="${alphaVal}"/></a:srgbClr>`;
}

/** a:solidFill + a:srgbClr。 */
export function solidFillXml(color: string): string {
  return `<a:solidFill>${srgbClrXml(color)}</a:solidFill>`;
}

/** 0-based 列号 → Excel 列字母（A…Z, AA…）；也用于 chart 公式中的列引用。 */
export function colLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}
