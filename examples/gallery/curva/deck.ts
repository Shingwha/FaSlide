import { definePresentation, defineSection } from "@faslide/sdk";
import { contourSlide } from "./pages/contour";
import { coverSlide } from "./pages/cover";
import { epicyclesSlide } from "./pages/epicycles";
import { flowSlide } from "./pages/flow";
import { harmonographSlide } from "./pages/harmonograph";
import { indexSlide } from "./pages/index";
import { kochSlide } from "./pages/koch";
import { phyllotaxisSlide } from "./pages/phyllotaxis";
import { ribbonSlide } from "./pages/ribbon";
import { stringArtSlide } from "./pages/stringart";
import { superformulaSlide } from "./pages/superformula";
import { surfaceSlide } from "./pages/surface";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "CURVA",
    author: "FaSlide",
    subject: "A field atlas of ten curve systems drawn entirely with TypeScript-generated native PowerPoint shapes and paths.",
    language: "zh-CN",
    theme,
    size: { width: 1200, height: 800 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "curva",
      title: "CURVA",
      slides: [
        coverSlide(),
        flowSlide(),
        contourSlide(),
        harmonographSlide(),
        epicyclesSlide(),
        stringArtSlide(),
        kochSlide(),
        phyllotaxisSlide(),
        superformulaSlide(),
        ribbonSlide(),
        surfaceSlide(),
        indexSlide(),
      ],
    })],
  });
}

export default makeDeck();
