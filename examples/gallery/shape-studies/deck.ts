import { definePresentation, defineSection } from "@faslide/sdk";
import { config } from "./lib/config";
import { coverSlide } from "./pages/cover";
import { finaleSlide } from "./pages/finale";
import { indexSlide } from "./pages/index";
import { balanceSlide, bloomSlide, echoSlide, orbitSlide, rhythmSlide, sunSlide, tensionSlide, waveSlide, archSlide } from "./pages/studies";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: config.title,
    author: "FaSlide",
    language: "zh-CN",
    theme,
    size: { width: 1280, height: 720 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "shape",
      title: "SHAPE",
      slides: [
        coverSlide(),
        indexSlide(),
        orbitSlide(),
        balanceSlide(),
        waveSlide(),
        rhythmSlide(),
        tensionSlide(),
        echoSlide(),
        sunSlide(),
        archSlide(),
        bloomSlide(),
        finaleSlide(),
      ],
    })],
  });
}

export default makeDeck();
