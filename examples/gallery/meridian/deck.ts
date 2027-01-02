import { definePresentation, defineSection } from "@faslide/sdk";
import { adSlide } from "./pages/ad";
import { bigIdeaSlide } from "./pages/bigidea";
import { contentsSlide } from "./pages/contents";
import { coverSlide } from "./pages/cover";
import { dataDeskSlide } from "./pages/datadesk";
import { buildOutSlide, corridorsSlide, greenCaseSlide, revivalSlide, travellerSlide } from "./pages/figures";
import { letterSlide } from "./pages/letter";
import { openerSlide } from "./pages/opener";
import { shortlistSlide } from "./pages/shortlist";
import { timetableSlide } from "./pages/timetable";
import theme from "./theme";

export function makeDeck() {
  return definePresentation({
    title: "MERIDIAN — The Night Train Issue",
    author: "FaSlide",
    subject: "A fictional fourteen-page magazine concept issue with five native editable PowerPoint charts, a native timetable table and vector cover art.",
    language: "en-US",
    theme,
    size: { width: 1280, height: 720 },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "meridian-12",
      title: "MERIDIAN — Issue 12, Winter 2026",
      slides: [
        coverSlide(),
        contentsSlide(),
        letterSlide(),
        openerSlide(),
        bigIdeaSlide(),
        revivalSlide(),
        corridorsSlide(),
        travellerSlide(),
        greenCaseSlide(),
        buildOutSlide(),
        shortlistSlide(),
        timetableSlide(),
        adSlide(),
        dataDeskSlide(),
      ],
    })],
  });
}

export default makeDeck();
