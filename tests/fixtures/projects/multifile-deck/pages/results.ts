import { chart, slide, table, cell, text, row, stack, paragraph, roundRect, span } from "@faslide/sdk";
import type { AuthorNode, BoxInput } from "@faslide/sdk";
import theme from "../theme";

type StatCardProps = { id: string; box: BoxInput; label: string; value: string };

/** A project-local function component made only from ordinary SDK values. */
function StatCard({ id, box, label, value }: StatCardProps): AuthorNode {
  return roundRect({
    id,
    box,
    style: theme.surfaceStyles.card,
    text: [
      paragraph({ parts: [span(label, { color: theme.colors.muted })], size: 16, lineHeight: 1.45 }),
      paragraph({ parts: [value], size: 34, lineHeight: 1.2 }),
    ],
  });
}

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
          StatCard({ id: "margin", box: [0, 0, 320, 150], label: "Gross margin", value: "42.6%" }),
          StatCard({ id: "growth", box: [0, 0, 320, 150], label: "Growth", value: "+18%" }),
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
