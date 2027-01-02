import { definePresentation, defineSection } from "@faslide/sdk";
import { paintSlide, puzzleSlide, terminalSlide } from "./pages/apps";
import { coverSlide } from "./pages/cover";
import { desktopSlide, fileManagerSlide, saveDialogSlide, startMenuSlide } from "./pages/desktop";
import { finaleSlide } from "./pages/finale";
import { bootSlide, bsodSlide, shutdownSlide } from "./pages/system";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "PIXEL DESK",
    author: "FaSlide",
    subject: "A twelve-page retro desktop operating system drawn with native PowerPoint rectangles and pixel fonts.",
    language: "zh-CN",
    theme,
    size: { width: 1024, height: 768 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "pixel-desk",
      title: "PIXEL DESK",
      slides: [
        coverSlide(),
        bootSlide(),
        desktopSlide(),
        startMenuSlide(),
        paintSlide(),
        saveDialogSlide(),
        terminalSlide(),
        fileManagerSlide(),
        puzzleSlide(),
        bsodSlide(),
        shutdownSlide(),
        finaleSlide(),
      ],
    })],
  });
}

export default makeDeck();
