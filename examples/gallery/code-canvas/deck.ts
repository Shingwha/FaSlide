import { definePresentation, defineSection } from "@faslide/sdk";
import { config } from "./lib/config";
import { coverSlide } from "./pages/cover";
import { finaleSlide } from "./pages/finale";
import { patternSlides } from "./slides";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: config.title,
    author: "FaSlide",
    language: "en-US",
    theme,
    sections: [defineSection({
      id: "generative",
      title: "Generative Patterns",
      slides: [coverSlide(), ...patternSlides, finaleSlide()],
    })],
  });
}

export default makeDeck();
