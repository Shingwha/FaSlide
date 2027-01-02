import { definePresentation, defineSection } from "@faslide/sdk";
import { posterSlide } from "./pages/poster";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "TYPE",
    author: "FaSlide",
    subject: "A portrait type-specimen poster built entirely from native editable text and shapes.",
    language: "zh-CN",
    theme,
    size: { width: 1080, height: 1620 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "type-specimen",
      title: "TYPE",
      slides: [posterSlide()],
    })],
  });
}

export default makeDeck();
