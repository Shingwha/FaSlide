
import {
  defineTheme, cell, defineDeck, defineSlide, formula, formulaRun, p, roundRect, section, stroke, table, text, textBody } from "@faslide/sdk";

/**
 * 公式能力示例：块级原生公式、正文/卡片内混排行内公式、表格单元格公式。
 * 构建：faslide build tests/fixtures/projects/formula/deck.ts -o tmp/formula.pptx 
 */
const theme = defineTheme({
  name: "Warm test deck",
  colors: {
    background: "#F7F2E8",
    surface: "#FFFDF8",
    text: "#1B2726",
    muted: "#5C6A65",
    primary: "#AE4229",
    onPrimary: "#FFF9F0",
    border: "#DDD2BF",
    positive: "#176149",
    warning: "#6E4A00",
    danger: "#97291F",
    info: "#1D587A",
    chart: ["#2B6B78", "#B56A28", "#6A5B8E", "#6B8738", "#B2475A", "#3F718F"],
  },
});

export default defineDeck(
  {
    title: "FaSlide · 公式能力示例",
    author: "FaSlide",
    subject: "块级 LaTeX 公式、行内混排公式与表格单元格公式",
    language: "zh-CN",
    theme,
  },
  [
    section("formulas", { title: "公式", }, [
      defineSlide({ id: "inline-formulas", name: "行内公式与正文混排" }, [
        text("FORMULA / INLINE MATH", { id: "eyebrow", box: [72, 60, 600, 28], role: "eyebrow" }),
        text("让公式走进正文。", { id: "title", box: [72, 96, 900, 72], role: "h1" }),
        roundRect({
          id: "inline-card",
          box: [72, 196, 1136, 250],
          radius: 24,
          fill: "surface",
          stroke: stroke("border", 1),
          shadow: "soft",
          text: textBody(
            [
              p(
                "质能方程 ",
                formulaRun("E = mc^2"),
                " 与欧拉恒等式 ",
                formulaRun("e^{i\\pi} + 1 = 0"),
                " 可以在同一段正文中自然混排，文字与公式共享颜色、字号与基线。",
                { role: "lead" },
              ),
              p(
                "求根公式 ",
                formulaRun("x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}"),
                " 的分子、分母与根号比正文更高，行盒会自动撑开，避免压住下一行。",
                { role: "body", spaceBefore: 10 },
              ),
              p(
                "旧版富文本写法同样有效：圆的面积 \\(S = \\pi r^2\\)，球的体积 \\(V = \\frac{4}{3}\\pi r^3\\)，强调色公式 ",
                formulaRun("\\lim_{n\\to\\infty}\\left(1+\\frac{1}{n}\\right)^n = e", ["accent"]),
                "。",
                { role: "body", spaceBefore: 8 },
              ),
            ],
            {
              inset: { top: 28, right: 32, bottom: 26, left: 32 },
              verticalAlign: "middle",
              fit: "growShape",
            },
          ),
        }),
        formula("\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}", {
          id: "block-gaussian",
          box: [72, 500, 620, 130],
          fontSize: 36,
          color: "primary",
          align: "center",
        }),
        text(
          [
            p("块级公式保持原生可编辑：", { role: "h3" }),
            p("在 PowerPoint 中双击即可进入公式编辑；行内公式写在同一段文字里，而不是叠放的文本框。", {
              role: "body",
              spaceBefore: 8,
            }),
          ],
          { id: "block-caption", box: [728, 506, 480, 132], fit: "growShape" },
        ),
        text("提示：正文可用「反斜杠 + 圆括号」定界符书写行内公式，也可用 formulaRun(latex) 显式构造行内公式 run。", {
          id: "inline-hint",
          box: [72, 652, 1136, 30],
          role: "caption",
        }),
      ]),
      defineSlide({ id: "formula-gallery", name: "块级公式集合" }, [
        text("FORMULA / GALLERY", { id: "gallery-eyebrow", box: [72, 60, 600, 28], role: "eyebrow" }),
        text("常用公式，一类不少。", { id: "gallery-title", box: [72, 96, 900, 72], role: "h1" }),
        formula("\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", { id: "f-fraction", box: [72, 188, 560, 104], fontSize: 32, color: "text", align: "center" }),
        formula("\\sqrt[n]{x^2 + y^2} = \\left(\\sum_{i=1}^{n} a_i^2\\right)^{1/2}", { id: "f-root", box: [648, 188, 560, 104], fontSize: 30, color: "text", align: "center" }),
        formula("\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}", { id: "f-sum", box: [72, 336, 560, 104], fontSize: 32, color: "text", align: "center" }),
        formula("\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}", { id: "f-integral", box: [648, 336, 560, 104], fontSize: 32, color: "text", align: "center" }),
        formula("\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} \\begin{pmatrix} x \\\\ y \\end{pmatrix} = \\begin{pmatrix} ax + by \\\\ cx + dy \\end{pmatrix}", {
          id: "f-matrix",
          box: [72, 476, 560, 124],
          fontSize: 24,
          color: "text",
          align: "center",
        }),
        formula("\\alpha + \\beta = \\gamma, \\quad \\Delta = \\sum_{k=1}^{n} \\theta_k", { id: "f-greek", box: [648, 476, 560, 124], fontSize: 30, color: "primary", align: "center" }),
        text("分式 · 根号 · 上下标 · 求和与积分 · 矩阵 · 希腊字母 —— 全部由同一套 LaTeX → MathML/OMML 内核生成。", {
          id: "gallery-caption",
          box: [72, 638, 1136, 32],
          role: "caption",
          align: "center",
        }),
      ]),
      defineSlide({ id: "table-formulas", name: "表格单元格中的公式" }, [
        text("FORMULA / TABLE CELLS", { id: "table-eyebrow", box: [84, 60, 600, 28], role: "eyebrow" }),
        text("公式也能住进表格。", { id: "table-title", box: [84, 96, 900, 72], role: "h1" }),
        table(
          [208, 424, 480],
          [
            [cell("主题"), cell("公式"), cell("说明")],
            [cell("欧拉恒等式"), cell([p(formulaRun("e^{i\\pi} + 1 = 0"))]), cell("复分析与三角函数的桥梁，纯公式段落独占一行。")],
            [
              cell("几何级数"),
              cell([p(formulaRun("\\sum_{k=0}^{\\infty} r^k = \\frac{1}{1-r}"), "，其中 ", formulaRun("|r| < 1"))]),
              cell("单元格内出现分式时行高自动增高，同一行文字与公式混排。"),
            ],
            [
              cell("二次方程"),
              cell([p("判别式 ", formulaRun("\\Delta = b^2 - 4ac"), " 决定实根个数。")]),
              cell("正文与行内公式共享字体颜色与对齐方式，可自然换行。"),
            ],
          ],
          { id: "formula-table", box: [84, 196, 1112, 280], headerRows: 1 },
        ),
        text("表格上下方仍可使用旧版定界符：\\(\\alpha^2 + \\beta^2 = \\gamma^2\\) 是勾股定理的三角形式。", {
          id: "table-note",
          box: [84, 590, 1112, 60],
          role: "body",
          fit: "growShape",
        }),
      ]),
    ]),
  ],
);
