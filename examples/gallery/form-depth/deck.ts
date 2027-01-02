import { definePresentation, defineSection } from "@faslide/sdk";
import { coverSlide, finaleSlide } from "./pages/cover";
import { surfaceSlide, viewpointSlide, volumeSlide } from "./pages/forms";
import { compositionSlide, lightSlide, materialSlide, motionSlide } from "./pages/light";
import { orbitSlide, structureSlide, terrainSlide } from "./pages/spatial";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "FORM DEPTH",
    author: "FaSlide",
    language: "en-US",
    theme,
    size: { width: 1280, height: 720 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "form-depth",
      title: "FORM DEPTH",
      slides: [
        coverSlide(),
        volumeSlide(),
        viewpointSlide(),
        surfaceSlide(),
        structureSlide(),
        terrainSlide(),
        orbitSlide(),
        lightSlide(),
        materialSlide(),
        motionSlide(),
        compositionSlide(),
        finaleSlide(),
      ],
    })],
  });
}

export default makeDeck();
