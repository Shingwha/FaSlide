import { Slide, text, rect, table, cell, paragraph, inlineMath } from "@faslide/sdk";
import theme, { palette } from "../theme";

export function tableSlides(): Slide[] {
  const slide7 = Slide({
    id: "tables-formulas",
    background: palette.background,
    children: [
      text({ id: "tb-title", frame: [60, 36, 1000, 64], text: "表格 · 边框 · 嵌入公式", style: theme.textStyles.title }),
      text({ id: "tb-sub", frame: [60, 104, 1160, 30], text: "边框居中绘制、合并单元格、垂直锚点、自定义单元格边框与渐变填充、单元格内嵌公式（OMML / MathML）", style: theme.textStyles.subtitle }),

      table({
        id: "tb-main",
        frame: [60, 140, 1160, 300],
        columns: [250, 330, 290, 290],
        rowHeights: [52, 62, 62, 62, 78],
        style: theme.tableStyles.demo,
        rows: [
          [
            cell({ text: "项目 Item" }),
            cell({ text: "表达式 Formula" }),
            cell({ text: "说明 Note" }),
            cell({ text: "数值 Value" }),
          ],
          [
            cell({ text: "增长率" }),
            cell({ text: [paragraph({ parts: ["增长 ", inlineMath("\\frac{a+b}{c}"), " = 18%"] })] }),
            cell({ text: "行内公式与文字混排" }),
            cell({ text: "18%", align: "end" }),
          ],
          [
            cell({ text: "质能方程" }),
            cell({ text: [paragraph({ parts: [inlineMath("E = mc^2")], align: "center" })] }),
            cell({ text: "独占一段的公式" }),
            cell({ text: "1.0", align: "end" }),
          ],
          [
            cell({
              colSpan: 2,
              text: [paragraph({ parts: ["跨两列：", inlineMath("\\sum_{i=1}^{n} x_i^2 = \\sqrt{y}")] })],
            }),
            cell({ text: "求和与根号" }),
            cell({ text: "42", align: "end" }),
          ],
          [
            cell({ text: "底部锚点 bottom", verticalAnchor: "bottom" }),
            cell({ text: "顶部锚点 top", verticalAnchor: "top" }),
            cell({
              text: "渐变单元格",
              fill: { kind: "linearGradient", angle: 45, stops: [{ position: 0, color: "#FFFFFF" }, { position: 1, color: "#E8B300" }] },
            }),
            cell({
              text: "自定义边框",
              align: "end",
              borders: {
                bottom: { color: palette.accent, width: 3 },
                left: { color: palette.primary, width: 2, dasharray: "6 4" },
              },
            }),
          ],
        ],
      }),

      // 第二张表：公式为主
      table({
        id: "tb-formulas",
        frame: [60, 486, 560, 180],
        columns: [260, 120, 180],
        rowHeights: [46, 56, 56],
        style: theme.tableStyles.demo,
        rows: [
          [cell({ text: "公式 Formula" }), cell({ text: "结果" }), cell({ text: "备注" })],
          [
            cell({ text: [paragraph({ parts: [inlineMath("a^2+b^2=c^2")], align: "center" })] }),
            cell({ text: "c", align: "center" }),
            cell({ text: "勾股定理" }),
          ],
          [
            cell({ text: [paragraph({ parts: [inlineMath("\\int_0^1 x^2\\,dx = \\frac{1}{3}")], align: "center" })] }),
            cell({ text: "1/3", align: "center" }),
            cell({ text: "定积分" }),
          ],
        ],
      }),

      // 表格外公式对照
      rect({ id: "tb-note-bg", frame: [660, 486, 560, 180], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({
        id: "tb-note",
        frame: [660, 486, 560, 180],
        style: theme.textStyles.body,
        padding: 18,
        text: [
          paragraph({ parts: ["表格外同款公式对照："] }),
          paragraph({ parts: ["增长 ", inlineMath("\\frac{a+b}{c}"), " = 18%，以及 ", inlineMath("E = mc^2")] }),
          paragraph({ parts: ["公式与正文共享同一基线（Cambria Math 栈，近似项）"], style: { fontSize: 14, lineHeight: 1.6, color: palette.muted } }),
        ],
      }),
    ],
  });

  return [slide7];
}
