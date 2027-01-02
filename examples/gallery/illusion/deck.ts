import { definePresentation, defineSection } from "@faslide/sdk";
import { coverSlide, indexSlide } from "./pages/cover";
import { finaleSlide } from "./pages/finale";
import { plateSlides } from "./pages/plates";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "ILLUSION",
    author: "FaSlide",
    subject: "A twelve-page interactive optical-illusion lab: nine classic illusions, each with a click-to-reveal explanation.",
    language: "zh-CN",
    theme,
    size: { width: 1200, height: 1200 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "illusion",
      title: "ILLUSION",
      slides: [coverSlide(), indexSlide(), ...plateSlides, finaleSlide()],
    })],
  });
}

export default makeDeck();
