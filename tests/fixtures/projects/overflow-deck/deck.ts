import { Presentation, rect, Section, Slide, text, Theme } from "@faslide/sdk";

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
  title: "Broken layout",
  theme,
  sections: [Section({
    slides: [Slide({
      children: [
        text({ id: "clipped", frame: [80, 80, 160, 20], text: "This content cannot fit in one line of the available height." }),
        rect({ id: "rule", frame: [80, 180, 120, 4] }),
      ],
    })],
  })],
});
