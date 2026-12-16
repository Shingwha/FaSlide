import katex from "./vendor/katex.mjs";
import { mathmlToOmml as legacyMathmlToOmml } from "./mathml2omml.js";
import { measureMathml } from "./measure";

export { measureMathml, type FormulaExtents } from "./measure";

/**
 * Convert a LaTeX formula to MathML with the MIT KaTeX build vendored by open-pptd.
 * Kept local like the old project: no npm KaTeX dependency and no CSS/font payload.
 */
export function latexToMathml(latex: string): string {
  if (!latex.trim()) throw new Error("公式内容为空");
  const html = katex.renderToString(latex, { output: "mathml", throwOnError: true, strict: "ignore" });
  const match = html.match(/<math[\s\S]*?<\/math>/);
  if (!match) throw new Error("KaTeX 未生成 MathML");
  return match[0];
}

/**
 * Convert MathML (from latexToMathml) to OMML for native PPTX writing.
 * Uses FaSlide's own MIT implementation ported from the old open-pptd formula engine
 * (no LGPL runtime dependency; the parser accepts MathML or a KaTeX <span> wrapper).
 */
export function mathmlToOmml(mathml: string): string {
  const result = legacyMathmlToOmml(mathml);
  if (!result || !result.includes("<m:oMath")) throw new Error("MathML 无法转换为 OMML");
  return result;
}

export interface InlineFormulaCompilation {
  mathml: string;
  /** 行内占位宽度（px，含少量右侧呼吸空间）。 */
  width: number;
  /** 基线以上高度（px）。 */
  ascent: number;
  /** 基线以下深度（px）。 */
  descent: number;
  /** ascent + descent（px）。 */
  height: number;
}

/**
 * 编译一段行内 LaTeX 公式为 MathML 与确定性像素度量。
 * 预览与 PPTX 共用同一份结果；不会接触 DOM 或系统字体。
 */
export function compileInlineFormula(latex: string, fontSize: number): InlineFormulaCompilation {
  const size = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 20;
  const mathml = latexToMathml(latex);
  const extents = measureMathml(mathml);
  const round = (value: number) => Math.round(value * 10000) / 10000;
  // 真实 PowerPoint（16.0，Cambria Math）渲染校准：OMML 行内公式的运算符间距、
  // 斜体变量与大型运算符比浏览器 MathML/结构估算更宽更高。用 24px 15 组公式截图实测，
  // 实际宽度/估算最高约 1.26、ascent 约 1.27、descent 约 1.42；这里取保守上界，
  // 宁可预览/排版多留一点余量，也避免导出的固定行被 PowerPoint 二次换行或裁切。
  const WIDTH_SAFETY = 1.28;
  const ASCENT_SAFETY = 1.3;
  const DESCENT_SAFETY = 1.4;
  const ascent = round(extents.ascent * size * ASCENT_SAFETY);
  const descent = round(extents.descent * size * DESCENT_SAFETY);
  // +0.06em 右侧呼吸空间。
  const width = round(extents.width * size * WIDTH_SAFETY + size * 0.06);
  return { mathml, width, ascent, descent, height: round(ascent + descent) };
}
