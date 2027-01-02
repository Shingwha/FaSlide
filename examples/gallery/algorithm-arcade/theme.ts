import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  id: "algorithm-arcade",
  name: "ALGORITHM ARCADE",
  colors: {
    background: "#F3EBD9",
    surface: "#FFF9EE",
    ink: "#171717",
    muted: "#716B5E",
    red: "#E44931",
    blue: "#2F5BEA",
    yellow: "#F2C94C",
    green: "#2F8F63",
    border: "#171717",
    soft: "#E7DCC4",
    white: "#FFFFFF",
  },
  fonts: {
    heading: "Smiley Sans",
    body: "MiSans",
    digital: "MiSans",
  },
  textStyles: {
    display: { fontFamily: "heading", fontSize: 82, lineHeight: 0.94, color: "ink", fontWeight: "bold", letterSpacing: -1 },
    title: { fontFamily: "heading", fontSize: 42, lineHeight: 1.05, color: "ink", fontWeight: "bold" },
    body: { fontFamily: "body", fontSize: 18, lineHeight: 1.45, color: "ink" },
    small: { fontFamily: "body", fontSize: 13, lineHeight: 1.4, color: "muted" },
    label: { fontFamily: "body", fontSize: 14, lineHeight: 1.2, color: "red", fontWeight: "bold", letterSpacing: 1.2 },
    digital: { fontFamily: "digital", fontSize: 22, lineHeight: 1, color: "ink", fontWeight: "bold", letterSpacing: 1 },
    metric: { fontFamily: "digital", fontSize: 58, lineHeight: 1, color: "blue", fontWeight: "bold" },
    code: { fontFamily: "digital", fontSize: 16, lineHeight: 1.25, color: "muted", letterSpacing: 0.6 },
  },
  shapeStyles: {
    panel: { fill: "surface", stroke: { color: "ink", width: 2 }, borderRadius: 0 },
    redPanel: { fill: "red", stroke: { color: "ink", width: 2 }, borderRadius: 0 },
    bluePanel: { fill: "blue", stroke: { color: "ink", width: 2 }, borderRadius: 0 },
    darkPanel: { fill: "ink", stroke: { color: "ink", width: 2 }, borderRadius: 0 },
  },
  tableStyles: {
    arcade: {
      header: { fill: "ink", textStyle: { fontFamily: "body", fontSize: 14, color: "white", fontWeight: "bold" } },
      body: { fill: "surface", textStyle: { fontFamily: "body", fontSize: 14, color: "ink" }, stripeFill: "soft", stripeRows: true },
      border: { color: "ink", width: 1 },
      padding: { top: 10, right: 14, bottom: 10, left: 14 },
    },
  },
});
