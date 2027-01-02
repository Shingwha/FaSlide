import { definePresentation, defineSection } from "@faslide/sdk";
import theme from "./theme";
import cover from "./pages/cover";
import results from "./pages/results";

export default definePresentation({
  title: "2026 Kickoff",
  author: "FaSlide",
  language: "en-US",
  theme,
  sections: [
    defineSection({ id: "opening", title: "Opening", slides: [cover] }),
    defineSection({ id: "evidence", slides: [results] }),
  ],
});
