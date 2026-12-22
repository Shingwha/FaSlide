import { Presentation, Section, Slide, text, Theme } from "@faslide/sdk";

const theme = Theme({
  colors: {
    background: "#FFFFFF",
    surface: "#FFFFFF",
    text: "#111827",
    muted: "#52606D",
    primary: "#2456D6",
    onPrimary: "#FFFFFF",
    border: "#D7DDE8",
  },
});

export default Presentation({
  title: "Invalid geometry",
  theme,
  sections: [Section({
    slides: [Slide({
      children: [text({ frame: [80, 80, 160, -20], text: "Invalid" })],
    })],
  })],
});
