import { Slide, text } from "@faslide/sdk";
import type { ReportData } from "../lib/report";
import theme from "../theme";

export function appendixSlide(data: ReportData): Slide {
  return Slide({
    id: "appendix",
    notes: "Generated conditionally from report data.",
    children: [
      text({ id: "appendix-title", frame: [80, 80, 1000, 80], text: "Appendix", style: theme.textStyles.title }),
      text({ id: "appendix-count", frame: [80, 180, 1000, 60], text: `${data.rows.length} periods`, style: theme.textStyles.body }),
    ],
  });
}
