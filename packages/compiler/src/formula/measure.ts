import { parseXml, type MathmlXmlNode } from "./xml-parser.js";

/**
 * 行内公式的确定性度量（单位：em，相对公式自身字号）。
 *
 * 设计取舍：
 * - 纯函数、零 DOM、零字体依赖：浏览器预览（scene-web）与 PPTX 导出读到同一份 ResolvedInlineFormula，
 *   因此不会出现前后端测量不一致。
 * - 使用 Presentation MathML（KaTeX 产出）的结构化度量：分式、根号、上下标、大型运算符与矩阵
 *   按结构累加宽高；普通符号用 Cambria Math 风格的近似字宽表。
 * - 这是"排版用"的估算，不冒充 PowerPoint 的精确字形度量；真正渲染由浏览器 MathML 与
 *   PowerPoint 原生 OMML 完成。行盒只借助它保证换行与高度余量。
 */
export interface FormulaExtents {
  /** 公式宽度（em）。 */
  width: number;
  /** 基线以上高度（em）。 */
  ascent: number;
  /** 基线以下深度（em）。 */
  descent: number;
  /** ascent + descent（em）。 */
  height: number;
}

const SCRIPT_SCALE = 0.72;
const FRAC_SCALE = 0.82;

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function zero(): FormulaExtents {
  return { width: 0, ascent: 0, descent: 0, height: 0 };
}

/** 解析 MathML 长度属性为 em（支持 em/ex/mu/pt/px，无单位按 em）。 */
export function parseMathLength(value: string | undefined, fallback = 0): number {
  if (!value) return fallback;
  const match = /^\s*(-?(?:\d+\.?\d*|\.\d+))\s*([a-z%]*)\s*$/i.exec(value);
  if (!match) return fallback;
  const n = Number(match[1]);
  if (!Number.isFinite(n)) return fallback;
  switch (match[2]!.toLowerCase()) {
    case "ex":
      return n * 0.45;
    case "mu":
      return n / 18;
    case "pt":
      return n / 12;
    case "px":
      return n / 16;
    default:
      return n;
  }
}

function isWide(code: number): boolean {
  return code >= 0x2e80;
}

function letterEm(ch: string): number {
  const code = ch.codePointAt(0)!;
  if (ch === " " || ch === "\u00a0") return 0.26;
  if (ch === "\u2009" || ch === "\u200a" || ch === "\u200b") return 0.16;
  if (ch === "\u2003") return 0.6;
  if (isWide(code)) return 1;
  // 小写/大写拉丁字母的近似字宽（Cambria Math / Latin Modern 折中）。
  switch (ch) {
    case "i":
    case "l":
    case "j":
      return 0.29;
    case "t":
      return 0.36;
    case "f":
      return 0.37;
    case "r":
      return 0.43;
    case "m":
      return 0.82;
    case "w":
      return 0.74;
    case "I":
      return 0.36;
    case "M":
      return 0.89;
    case "W":
      return 0.96;
    default:
      break;
  }
  if (/[a-z]/.test(ch)) return 0.53;
  if (/[A-Z]/.test(ch)) return 0.67;
  if (/[0-9]/.test(ch)) return 0.5;
  return 0.55;
}

function textWidthEm(text: string, variant = "italic"): number {
  let width = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    // 希腊字母与普通小写字母同宽。
    if ((code >= 0x0391 && code <= 0x03c9) || code === 0x221e || code === 0x2202) {
      width += code >= 0x0391 && code <= 0x03a9 ? 0.68 : 0.57;
      continue;
    }
    // 数学符号走运算符表；变体 normal 对字母宽度影响很小，忽略。
    if (code > 0x7f && !isWide(code)) {
      width += operatorEm(ch, {});
      continue;
    }
    width += letterEm(ch);
  }
  void variant;
  return width;
}

