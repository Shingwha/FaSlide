import { centipointsFromPx, emuFromPx, type ResolvedLine, type ResolvedParagraph, type ResolvedTextBody, type ResolvedTextSpan } from "@faslide/core";
import { mathmlToOmml } from "@faslide/compiler";
import { esc } from "./xml";
import { solidFill } from "./xml";

const A14_NS = "http://schemas.microsoft.com/office/drawing/2010/main";
const M_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math";
// Math-region fonts: every m:r's a:rPr must declare Cambria Math explicitly — without it
// PowerPoint falls back to the paragraph/cell font (old open-pptd finding for table formulas).
const MATH_FONT = '<a:latin typeface="Cambria Math"/><a:ea typeface="Cambria Math"/>';

function alignValue(align: ResolvedParagraph["align"]): string {
  return align === "center" ? "ctr" : align === "end" ? "r" : "l";
}

function anchorValue(anchor: ResolvedTextBody["verticalAlign"]): string {
  return anchor === "middle" ? "ctr" : anchor === "bottom" ? "b" : "t";
}

export interface OmmlStyleOptions {
  /** 解析后的 #RRGGBB / #RRGGBBAA 颜色。 */
  color: string;
  fontSize: number;
  /** 所在 Shape 的整体透明度乘数（与普通文字 run 一致）。 */
  opacityMultiplier?: number;
}

/**
 * 给 MathML→OMML 转换结果注入 PowerPoint 原生公式 run/结构样式：
 * - 每个 m:r 的 a:rPr 声明字号、颜色与 Cambria Math 字体；纯字母变量补 i="1"、\text{} 补 i="0"。
 * - 结构元素（sSub/sSup/limLow/nary/delimiter…）补齐 m:*Pr/m:ctrlPr（PowerPoint 原生存储形态）。
 * - m:grow 的 1/0 规范为 on/off。
 * 块级公式与行内公式共用同一实现，保证 Scene 里同一份 MathML 得到同一种 OMML 样式。
 */
export function styleOmml(omml: string, options: OmmlStyleOptions): string {
  // fontSize 是 Scene 的逻辑像素；DrawingML 的 sz 以 1/100 磅存储，必须 px→磅换算（*75）。
  // 旧实现直接 *100 会把 24px 公式写成 24pt（32px），PowerPoint 中整体偏大 4/3。
  const size = centipointsFromPx(options.fontSize);
  const fillXml = solidFill(options.color, options.opacityMultiplier ?? 1);
  let styled = omml.replace(/<m:r>((?:<m:rPr>[\s\S]*?<\/m:rPr>)?)(?=<m:t(?:\s[^>]*)?>([^<]*)<\/m:t>)/g, (_match, rpr: string | undefined, text: string | undefined) => {
    const italic = !rpr ? (/^[A-Za-z]+$/.test(text ?? "") ? ' i="1"' : "") : rpr.includes("<m:nor/>") ? ' i="0"' : "";
    return `<m:r>${rpr ?? ""}<a:rPr sz="${size}"${italic}>${fillXml}${MATH_FONT}</a:rPr>`;
  });
  const ctrlPr = `<m:ctrlPr><a:rPr sz="${size}">${fillXml}${MATH_FONT}</a:rPr></m:ctrlPr>`;
  styled = styled.replace(/<m:ctrlPr\/>|<m:ctrlPr>[\s\S]*?<\/m:ctrlPr>/g, "");
  for (const [tag, prTag] of [
    ["m:sSub", "m:sSubPr"],
    ["m:sSup", "m:sSupPr"],
    ["m:sSubSup", "m:sSubSupPr"],
    ["m:limLow", "m:limLowPr"],
    ["m:limUpp", "m:limUppPr"],
    ["m:nary", "m:naryPr"],
    ["m:d", "m:dPr"],
    ["m:rad", "m:radPr"],
    ["m:bar", "m:barPr"],
    ["m:acc", "m:accPr"],
    ["m:groupChr", "m:groupChrPr"],
    ["m:borderBox", "m:borderBoxPr"],
    ["m:eqArr", "m:eqArrPr"],
    ["m:m", "m:mPr"],
  ] as const) {
    const prClose = `</${prTag}>`;
    if (styled.includes(prClose)) styled = styled.replaceAll(prClose, `${ctrlPr}${prClose}`);
    else styled = styled.replace(new RegExp(`<${tag}(\\s[^>]*)?>`, "g"), `<${tag}$1><${prTag}>${ctrlPr}</${prTag}>`);
  }
  styled = styled.replace(/<m:grow m:val="1"\/>/g, '<m:grow m:val="on"/>').replace(/<m:grow m:val="0"\/>/g, '<m:grow m:val="off"/>');
  return styled;
}

