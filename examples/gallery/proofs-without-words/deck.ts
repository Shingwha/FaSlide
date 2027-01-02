import { definePresentation, defineSection } from "@faslide/sdk";
import { coverSlide } from "./pages/cover";
import { colophonSlide, notesSlide, summarySlide, worksheetSlide } from "./pages/extras";
import {
  arithmeticSeriesSlide,
  circleAreaSlide,
  differenceOfSquaresSlide,
  geometricSeriesSlide,
  oddNumbersSlide,
  pythagoreanSlide,
} from "./pages/proofs";
import { rulesSlide } from "./pages/rules";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "PROOFS WITHOUT WORDS",
    author: "FaSlide",
    subject: "Six classic visual proofs redrawn with native PowerPoint shapes and native OMML equations.",
    language: "zh-CN",
    theme,
    size: { width: 1200, height: 800 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "proofs-without-words",
      title: "PROOFS WITHOUT WORDS",
      slides: [
        coverSlide(),
        rulesSlide(),
        oddNumbersSlide(),
        arithmeticSeriesSlide(),
        geometricSeriesSlide(),
        differenceOfSquaresSlide(),
        pythagoreanSlide(),
        circleAreaSlide(),
        worksheetSlide(),
        summarySlide(),
        notesSlide(),
        colophonSlide(),
      ],
    })],
  });
}

export default makeDeck();