function operatorEm(text: string, attrs: Record<string, string>): number {
  switch (text) {
    case "+":
    case "−":
    case "-":
    case "±":
    case "∓":
    case "×":
    case "÷":
    case "∗":
    case "*":
    case "∪":
    case "∩":
    case "∧":
    case "∨":
    case "⊕":
    case "⊗":
      return 0.78;
    case "·":
    case "⋅":
      return 0.6;
    case "=":
    case "≠":
    case "≈":
    case "≡":
    case "∼":
    case "≃":
    case "≅":
    case "<":
    case ">":
    case "≤":
    case "≥":
    case "∈":
    case "∉":
    case "⊂":
    case "⊆":
    case "⊃":
    case "⊇":
    case "→":
    case "←":
    case "↔":
    case "⇒":
    case "⇐":
    case "⇔":
    case "⟶":
    case "⟹":
    case "≪":
    case "≫":
    case ":=":
    case "∝":
    case "∣":
      return 0.82;
    case ",":
    case ";":
      return 0.36;
    case ":":
      return 0.42;
    case "(":
    case ")":
    case "[":
    case "]":
      return attrs.fence === "true" ? 0.48 : 0.4;
    case "{":
    case "}":
      return 0.46;
    case "|":
    case "‖":
    case "/":
    case "\\":
      return 0.38;
    case "∑":
    case "∏":
    case "∐":
    case "⋃":
    case "⋂":
      return 0.95;
    case "∫":
    case "∬":
    case "∭":
    case "∮":
      return 0.72;
    case "√":
      return 0.7;
    case "∞":
      return 0.72;
    case "∂":
    case "∇":
      return 0.6;
    case "%":
      return 0.78;
    case "…":
    case "⋯":
      return 0.9;
    case "⋮":
    case "⋱":
    case "⋰":
      return 0.6;
    case "!":
      return 0.28;
    case " ":
      return 0.25;
    default:
      break;
  }
  if (text.length > 1) return textWidthEm(text);
  return 0.6;
}

function tokenExtents(node: MathmlXmlNode, value: string, scale: number): FormulaExtents {
  const text = value;
  if (!text) return zero();
  const isOperator = node.name === "mo";
  const width = isOperator ? operatorEm(text, node.attrs) : textWidthEm(text, node.attrs.mathvariant);
  let ascent = 0.73;
  let descent = 0.03;
  if (node.name === "mtext") {
    const cjk = Array.from(text).some((ch) => isWide(ch.codePointAt(0)!));
    ascent = cjk ? 0.88 : 0.74;
    descent = cjk ? 0.14 : 0.22;
  } else if (isOperator) {
    if (["(", ")", "[", "]", "{", "}", "|", "‖"].includes(text)) {
      ascent = 0.78;
      descent = 0.26;
    } else if (["∑", "∏", "∐", "∫", "∬", "∭", "∮", "⋃", "⋂"].includes(text)) {
      ascent = 0.92;
      descent = 0.32;
    } else if ([",", ";", ":"].includes(text)) {
      ascent = 0.36;
      descent = 0.2;
    } else if (["…", "⋯"].includes(text)) {
      ascent = 0.32;
      descent = 0.06;
    } else {
      ascent = 0.59;
      descent = 0.08;
    }
  } else if (node.name === "mn" || node.name === "ms") {
    ascent = 0.72;
    descent = 0.03;
  } else {
    // mi：带下伸部的字母 j/g/p/q/y 需要额外深度。
    if (/[gjpqy]/.test(text) && !/[A-Z]/.test(text)) descent = 0.22;
    if (/[\u2e80-\uffef]/.test(text)) {
      ascent = 0.88;
      descent = 0.14;
    }
  }
  return { width: width * scale, ascent: ascent * scale, descent: descent * scale, height: (ascent + descent) * scale };
}

function layoutToken(node: MathmlXmlNode, scale: number): FormulaExtents {
  const value = (node.children.length ? node.children.map((c) => c.text).join("") : node.text) ?? "";
  return tokenExtents(node, value, scale);
}

