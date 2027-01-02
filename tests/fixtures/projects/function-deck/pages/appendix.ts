import { defineSlide, type Slide, text } from "@faslide/sdk";
import type { ReportData } from "../lib/report";
import theme from "../theme";

export function appendixSlide(data: ReportData): Slide {
  return defineSlide({
    id: "appendix",
    notes: "Generated conditionally from report data.",
    children: [
      text({ id: "appendix-title", frame: [80, 80, 1000, 80], text: "Appendix", textStyle: theme.textStyles.title }),
      text({ id: "appendix-count", frame: [80, 180, 1000, 60], text: `${data.rows.length} periods`, textStyle: theme.textStyles.body }),
    ],
  });
}
