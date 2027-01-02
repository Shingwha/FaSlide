import { definePresentation, defineSection } from "@faslide/sdk";
import { theme } from "./theme";
import { coverSlide } from "./pages/cover";
import { openingSlide } from "./pages/opening";
import { journeySlide } from "./pages/journey";
import { terroirSlide } from "./pages/terroir";
import { historySlide } from "./pages/history";
import { craftSlide } from "./pages/craft";
import { sixTeasSlide } from "./pages/six-teas";
import { etiquetteSlide } from "./pages/etiquette";
import { teaWareSlide } from "./pages/tea-ware";
import { brewingSlide } from "./pages/brewing";
import { tastingSlide } from "./pages/tasting";
import { closingSlide } from "./pages/closing";

export default definePresentation({
  title: "中国茶",
  subject: "中国茶文化小览：山场、饮法、制茶、六大茶类、茶礼、茶器、冲泡与品鉴",
  language: "zh-CN",
  theme,
  fontEmbedding: "subset",
  sections: [
    defineSection({
      id: "main",
      title: "中国茶",
      slides: [
        coverSlide(),
        openingSlide(),
        journeySlide(),
        terroirSlide(),
        historySlide(),
        craftSlide(),
        sixTeasSlide(),
        etiquetteSlide(),
        teaWareSlide(),
        brewingSlide(),
        tastingSlide(),
        closingSlide(),
      ],
    }),
  ],
});
