import { definePresentation, defineSection } from "@faslide/sdk";
import { componentsSlide } from "./pages/components";
import { constructionSlide } from "./pages/construction";
import { coverSlide } from "./pages/cover";
import { finaleSlide } from "./pages/finale";
import { financeSlide } from "./pages/finance";
import { iconGridSlide } from "./pages/icons";
import { marksSlide } from "./pages/marks";
import { musicSlide } from "./pages/music";
import { nightSlide } from "./pages/night";
import { primitivesSlide } from "./pages/primitives";
import { weatherSlide } from "./pages/weather";
import { workspaceSlide } from "./pages/workspace";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "SHAPE SYSTEM",
    author: "FaSlide",
    subject: "Twelve modern design shots built entirely from native PowerPoint shapes: icons, illustrations, app UI, components and logo marks.",
    language: "zh-CN",
    theme,
    size: { width: 1080, height: 1080 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "shape-system",
      title: "SHAPE SYSTEM",
      slides: [
        coverSlide(),
        iconGridSlide(),
        constructionSlide(),
        primitivesSlide(),
        workspaceSlide(),
        musicSlide(),
        weatherSlide(),
        financeSlide(),
        componentsSlide(),
        marksSlide(),
        nightSlide(),
        finaleSlide(),
      ],
    })],
  });
}

export default makeDeck();
