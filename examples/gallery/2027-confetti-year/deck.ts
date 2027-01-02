import { definePresentation, defineSection } from "@faslide/sdk";
import { firstYearSlide } from "./pages/first";
import { secondYearSlide } from "./pages/second";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "2027 CONFETTI YEAR",
    author: "FaSlide",
    subject: "A two-card New Year diptych for 2027: 2026 is torn into confetti, and 2027 is assembled from the same confetti.",
    language: "zh-CN",
    theme,
    size: { width: 1200, height: 1500 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "confetti-year",
      title: "2027 CONFETTI YEAR",
      slides: [
        firstYearSlide(),
        secondYearSlide(),
      ],
    })],
  });
}

export default makeDeck();