function layoutRow(children: MathmlXmlNode[], scale: number): FormulaExtents {
  let width = 0;
  let ascent = 0;
  let descent = 0;
  for (const child of children) {
    if (child.name === "annotation" || child.name === "annotation-xml") continue;
    const m = layoutNode(child, scale);
    width += m.width;
    ascent = Math.max(ascent, m.ascent);
    descent = Math.max(descent, m.descent);
  }
  return { width: Math.max(0, width), ascent, descent, height: ascent + descent };
}

function meaningfulChildren(node: MathmlXmlNode): MathmlXmlNode[] {
  return node.children.filter((child) => child.name !== "annotation" && child.name !== "annotation-xml");
}

function layoutScripts(node: MathmlXmlNode, scale: number): FormulaExtents {
  const kids = meaningfulChildren(node);
  const baseNode = kids[0];
  if (!baseNode) return zero();
  const base = layoutNode(baseNode, scale);
  const name = node.name;
  let width = base.width;
  let ascent = base.ascent;
  let descent = base.descent;
  const subNode = name === "msup" || name === "mover" ? undefined : kids[1];
  const supNode = name === "msub" || name === "munder" ? undefined : name === "msubsup" || name === "munderover" ? kids[2] : kids[1];
  let maxScriptWidth = 0;
  if (subNode) {
    const sub = layoutNode(subNode, scale * SCRIPT_SCALE);
    maxScriptWidth = Math.max(maxScriptWidth, sub.width);
    descent = Math.max(descent, 0.18 * scale + sub.descent * 0.82);
    ascent = Math.max(ascent, sub.ascent * 0.78);
  }
  if (supNode) {
    const sup = layoutNode(supNode, scale * SCRIPT_SCALE);
    maxScriptWidth = Math.max(maxScriptWidth, sup.width);
    ascent = Math.max(ascent, 0.38 * scale + sup.ascent);
    descent = Math.max(descent, sup.descent * 0.7);
  }
  width += maxScriptWidth + (maxScriptWidth > 0 ? 0.04 * scale : 0);
  return { width, ascent, descent, height: ascent + descent };
}

function layoutFraction(node: MathmlXmlNode, scale: number): FormulaExtents {
  const kids = meaningfulChildren(node);
  if (kids.length < 2) return layoutRow(kids, scale);
  const numerator = layoutNode(kids[0]!, scale * FRAC_SCALE);
  const denominator = layoutNode(kids[1]!, scale * FRAC_SCALE);
  const axis = 0.28 * scale;
  const gap = 0.1 * scale;
  const numHeight = numerator.ascent + numerator.descent;
  const denHeight = denominator.ascent + denominator.descent;
  const ascent = axis + gap + numHeight;
  const descent = Math.max(0.05 * scale, denHeight + gap - axis);
  const width = Math.max(numerator.width, denominator.width) + 0.16 * scale;
  return { width, ascent, descent, height: ascent + descent };
}

function layoutSqrt(node: MathmlXmlNode, scale: number): FormulaExtents {
  const kids = meaningfulChildren(node);
  if (!kids.length) return { width: 0.72 * scale, ascent: 0.9 * scale, descent: 0.08 * scale, height: 0.98 * scale };
  const body = layoutRow(kids, scale);
  return { width: body.width + 0.72 * scale, ascent: body.ascent + 0.16 * scale, descent: Math.max(body.descent, 0.06 * scale), height: Math.max(body.descent, 0.06 * scale) + body.ascent + 0.16 * scale };
}

function layoutRoot(node: MathmlXmlNode, scale: number): FormulaExtents {
  const kids = meaningfulChildren(node);
  if (kids.length < 2) return layoutSqrt(node, scale);
  const body = layoutNode(kids[0]!, scale);
  const index = layoutNode(kids[1]!, scale * 0.6);
  const ascent = body.ascent + 0.22 * scale;
  const descent = Math.max(body.descent, 0.08 * scale);
  return { width: body.width + index.width + 0.7 * scale + 0.04 * scale, ascent, descent, height: ascent + descent };
}

