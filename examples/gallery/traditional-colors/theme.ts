import { defineTheme } from "@faslide/sdk";

export const paletteHex = {
  paper: "#F5F1E6",
  paperDeep: "#EAE4D4",
  line: "#D8D2C2",
  ink: "#17191B",
  inkSoft: "#444A4E",
  muted: "#7C8184",
  cinnabar: "#C2402A",
} as const;

export default defineTheme({
  id: "traditional-colors",
  name: "传统色",
  colors: paletteHex,
  fonts: {
    title: "Source Han Serif CN",
    display: "Hedvig Letters Sans",
    body: "MiSans",
    serif: "LXGW WenKai",
  },
  textStyles: {
    cover: { fontFamily: "title", fontSize: 220, lineHeight: 1.0, color: "ink", letterSpacing: 16 },
    name: { fontFamily: "title", fontSize: 300, lineHeight: 1.0, color: "ink", letterSpacing: 12 },
    indexTitle: { fontFamily: "title", fontSize: 96, lineHeight: 1.1, color: "ink", letterSpacing: 6 },
    latin: { fontFamily: "display", fontSize: 30, lineHeight: 1.2, color: "ink", letterSpacing: 6 },
    latinSmall: { fontFamily: "display", fontSize: 18, lineHeight: 1.2, color: "ink", letterSpacing: 3 },
    value: { fontFamily: "display", fontSize: 18, lineHeight: 1.4, color: "ink", letterSpacing: 3 },
    quote: { fontFamily: "serif", fontSize: 44, lineHeight: 1.65, color: "ink" },
    source: { fontFamily: "body", fontSize: 20, lineHeight: 1.5, color: "muted" },
    note: { fontFamily: "body", fontSize: 24, lineHeight: 1.8, color: "inkSoft" },
    micro: { fontFamily: "body", fontSize: 15, lineHeight: 1.4, color: "muted", letterSpacing: 2.2 },
    chipName: { fontFamily: "title", fontSize: 24, lineHeight: 1.2, color: "ink", letterSpacing: 2 },
    seal: { fontFamily: "title", fontSize: 26, lineHeight: 1.0, color: "paper" },
  },
});
