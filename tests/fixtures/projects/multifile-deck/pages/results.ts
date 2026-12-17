import { chart, slide, table, cell, text, row, stack } from "@faslide/sdk";
import { metricCard as themedCard } from "@faslide/components";
import theme from "../theme";

export default slide({
  id: "results",
  children: [stack({
    id: "results-layout",
    box: [80, 40, 1120, 670],
    gap: 24,
    children: [
      text({ id: "results-title", box: [0, 0, 900, 90], text: "Results", style: theme.textStyles.cover }),
      row({
        box: [0, 100, 1100, 160],
        gap: theme.spacing.lg,
        children: [
          themedCard({ id: "margin", box: [0, 0, 320, 150], label: "Gross margin", value: "42.6%", labelStyle: theme.textStyles.note }),
          themedCard({ id: "growth", box: [0, 0, 320, 150], label: "Growth", value: "+18%" }),
        ],
      }),
      chart({
        id: "revenue-chart",
        box: [0, 290, 560, 220],
        type: "column",
        categories: ["Q1", "Q2", "Q3"],
        series: [{ name: "Revenue", values: [12, 18, 22] }],
        style: theme.chartStyles.editorial,
      }),
      table({
        id: "figures",
        box: [620, 290, 480, 120],
        columns: [240, 240],
        rows: [[cell({ text: "Metric" }), cell({ text: "Value" })], [cell({ text: "Revenue" }), cell({ text: "22" })]],
      }),
    ],
  })],
});
