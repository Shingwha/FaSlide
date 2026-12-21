import { Presentation, Section } from "@faslide/sdk";
import { config } from "./lib/config";
import { coverSlide } from "./pages/cover";
import { finaleSlide } from "./pages/finale";
import { patternSlides } from "./slides";
import theme from "./theme";

export function makeDeck() {
  return Presentation({
    title: config.title,
    author: "FaSlide",
    language: "en-US",
    theme,
    sections: [Section({
      id: "generative",
      title: "Generative Patterns",
      slides: [coverSlide(), ...patternSlides, finaleSlide()],
    })],
  });
}

export default makeDeck();
