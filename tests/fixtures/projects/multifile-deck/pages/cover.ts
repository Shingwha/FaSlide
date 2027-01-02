import { picture, roundRect, defineSlide, text } from "@faslide/sdk";
import theme from "../theme";

export default defineSlide({
  id: "cover",
  notes: "Opening page",
  transition: { effect: "fade" },
  children: [
    text({ id: "title", frame: [88, 144, 880, 180], text: "Make the complex\nfeel clear.", textStyle: theme.textStyles.cover }),
    text({ id: "lead", frame: [88, 350, 760, 72], text: "One judgment per page. Evidence serves the judgment.", textStyle: theme.textStyles.note }),
    roundRect({
      id: "tag",
      frame: [88, 470, 250, 84],
      style: theme.shapeStyles.card,
      textFrame: { text: "2026 Kickoff", textStyle: theme.textStyles.note, verticalAnchor: "middle", padding: 20 },
    }),
    picture({ id: "orbit", src: "assets/abstract-orbit.png", frame: [940, 390, 240, 200], objectFit: "contain", alt: "Abstract orbit" }),
  ],
});
