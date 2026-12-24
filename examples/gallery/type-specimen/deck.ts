import { Presentation, Section } from "@faslide/sdk";
import { posterSlide } from "./pages/poster";
import theme from "./theme";

export function makeDeck() {
  return Presentation({
    title: "TYPE",
    author: "FaSlide",
    subject: "A portrait type-specimen poster built entirely from native editable text and shapes.",
    language: "zh-CN",
    theme,
    size: { width: 1080, height: 1620 },
    fontEmbedding: "subset",
    sections: [Section({
      id: "type-specimen",
      title: "TYPE",
      slides: [posterSlide()],
    })],
  });
}

export default makeDeck();
