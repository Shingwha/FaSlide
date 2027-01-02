import { definePresentation, defineSection } from "@faslide/sdk";
import { closingSlide } from "./pages/closing";
import { coverSlide } from "./pages/cover";
import { overviewSlide } from "./pages/overview";
import { colorSlides } from "./pages/swatch";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "传统色",
    author: "FaSlide",
    subject: "Fifteen pages of Chinese traditional colors: twelve swatches, each pairing a color with a classical verse that names it, plus values, notes and five-step tones in native editable PowerPoint shapes and text.",
    language: "zh-CN",
    theme,
    size: { width: 1080, height: 1350 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "traditional-colors",
      title: "传统色",
      slides: [coverSlide(), overviewSlide(), ...colorSlides(), closingSlide()],
    })],
  });
}

export default makeDeck();