function layoutStack(node: MathmlXmlNode, scale: number): FormulaExtents {
  const kids = meaningfulChildren(node);
  if (!kids.length) return zero();
  const base = layoutNode(kids[0]!, scale);
  const name = node.name;
  const accent = node.attrs.accent === "true";
  if (name === "mover" && accent && kids[1]) {
    const accentNode = layoutNode(kids[1]!, scale * 0.8);
    const ascent = base.ascent + Math.max(0.18 * scale, accentNode.height * 0.8);
    return { width: Math.max(base.width, accentNode.width), ascent, descent: base.descent, height: ascent + base.descent };
  }
  const scriptScale = 0.72 * scale;
  const overNode = name === "munder" ? undefined : kids[1];
  const underNode = name === "mover" ? undefined : name === "munderover" ? kids[1] : kids[1];
  const over = overNode && name === "munderover" ? layoutNode(kids[2]!, scriptScale) : overNode ? layoutNode(overNode, scriptScale) : zero();
  const under = underNode ? layoutNode(underNode, scriptScale) : zero();
  const width = Math.max(base.width, over.width, under.width);
  let ascent = base.ascent;
  let descent = base.descent;
  if (name === "mover") {
    ascent = base.ascent + over.height + 0.06 * scale;
  } else if (name === "munder") {
    ascent = base.ascent + under.height + 0.06 * scale;
    descent = Math.max(base.descent, 0.05 * scale);
  } else {
    // munderover：上限与下限围绕底数堆叠，整体基线在底数基线附近。
    ascent = base.ascent + over.height + under.height + 0.12 * scale;
    descent = Math.max(base.descent, 0.05 * scale);
  }
  return { width, ascent, descent, height: ascent + descent };
}

function layoutTable(node: MathmlXmlNode, scale: number): FormulaExtents {
  const rows = node.children.filter((child) => child.name === "mtr" || child.name === "mlabeledtr");
  if (!rows.length) return zero();
  const colGap = parseMathLength((node.attrs.columnspacing ?? "1em").split(/\s+/)[0], 1) * scale;
  const rowGap = parseMathLength((node.attrs.rowspacing ?? "0.16em").split(/\s+/)[0], 0.16) * scale;
  const cells = rows.map((row) => row.children.filter((child) => child.name === "mtd" || (row.name === "mlabeledtr" && child.name !== "mtd")));
  const colCount = Math.max(1, ...cells.map((row) => row.length));
  const colWidths = new Array<number>(colCount).fill(0);
  const rowHeights = new Array<number>(rows.length).fill(0);
  for (let r = 0; r < cells.length; r++) {
    const row = cells[r]!;
    for (let c = 0; c < row.length; c++) {
      const cell = cells[r]![c]!;
      const measured = layoutRow(meaningfulChildren(cell), scale);
      colWidths[c] = Math.max(colWidths[c]!, measured.width);
      rowHeights[r] = Math.max(rowHeights[r]!, measured.height);
    }
  }
  const width = colWidths.reduce((sum, value) => sum + value, 0) + colGap * Math.max(0, colCount - 1);
  const totalHeight = rowHeights.reduce((sum, value) => sum + value, 0) + rowGap * Math.max(0, rows.length - 1);
  const ascent = totalHeight / 2 + 0.22 * scale;
  const descent = Math.max(0.05 * scale, totalHeight - ascent);
  return { width: Math.max(width, 0.4 * scale), ascent, descent, height: ascent + descent };
}

