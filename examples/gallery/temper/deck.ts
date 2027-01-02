import { definePresentation, defineSection } from "@faslide/sdk";
import { finaleSlide, modesSlide, timbreSlide, tuningSlide } from "./pages/advanced";
import { coverSlide, whyTwelveSlide } from "./pages/cover";
import { bluesSlide, chordsSlide, harmonicsSlide } from "./pages/harmony";
import { fifthsSlide, intervalsSlide, keyboardSlide } from "./pages/keyboard";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "TEMPER",
    author: "FaSlide",
    subject: "A music-theory visualiser for twelve-tone equal temperament: why twelve, the keyboard, the circle of fifths, intervals, harmonics, chords, the 12-bar blues, modes, timbre and A4 = 440 Hz.",
    language: "zh-CN",
    theme,
    size: { width: 1280, height: 720 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "temper-volume",
      title: "TEMPER",
      slides: [
        coverSlide(),
        whyTwelveSlide(),
        keyboardSlide(),
        fifthsSlide(),
        intervalsSlide(),
        harmonicsSlide(),
        chordsSlide(),
        bluesSlide(),
        modesSlide(),
        timbreSlide(),
        tuningSlide(),
        finaleSlide(),
      ],
    })],
  });
}

export default makeDeck();
