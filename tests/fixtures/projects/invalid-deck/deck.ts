import { definePresentation, defineSection, defineSlide, text, defineTheme } from "@faslide/sdk";

const theme = defineTheme({
  id: "deck",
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

export default definePresentation({
  title: "Invalid geometry",
  theme,
  sections: [defineSection({
    slides: [defineSlide({
      children: [text({ frame: [80, 80, 160, -20], text: "Invalid" })],
    })],
  })],
});
