import { defineDeck, defineTheme, rect, section, slide, text } from "@faslide/sdk";

const theme = defineTheme({
  colors: {
    background: "#FFFFFF", surface: "#FFFFFF", text: "#111827", muted: "#52606D",
    primary: "#2456D6", onPrimary: "#FFFFFF", border: "#D7DDE8",
  },
});

export default defineDeck({
  title: "Broken layout",
  theme,
  sections: [section({
    slides: [slide({
      children: [
        text({ id: "clipped", box: [80, 80, 160, 20], text: "This content cannot fit in one line of the available height." }),
        rect({ id: "rule", box: [80, 180, 120, 4] }),
      ],
    })],
  })],
});
