import { Slide, text, chart, equation, paragraph, inlineMath } from "@faslide/sdk";
import theme, { palette } from "../theme";

export function chartSlides(): Slide[] {
  const slide8 = Slide({
    id: "charts-equations",
    background: palette.background,
    children: [
      text({ id: "c1-title", frame: [60, 36, 1000, 64], text: "图表与公式（近似项）", style: theme.textStyles.title }),
      text({ id: "c1-sub", frame: [60, 104, 1160, 30], text: "经典图表布局与公式排版按近似登记（render/导出提示 PREVIEW_APPROXIMATION）；公式字体统一 Cambria Math 栈", style: theme.textStyles.subtitle }),

      chart({
        id: "c1-column",
        frame: [60, 150, 520, 320],
        type: "column",
        title: "季度对比",
        categories: ["甲", "乙", "丙", "丁"],
        series: [
          { name: "系列一", values: [12, 19, 8, 15] },
          { name: "系列二", values: [9, 14, 17, 11] },
        ],
        style: theme.chartStyles.demo,
        showLegend: true,
        showDataLabels: true,
      }),
      chart({
        id: "c1-line",
        frame: [600, 150, 380, 320],
        type: "line",
        title: "趋势",
        categories: ["Q1", "Q2", "Q3", "Q4"],
        series: [{ name: "增长", values: [3, 7, 5, 9] }],
        style: theme.chartStyles.demo,
        showLegend: false,
        showDataLabels: true,
      }),
      chart({
        id: "c1-doughnut",
        frame: [1000, 150, 220, 320],
        type: "doughnut",
        title: "占比",
        categories: ["A", "B", "C"],
        series: [{ name: "份额", values: [45, 30, 25] }],
        style: theme.chartStyles.demo,
        showLegend: true,
        showDataLabels: true,
      }),

      // 块级公式
      text({ id: "c1-eq-label", frame: [60, 490, 400, 18], text: "equation 节点（居中 / 左对齐）", style: theme.textStyles.label }),
      equation({
        id: "c1-eq-display",
        frame: [60, 514, 440, 140],
        latex: "\\frac{a+b}{c} + \\sum_{i=1}^{n} x_i^2 = \\sqrt{y}",
        fontSize: 30,
      }),
      equation({
        id: "c1-eq-inline",
        frame: [520, 514, 340, 140],
        latex: "E = mc^2",
        fontSize: 34,
        textAlign: "start",
      }),

      // 行内公式与文字
      text({ id: "c1-inline-label", frame: [900, 490, 320, 18], text: "正文内联公式", style: theme.textStyles.label }),
      text({
        id: "c1-inline",
        frame: [900, 514, 320, 140],
        style: theme.textStyles.body,
        text: [paragraph({ parts: ["行内公式 ", inlineMath("\\frac{1}{2}"), " 与文字混排，基线共享。"] })],
      }),
    ],
  });

  return [slide8];
}
