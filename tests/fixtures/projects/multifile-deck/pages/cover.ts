import { image, roundRect, slide, text } from "@faslide/sdk";
import theme from "../theme";

export default slide({
  id: "cover",
  notes: "Opening page",
  transition: "fade",
  children: [
    text({ id: "title", box: [88, 144, 880, 180], text: "Make the complex\nfeel clear.", style: theme.textStyles.cover }),
    text({ id: "lead", box: [88, 350, 760, 72], text: "One judgment per page. Evidence serves the judgment.", style: theme.textStyles.note }),
    roundRect({ id: "tag", box: [88, 470, 250, 84], appearance: theme.surfaceStyles.card, text: "2026 Kickoff", verticalAlign: "middle", inset: 20 }),
    image({ id: "orbit", src: "assets/abstract-orbit.png", box: [940, 390, 240, 200], fit: "contain", alt: "Abstract orbit" }),
  ],
});
