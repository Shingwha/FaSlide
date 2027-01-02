import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  id: "confetti-year",
  name: "CONFETTI YEAR",
  colors: {
    paper: "#FFFFFF",
    tint: "#F2F3F5",
    ink: "#101114",
    inkSoft: "#4C515C",
    muted: "#6B707C",
    line: "#E3E5EA",
    coral: "#FF5A3C",
    cobalt: "#2B4BFF",
    amber: "#FFB629",
  },
  fonts: {
    display: "Hedvig Letters Sans",
    body: "MiSans",
  },
  textStyles: {
    headline: { fontFamily: "body", fontSize: 94, lineHeight: 1.12, fontWeight: "bold", color: "ink", letterSpacing: 1.2 },
    headlineEn: { fontFamily: "display", fontSize: 17, lineHeight: 1.3, fontWeight: "bold", letterSpacing: 3.4, color: "inkSoft" },
    captionCn: { fontFamily: "body", fontSize: 26, lineHeight: 1.5, color: "inkSoft", letterSpacing: 0.8 },
    header: { fontFamily: "display", fontSize: 14.5, lineHeight: 1.2, color: "ink", letterSpacing: 3 },
    headerNote: { fontFamily: "display", fontSize: 14.5, lineHeight: 1.2, color: "muted", letterSpacing: 3 },
    footer: { fontFamily: "display", fontSize: 12.5, lineHeight: 1.2, color: "muted", letterSpacing: 2.6 },
  },
});