/** 文本体（Shape 或表格单元格）是否含有任意行内公式 span。 */
export function textHasFormula(body: ResolvedTextBody | undefined): boolean {
  if (!body) return false;
  for (const paragraph of body.paragraphs) {
    for (const line of paragraph.lines) {
      for (const span of line.spans) if (span.formula) return true;
    }
  }
  return false;
}

function runXml(span: ResolvedTextSpan, lang: string, opacityMultiplier: number): string {
  const attrs = [
    `lang="${esc(lang)}"`,
    `altLang="en-US"`,
    `sz="${centipointsFromPx(span.fontSize)}"`,
    span.fontWeight >= 600 ? 'b="1"' : 'b="0"',
    span.italic ? 'i="1"' : 'i="0"',
    `u="${span.underline ? "sng" : "none"}"`,
    'dirty="0"',
    span.tracking !== 0 ? `spc="${Math.round(span.tracking * 75)}"` : 'spc="0"',
  ].join(" ");
  const typeface = span.fontFamily;
  const rPr =
    `<a:rPr ${attrs}>` +
    solidFill(span.color, opacityMultiplier) +
    `<a:latin typeface="${esc(typeface)}"/><a:ea typeface="${esc(typeface)}"/><a:cs typeface="${esc(typeface)}"/>` +
    `</a:rPr>`;
  return `<a:r>${rPr}<a:t>${esc(span.text)}</a:t></a:r>`;
}

/** 兼容旧版 Office 的 Fallback 分支：公式降级为 LaTeX 源码普通文字 run（不破坏段落里的其他正文）。 */
function fallbackFormulaRunXml(span: ResolvedTextSpan, lang: string, opacityMultiplier: number): string {
  const latex = span.formula?.latex ?? "";
  return runXml({ ...span, text: latex, formula: undefined }, lang, opacityMultiplier);
}

/** 混排段落里的行内公式：a14:m > m:oMath（与相邻 a:r 同一 a:p）。 */
function inlineFormulaXml(span: ResolvedTextSpan, opacityMultiplier: number): string {
  const formula = span.formula!;
  let omml: string;
  try {
    omml = styleOmml(mathmlToOmml(formula.mathml), { color: span.color, fontSize: span.fontSize, opacityMultiplier });
  } catch (error) {
    throw new Error(`行内公式无法转换为 OMML（${formula.latex}）：${(error as Error).message}`);
  }
  return `<a14:m xmlns:a14="${A14_NS}" xmlns:m="${M_NS}">${omml}</a14:m>`;
}

/** 独占一行的单个公式：a14:m > m:oMathPara > m:oMath（PowerPoint 原生 display 公式存储）。 */
function displayFormulaXml(span: ResolvedTextSpan, paragraph: ResolvedParagraph, opacityMultiplier: number): string {
  const formula = span.formula!;
  const jc = paragraph.align === "center" ? "center" : paragraph.align === "end" ? "right" : "left";
  let omml: string;
  try {
    omml = styleOmml(mathmlToOmml(formula.mathml), { color: span.color, fontSize: span.fontSize, opacityMultiplier });
  } catch (error) {
    throw new Error(`行内公式无法转换为 OMML（${formula.latex}）：${(error as Error).message}`);
  }
  return (
    `<a14:m xmlns:a14="${A14_NS}"><m:oMathPara xmlns:m="${M_NS}">` +
    `<m:oMathParaPr><m:jc m:val="${jc}"/></m:oMathParaPr>${omml}</m:oMathPara></a14:m>`
  );
}

