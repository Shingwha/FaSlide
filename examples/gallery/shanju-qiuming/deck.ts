import { Presentation, Section } from "@faslide/sdk";
import { colophonSlide } from "./pages/colophon";
import { coverSlide } from "./pages/cover";
import { poemSlides } from "./pages/poems";
import theme from "./theme";

export function makeDeck() {
  return Presentation({
    title: "山居秋暝",
    author: "FaSlide",
    subject: "A ten-page vertical ink-wash poetry story for Wang Wei's Tang poem Shan Ju Qiu Ming, drawn with native PowerPoint shapes.",
    language: "zh-CN",
    theme,
    size: { width: 720, height: 1280 },
    fontEmbedding: "subset",
    sections: [Section({
      id: "shanju-qiuming",
      title: "山居秋暝",
      slides: [coverSlide(), ...poemSlides(), colophonSlide()],
    })],
  });
}

export default makeDeck();
