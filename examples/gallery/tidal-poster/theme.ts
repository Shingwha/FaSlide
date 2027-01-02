import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  id: "tidal-poster",
  name: "TIDAL",
  colors: {
    background: "#D9EAF3",
    surface: "#F4F9FB",
    ink: "#032A35",
    muted: "#41636F",
    primary: "#E86F51",
    sea: "#2E747A",
    fog: "#2F6675",
    foam: "#F8F3E8",
    line: "#C9C2B3",
    white: "#FFFFFF",
  },
  fonts: {
    display: "Oranienbaum",
    body: "MiSans",
  },
  textStyles: {
    display: { fontFamily: "display", fontSize: 216, lineHeight: 0.82, color: "ink", letterSpacing: -5 },
    title: { fontFamily: "display", fontSize: 62, lineHeight: 1, color: "ink", letterSpacing: -1 },
    body: { fontFamily: "body", fontSize: 18, lineHeight: 1.5, color: "ink" },
    small: { fontFamily: "body", fontSize: 13, lineHeight: 1.4, color: "muted" },
    label: { fontFamily: "body", fontSize: 13, lineHeight: 1.2, color: "ink", fontWeight: "bold", letterSpacing: 2.4 },
    number: { fontFamily: "display", fontSize: 58, lineHeight: 1, color: "primary" },
    columnTitle: { fontFamily: "body", fontSize: 18, lineHeight: 1.2, color: "ink", fontWeight: "bold", letterSpacing: 1.2 },
    credit: { fontFamily: "body", fontSize: 10, lineHeight: 1.3, color: "muted", letterSpacing: 0.4 },
  },
});
