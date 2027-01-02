import { definePresentation, defineSection } from "@faslide/sdk";
import theme from "./theme";
import { coverSlide } from "./pages/01-cover";
import { circleSlide } from "./pages/02-circle";
import { squareSlide } from "./pages/03-square";
import { colorSlide } from "./pages/04-color";
import { morphSlide } from "./pages/05-morph";
import { wordsSlide } from "./pages/06-words";
import { hierarchySlide } from "./pages/07-hierarchy";
import { swapSlide } from "./pages/08-swap";
import { sentenceSlide } from "./pages/09-sentence";
import { focusSlide } from "./pages/10-focus";
import { gatherSlide } from "./pages/11-gather";
import { scatterSlide } from "./pages/12-scatter";
import { orderSlide } from "./pages/13-order";
import { nextSlide } from "./pages/14-next";
import { growSlide } from "./pages/15-grow";

export default definePresentation({
  title: "MORPH · 圆 方 色 字 · 词 句 · 聚散成页",
  subject: "Fifteen-frame Morph study in three acts of five",
  language: "zh-CN",
  theme,
  size: { width: 1280, height: 720 },
  sections: [
    defineSection({
      id: "morph-study",
      title: "MORPH / 平滑",
      slides: [
        coverSlide(),
        circleSlide(),
        squareSlide(),
        colorSlide(),
        morphSlide(),
        wordsSlide(),
        hierarchySlide(),
        swapSlide(),
        sentenceSlide(),
        focusSlide(),
        gatherSlide(),
        scatterSlide(),
        orderSlide(),
        nextSlide(),
        growSlide(),
      ],
    }),
  ],
});