function lineParagraphXml(line: ResolvedLine, paragraph: ResolvedParagraph, lang: string, opacityMultiplier: number, formulaFallback: boolean): string {
  const pPr =
    `<a:pPr algn="${alignValue(paragraph.align)}" marL="0" indent="0">` +
    `<a:lnSpc><a:spcPts val="${Math.max(100, centipointsFromPx(line.height))}"/></a:lnSpc>` +
    `<a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft>` +
    `</a:pPr>`;
  // 一整行只有一个公式 run 时用原生 display 公式（m:oMathPara）；与文字混排时用行内 m:oMath。
  const formulaSpans = line.spans.filter((span) => !!span.formula);
  const onlyFormula = formulaSpans.length === 1 && line.spans.every((span) => !!span.formula || span.text.length === 0);
  let runs = "";
  for (const span of line.spans) {
    if (span.formula) {
      if (formulaFallback) runs += fallbackFormulaRunXml(span, lang, opacityMultiplier);
      else if (onlyFormula) runs += displayFormulaXml(span, paragraph, opacityMultiplier);
      else runs += inlineFormulaXml(span, opacityMultiplier);
      continue;
    }
    if (!span.text) continue;
    // Newlines inside a span would corrupt a single DrawingML run; resolved spans never contain them.
    if (span.text.includes("\n")) {
      const parts = span.text.split("\n");
      for (let i = 0; i < parts.length; i++) {
        if (parts[i]) runs += runXml({ ...span, text: parts[i]! }, lang, opacityMultiplier);
        if (i < parts.length - 1) runs += "<a:br/>";
      }
    } else {
      runs += runXml(span, lang, opacityMultiplier);
    }
  }
  const lastSpan = line.spans[line.spans.length - 1];
  const endSize = lastSpan ? centipointsFromPx(lastSpan.fontSize) : Math.max(100, Math.round(line.height * 75));
  const endContent = onlyFormula && !formulaFallback
    ? solidFill(formulaSpans[0]!.color, opacityMultiplier) + MATH_FONT
    : '<a:solidFill><a:schemeClr val="tx1"/></a:solidFill>';
  const end = `<a:endParaRPr lang="${esc(lang)}" altLang="en-US" sz="${endSize}" dirty="0">${endContent}</a:endParaRPr>`;
  return `<a:p>${pPr}${runs || '<a:r><a:rPr lang="zh-CN" sz="100"/><a:t></a:t></a:r>'}${end}</a:p>`;
}

export interface TextXmlOptions {
  lang?: string;
  opacityMultiplier?: number;
  /** 旧版 Office Fallback 分支：把行内公式降级为 LaTeX 文字（不用于 Choice 分支）。 */
  formulaFallback?: boolean;
}

/** Body paragraphs for a shape text box. Each visual line is an exactly-spaced native paragraph. */
export function paragraphsXml(body: ResolvedTextBody, options: TextXmlOptions = {}): string {
  const lang = options.lang || "zh-CN";
  const opacity = options.opacityMultiplier ?? 1;
  const formulaFallback = options.formulaFallback === true;
  let out = "";
  for (const paragraph of body.paragraphs) {
    for (const line of paragraph.lines) {
      out += lineParagraphXml(line, paragraph, lang, opacity, formulaFallback);
    }
  }
  if (!out) out = `<a:p><a:endParaRPr lang="${esc(lang)}" dirty="0"/></a:p>`;
  return out;
}

/** Native Shape text body (p:txBody): editable text living inside its Shape's p:sp. */
export function shapeTxBodyXml(body: ResolvedTextBody, options: TextXmlOptions = {}): string {
  const inset = body.inset;
  const bodyPr =
    `<a:bodyPr wrap="square" lIns="${emuFromPx(inset.left)}" tIns="${emuFromPx(inset.top)}" rIns="${emuFromPx(inset.right)}" bIns="${emuFromPx(inset.bottom)}" ` +
    `anchor="${anchorValue(body.verticalAlign)}" rtlCol="0"><a:noAutofit/></a:bodyPr>`;
  return `<p:txBody>${bodyPr}<a:lstStyle/>${paragraphsXml(body, options)}</p:txBody>`;
}

/** Table-cell text body: cell margins/anchor are written in a:tcPr by the table emitter. */
export function cellTxBodyXml(body: ResolvedTextBody, options: TextXmlOptions = {}): string {
  return `<a:txBody><a:bodyPr/><a:lstStyle/>${paragraphsXml(body, options)}</a:txBody>`;
}

export function cellAnchor(body: ResolvedTextBody): string {
  return anchorValue(body.verticalAlign);
}

export { anchorValue };
