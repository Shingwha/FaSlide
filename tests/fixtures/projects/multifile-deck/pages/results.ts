import { cell, chart, container, paragraph, roundRect, defineSlide, span, table, text } from "@faslide/sdk";
import type { AuthorNode, Size } from "@faslide/sdk";
import theme from "../theme";

type StatCardProps = { id: string; size: Size; label: string; value: string };

function StatCard({ id, size, label, value }: StatCardProps): AuthorNode {
  return roundRect({
    id,
    size,
    style: theme.shapeStyles.card,
    textFrame: {
      text: [
        paragraph({ parts: [span(label, { color: theme.colors.muted })], textStyle: { fontSize: 16, lineHeight: 1.45 } }),
        paragraph({ parts: [value], textStyle: { fontSize: 34, lineHeight: 1.2 } }),
      ],
    },
  });
}

export default defineSlide({
  id: "results",
  children: [container({
    id: "results-layout",
    frame: [80, 40, 1120, 670],
    display: "flex",
    flexDirection: "column",
    gap: 24,
    children: [
      text({ id: "results-title", size: { width: 900, height: 90 }, text: "Results", textStyle: theme.textStyles.cover }),
      container({
        size: { width: 1100, height: 160 },
        display: "flex",
        flexDirection: "row",
        gap: theme.spacing.lg,
        children: [
          StatCard({ id: "margin", size: { width: 320, height: 150 }, label: "Gross margin", value: "42.6%" }),
          StatCard({ id: "growth", size: { width: 320, height: 150 }, label: "Growth", value: "+18%" }),
        ],
      }),
      container({
        size: { width: 1100, height: 220 },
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
