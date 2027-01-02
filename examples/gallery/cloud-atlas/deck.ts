import { definePresentation, defineSection } from "@faslide/sdk";
import { genera } from "./data/genera";
import { colophonSlide } from "./pages/colophon";
import { coverSlide } from "./pages/cover";
import { genusSlide } from "./pages/genera";
import { overviewSlide } from "./pages/overview";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "CLOUD ATLAS",
    author: "FaSlide",
    subject: "A pocket field guide to the ten WMO cloud genera, illustrated with stylized native PowerPoint shapes.",
    language: "zh-CN",
    theme,
    size: { width: 900, height: 1200 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "cloud-atlas",
      title: "CLOUD ATLAS",
      slides: [
        coverSlide(),
        overviewSlide(),
        ...genera.map((genus, index) => genusSlide(genus, index + 3)),
        colophonSlide(),
      ],
    })],
  });
}

export default makeDeck();
