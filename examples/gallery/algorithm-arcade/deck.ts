import { definePresentation, defineSection } from "@faslide/sdk";
import { config } from "./lib/config";
import { coverSlide } from "./pages/cover";
import { codeCabinetSlide, finaleSlide } from "./pages/finale";
import { introSlide } from "./pages/intro";
import { lifeSlide } from "./pages/life";
import { mazeSlide } from "./pages/maze";
import { recursionSlide } from "./pages/recursion";
import { binarySlide } from "./pages/search";
import { bubbleSlide, quickSlide } from "./pages/sorting";
import { leaderboardSlide, stackQueueSlide } from "./pages/systems";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: config.title,
    author: config.author,
    language: "zh-CN",
    theme,
    size: { width: 1280, height: 720 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "algorithm-arcade",
      title: "ALGORITHM ARCADE",
      slides: [
        coverSlide(),
        introSlide(),
        bubbleSlide(),
        quickSlide(),
        lifeSlide(),
        mazeSlide(),
        binarySlide(),
        recursionSlide(),
        stackQueueSlide(),
        leaderboardSlide(),
        codeCabinetSlide(),
        finaleSlide(),
      ],
    })],
  });
}

export default makeDeck();
