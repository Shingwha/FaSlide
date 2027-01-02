import { defineTheme } from "@faslide/sdk";

export const theme = defineTheme({
  id: "bauhaus-motion-lab",
  name: "Bauhaus Motion Lab",
  colors: {
    background: "#F2F3F6",
    ink: "#11131A",
    muted: "#5B6172",
    blue: "#2D4BF0",
    coral: "#FF6B4A",
    yellow: "#FFC93C",
    mint: "#45D6A5",
    coolWhite: "#F2F3F6",
    softInk: "#C8CCD8",
  },
  fonts: {
    heading: "Smiley Sans",
    body: "MiSans",
    label: "Hedvig Letters Sans",
  },
  textStyles: {
    display: {
      fontFamily: "heading",
      fontSize: 220,
      lineHeight: 0.9,
      color: "ink",
    },
    h1: {
      fontFamily: "heading",
      fontSize: 150,
      lineHeight: 0.95,
      color: "ink",
    },
    h2: {
      fontFamily: "heading",
      fontSize: 46,
      lineHeight: 1.14,
      color: "ink",
    },
    body: {
      fontFamily: "body",
      fontSize: 20,
      lineHeight: 1.5,
      color: "ink",
    },
    small: {
      fontFamily: "body",
      fontSize: 16,
      lineHeight: 1.5,
      color: "muted",
    },
    label: {
      fontFamily: "label",
      fontSize: 15,
      lineHeight: 1.2,
      letterSpacing: 2.4,
      color: "ink",
    },
    micro: {
      fontFamily: "label",
      fontSize: 12,
      lineHeight: 1.25,
      letterSpacing: 1.8,
      color: "muted",
    },
    code: {
      fontFamily: "label",
      fontSize: 15,
      lineHeight: 1.2,
      letterSpacing: 0.6,
      color: "ink",
    },
  },
});

export type DeckTheme = typeof theme;
export default theme;
