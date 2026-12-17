import { defineDeck, section } from "@faslide/sdk";
import theme from "./theme";
import cover from "./pages/cover";
import results from "./pages/results";

export default defineDeck({
  title: "2026 Kickoff",
  author: "FaSlide",
  language: "en-US",
  theme,
  sections: [
    section({ id: "opening", title: "Opening", slides: [cover] }),
    section({ id: "evidence", slides: [results] }),
  ],
});
