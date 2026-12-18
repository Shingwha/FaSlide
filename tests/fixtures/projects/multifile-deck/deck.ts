import { Presentation, Section } from "@faslide/sdk";
import theme from "./theme";
import cover from "./pages/cover";
import results from "./pages/results";

export default Presentation({
  title: "2026 Kickoff",
  author: "FaSlide",
  language: "en-US",
  theme,
  sections: [
    Section({ id: "opening", title: "Opening", slides: [cover] }),
    Section({ id: "evidence", slides: [results] }),
  ],
});