function layoutMultiscripts(node: MathmlXmlNode, scale: number): FormulaExtents {
  const kids = meaningfulChildren(node);
  if (!kids.length) return zero();
  const base = layoutNode(kids[0]!, scale);
  let width = base.width;
  let ascent = base.ascent;
  let descent = base.descent;
  for (let i = 1; i < kids.length; i++) {
    const kid = kids[i]!;
    if (kid.name === "none") continue;
    const m = layoutNode(kid, scale * SCRIPT_SCALE);
    width += m.width + 0.03 * scale;
    ascent = Math.max(ascent, 0.32 * scale + m.ascent);
    descent = Math.max(descent, 0.18 * scale + m.descent);
  }
  return { width, ascent, descent, height: ascent + descent };
}

function layoutNode(node: MathmlXmlNode, scale: number): FormulaExtents {
  switch (node.name) {
    case "math":
    case "mrow":
    case "mstyle":
    case "merror":
    case "maction":
    case "mpadded": {
      const kids = meaningfulChildren(node);
      if (node.name === "maction" && kids.length) return layoutNode(kids[0]!, scale);
      if (node.name === "mpadded") {
        const first = kids[0];
        if (!first) return zero();
        const child = layoutNode(first, scale);
        const widthAttr = node.attrs.width;
        return {
          width: widthAttr ? parseMathLength(widthAttr, child.width / Math.max(scale, 1e-6)) * scale : child.width,
          ascent: child.ascent,
          descent: child.descent,
          height: child.height,
        };
      }
      return layoutRow(kids, scale);
    }
    case "semantics": {
      const first = meaningfulChildren(node)[0];
      return first ? layoutNode(first, scale) : zero();
    }
    case "mi":
    case "mn":
    case "mo":
    case "ms":
    case "mtext":
      return layoutToken(node, scale);
    case "msup":
    case "msub":
    case "msubsup":
      return layoutScripts(node, scale);
    case "mover":
    case "munder":
    case "munderover":
      return layoutStack(node, scale);
    case "mfrac":
      return layoutFraction(node, scale);
    case "msqrt":
      return layoutSqrt(node, scale);
    case "mroot":
      return layoutRoot(node, scale);
    case "mtable":
      return layoutTable(node, scale);
    case "mphantom": {
      const kids = meaningfulChildren(node);
      return kids.length ? layoutRow(kids, scale) : zero();
    }
    case "menclose": {
      const kids = meaningfulChildren(node);
      const inner = layoutRow(kids, scale);
      return { width: inner.width + 0.2 * scale, ascent: inner.ascent + 0.1 * scale, descent: inner.descent + 0.1 * scale, height: inner.height + 0.2 * scale };
    }
    case "mspace": {
      const width = parseMathLength(node.attrs.width, 0) * scale;
      return { width, ascent: 0, descent: 0, height: 0 };
    }
    case "mmultiscripts":
      return layoutMultiscripts(node, scale);
    case "none":
    case "annotation":
    case "annotation-xml":
      return zero();
    case "mglyph":
      return { width: 0.6 * scale, ascent: 0.73 * scale, descent: 0.03 * scale, height: 0.76 * scale };
    default: {
      if (node.children.length) return layoutRow(meaningfulChildren(node), scale);
      if (node.text) return tokenExtents(node, node.text, scale);
      return zero();
    }
  }
}

/**
 * 估算 MathML 的排版尺寸（em）。输入应是 KaTeX 生成的 Presentation MathML。
 * 返回值四舍五入到 4 位小数，保证 Scene 哈希稳定。
 */
export function measureMathml(mathml: string): FormulaExtents {
  let root: MathmlXmlNode;
  try {
    root = parseXml(mathml);
  } catch {
    return { width: 1, ascent: 0.8, descent: 0.3, height: 1.1 };
  }
  const top = root.children.find((child) => child.name === "math") ?? root.children[0];
  if (!top) return { width: 1, ascent: 0.8, descent: 0.3, height: 1.1 };
  const extents = layoutNode(top, 1);
  const width = round4(Math.max(extents.width, 0.2));
  const ascent = round4(Math.max(extents.ascent, 0.2));
  const descent = round4(Math.max(extents.descent, 0));
  return { width, ascent, descent, height: round4(ascent + descent) };
}
