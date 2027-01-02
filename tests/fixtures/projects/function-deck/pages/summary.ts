import { cell, container, defineSlide, type Slide, table, text } from "@faslide/sdk";
import { sumValues, type ReportData } from "../lib/report";
import theme from "../theme";
import { KpiCard } from "../ui/KpiCard";

export function summarySlide(data: ReportData): Slide {
  return defineSlide({
    id: "summary",
    children: [
      text({ id: "summary-title", frame: [80, 60, 1000, 80], text: data.title, textStyle: theme.textStyles.title }),
      [
        text({ id: "summary-total", frame: [80, 150, 1000, 50], text: `Total: ${sumValues(data.rows)}`, textStyle: theme.textStyles.body }),
        null,
        false,
      ],
      container({
        id: "metrics",
        frame: [80, 240, 1120, 180],
        display: "flex",
        flexDirection: "row",
        gap: 24,
        children: data.metrics.map((metric) => KpiCard({
          id: `metric-${metric.id}`,
          size: { width: 320, height: 160 },
          label: metric.label,
          value: metric.value,
        })),
      }),
      table({
        id: "rows",
        frame: [80, 460, 1120, 200],
        columns: [560, 560],
        style: theme.tableStyles.report,
        rows: [
          [cell({ text: "Period" }), cell({ text: "Value" })],
          ...data.rows.map((row) => [cell({ text: row.name }), cell({ text: String(row.value) })]),
        ],
      }),
    ],
  });
}
