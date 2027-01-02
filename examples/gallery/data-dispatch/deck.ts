import { definePresentation, defineSection } from "@faslide/sdk";
import { coverSlide } from "./pages/cover";
import { findingsSlide } from "./pages/findings";
import { formulaSlide } from "./pages/formula";
import { methodologySlide } from "./pages/methodology";
import { atlasSlide } from "./pages/atlas";
import { orbitSlide } from "./pages/orbit";
import { overviewSlide } from "./pages/overview";
import { rotationSlide } from "./pages/rotation";
import { scaleSlide } from "./pages/scale";
import { sourcesSlide } from "./pages/sources";
import { tableSlide } from "./pages/table";
import { temperatureSlide } from "./pages/temperature";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "SOLAR DISPATCH",
    author: "Data Desk",
    language: "zh-CN",
    theme,
    size: { width: 1280, height: 720 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "data-dispatch",
      title: "SOLAR DISPATCH",
      slides: [
        coverSlide(),
        overviewSlide(),
        rotationSlide(),
        orbitSlide(),
        temperatureSlide(),
        scaleSlide(),
        tableSlide(),
        formulaSlide(),
        findingsSlide(),
        methodologySlide(),
        atlasSlide(),
        sourcesSlide(),
      ],
    })],
  });
}

export default makeDeck();
