import { definePresentation, defineSection, type Slide as SlideType } from "@faslide/sdk";
import { report } from "./lib/report";
import { appendixSlide } from "./pages/appendix";
import { summarySlide } from "./pages/summary";
import theme from "./theme";

export function makeDeck() {
  const slides: Array<SlideType | null | false | undefined> = [
    summarySlide(report),
    report.showAppendix ? appendixSlide(report) : null,
    false,
    undefined,
  ];
  return definePresentation({
    title: report.title,
    theme,
    sections: [defineSection({
      id: "main",
      slides: slides.filter((slide): slide is SlideType => slide !== null && slide !== false && slide !== undefined),
    })],
  });
}

export default makeDeck();
