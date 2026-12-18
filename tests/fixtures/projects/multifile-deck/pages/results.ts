import { cell, chart, container, paragraph, roundRect, Slide, span, table, text } from "@faslide/sdk";
import type { AuthorNode, BoxInput } from "@faslide/sdk";
import theme from "../theme";

type StatCardProps = { id: string; box: BoxInput; label: string; value: string };

function StatCard({ id, box, label, value }: StatCardProps): AuthorNode {
  return roundRect({
    id,
    box,
    style: theme.shapeStyles.card,
    textFrame: {
      text: [
        paragraph({ parts: [span(label, { color: theme.colors.muted })], style: { fontSize: 16, lineHeight: 1.45 } }),
        paragraph({ parts: [value], style: { fontSize: 34, lineHeight: 1.2 } }),
      ],
    },
  });
}

export default Slide({
  id: "results",
  children: [container({
    id: "results-layout",
    frame: [80, 40, 1120, 670],
    display: "flex",
    flexDirection: "column",
    gap: 24,
    children: [
      text({ id: "results-title", size: { width: 900, height: 90 }, text: "Results", style: theme.textStyles.cover }),
      container({
        frame: [0, 100, 1100, 160],
        display: "flex",
        flexDirection: "row",
        gap: theme.spacing.lg,
        children: [
          StatCard({ id: "margin", box: [0, 0, 320, 150], label: "Gross margin", value: "42.6%" }),
          StatCard({ id: "growth", box: [0, 0, 320, 150], label: "Growth", value: "+18%" }),
        ],
      }),
      container({
        frame: [0, 290, 1100, 220],
        display: "grid",
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gap: 24,
        children: [
          chart({
            id: "revenue-chart",
            size: { width: 560, height: 220 },
            type: "column",
            categories: ["Q1", "Q2", "Q3"],
            series: [{ name: "Revenue", values: [12, 18, 22] }],
            style: theme.chartStyles.editorial,
          }),
          table({
            id: "figures",
            size: { width: 480, height: 120 },
            columns: [240, 240],
            rows: [[cell({ text: "Metric" }), cell({ text: "Value" })], [cell({ text: "Revenue" }), cell({ text: "22" })]],
          }),
        ],
      }),
    ],
  })],
});
