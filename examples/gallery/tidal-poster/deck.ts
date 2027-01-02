import { definePresentation, defineSection } from "@faslide/sdk";
import { posterSlide } from "./pages/poster";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "TIDAL",
    author: "FaSlide",
    subject: "Portrait coastal field-note poster with photography, native typography, and code-drawn tide geometry.",
    language: "en-US",
    theme,
    size: { width: 1080, height: 1440 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "tidal",
      title: "TIDAL",
      slides: [posterSlide()],
    })],
  });
}

export default makeDeck();
