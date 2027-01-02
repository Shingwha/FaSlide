import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  id: "form-depth",
  name: "FORM DEPTH",
  colors: {
    background: "#FFFFFF",
    ink: "#0B0B0B",
    graphite: "#2A2A2A",
    mid: "#777777",
    line: "#D9D9D9",
    soft: "#F4F4F4",
    inverse: "#0B0B0B",
    onInverse: "#FFFFFF",
    inverseMuted: "#9A9A9A",
    inverseLine: "#333333",
  },
  fonts: {
    heading: "Source Han Serif CN",
    body: "MiSans",
    mono: "MiSans",
  },
  textStyles: {
    display: { fontFamily: "heading", fontSize: 72, lineHeight: 1.0, color: "ink", letterSpacing: -1.2 },
    title: { fontFamily: "heading", fontSize: 38, lineHeight: 1.12, color: "ink" },
    body: { fontFamily: "body", fontSize: 18, lineHeight: 1.45, color: "ink" },
    caption: { fontFamily: "body", fontSize: 14, lineHeight: 1.35, color: "mid" },
    small: { fontFamily: "body", fontSize: 12, lineHeight: 1.3, color: "mid" },
    label: { fontFamily: "body", fontSize: 11, lineHeight: 1.2, color: "mid", fontWeight: "bold", letterSpacing: 1.8 },
    index: { fontFamily: "heading", fontSize: 48, lineHeight: 1.0, color: "mid" },
  },
});
