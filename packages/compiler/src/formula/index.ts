import katex from "./vendor/katex.mjs";
import { measureMathml } from "./measure";

export { measureMathml, type FormulaExtents } from "./measure";

/**
 * Convert a LaTeX formula to MathML with the vendored MIT KaTeX build.
 * The single-file build carries no CSS/font payload and adds no npm runtime dependency.
 */
export function latexToMathml(latex: string): string {
  if (!latex.trim()) throw new Error("公式内容为空");
  const html = katex.renderToString(latex, { output: "mathml", throwOnError: true, strict: "ignore" });
  const match = html.match(/<math[\s\S]*?<\/math>/);
  if (!match) throw new Error("KaTeX 未生成 MathML");
  return match[0];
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
 * 编译器布局与 PPTX OMML 共用同一份 MathML 与度量结果；不会接触 DOM 或系统字体。
 */
export function compileInlineFormula(latex: string, fontSize: number): InlineFormulaCompilation {
  const size = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 20;
  const mathml = latexToMathml(latex);
  const extents = measureMathml(mathml);
  const round = (value: number) => Math.round(value * 10000) / 10000;
  // 真实 PowerPoint（16.0，Cambria Math）渲染校准：OMML 行内公式的运算符间距、
  // 斜体变量与大型运算符比浏览器 MathML/结构估算更宽更高。用 24px 15 组公式截图实测，
  // 实际宽度/估算最高约 1.26、ascent 约 1.27、descent 约 1.42；这里取保守上界，
  // 为布局多留一点余量，避免导出的固定行被 PowerPoint 二次换行或裁切。
  const WIDTH_SAFETY = 1.28;
  const ASCENT_SAFETY = 1.3;
  const DESCENT_SAFETY = 1.4;
  const ascent = round(extents.ascent * size * ASCENT_SAFETY);
  const descent = round(extents.descent * size * DESCENT_SAFETY);
  // +0.06em 右侧呼吸空间。
  const width = round(extents.width * size * WIDTH_SAFETY + size * 0.06);
  return { mathml, width, ascent, descent, height: round(ascent + descent) };
}
