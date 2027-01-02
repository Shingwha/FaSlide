import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  id: "data-dispatch",
  name: "SOLAR DISPATCH",
  colors: {
    background: "#F7F7F4",
    surface: "#FFFFFF",
    ink: "#111111",
    muted: "#666666",
    red: "#B91C1C",
    blue: "#1D4ED8",
    green: "#15803D",
    yellow: "#D9A400",
    border: "#1D1D1B",
    soft: "#ECECEA",
    white: "#FFFFFF",
  },
  fonts: {
    heading: "Source Han Serif CN",
    body: "MiSans",
  },
  textStyles: {
    display: { fontFamily: "heading", fontSize: 76, lineHeight: 0.98, color: "ink", fontWeight: "bold", letterSpacing: -1 },
    title: { fontFamily: "heading", fontSize: 40, lineHeight: 1.08, color: "ink", fontWeight: "bold" },
    body: { fontFamily: "body", fontSize: 17, lineHeight: 1.5, color: "ink" },
    small: { fontFamily: "body", fontSize: 12, lineHeight: 1.4, color: "muted" },
    label: { fontFamily: "body", fontSize: 13, lineHeight: 1.2, color: "red", fontWeight: "bold", letterSpacing: 1.1 },
    metric: { fontFamily: "heading", fontSize: 52, lineHeight: 1, color: "blue", fontWeight: "bold" },
    code: { fontFamily: "body", fontSize: 12, lineHeight: 1.35, color: "muted" },
  },
  shapeStyles: {
    panel: { fill: "surface", stroke: { color: "border", width: 1 }, borderRadius: 0 },
    redPanel: { fill: "red", stroke: { color: "border", width: 1 }, borderRadius: 0 },
    darkPanel: { fill: "ink", stroke: { color: "border", width: 1 }, borderRadius: 0 },
  },
  tableStyles: {
    report: {
      header: { fill: "ink", textStyle: { fontFamily: "body", fontSize: 13, color: "white", fontWeight: "bold" } },
      body: { fill: "surface", textStyle: { fontFamily: "body", fontSize: 13, color: "ink" }, stripeFill: "soft", stripeRows: true },
      border: { color: "border", width: 1 },
      padding: { top: 9, right: 12, bottom: 9, left: 12 },
    },
  },
  chartStyles: {
    news: {
      palette: ["#B91C1C", "#1D4ED8", "#15803D", "#D9A400", "#7A5AA6", "#D97732", "#4C8D8B", "#8A6A4F"],
      fontFamily: "body",
      title: { fontSize: 18, color: "ink", fontWeight: "bold" },
      label: { fontSize: 11, color: "muted" },
      axis: { fontSize: 11, color: "muted" },
      legend: { fontSize: 11, color: "ink" },
      grid: { color: "#D8D8D2" },
    },
  },
});
