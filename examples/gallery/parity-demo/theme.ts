import { Theme } from "@faslide/sdk";

export const palette = {

    background: "#F5F3EE",
    surface: "#FFFFFF",
    text: "#1B2430",
    muted: "#667085",
    primary: "#2456D6",
    accent: "#D22B2B",
    border: "#1B2430",
    soft: "#E9E5DC",
    white: "#FFFFFF",
    red: "#D22B2B",
    blue: "#2456D6",
    yellow: "#E8B300",
    green: "#1F8A4C"
} as const;

export default Theme({
  id: "parity-demo",
  name: "PARITY DEMO",
  colors: palette,
  fonts: {
    body: "MiSans",
    heading: "Source Han Serif CN",
    latin: "Quattrocento Sans",
    wenkai: "LXGW WenKai",
    display: "Smiley Sans",
  },
  textStyles: {
    display: { fontFamily: "display", fontSize: 52, lineHeight: 1.12, color: "text", fontWeight: "bold" },
    title: { fontFamily: "heading", fontSize: 44, lineHeight: 1.12, color: "text", fontWeight: "bold" },
    section: { fontFamily: "heading", fontSize: 30, lineHeight: 1.2, color: "text", fontWeight: "bold" },
    subtitle: { fontFamily: "body", fontSize: 17, lineHeight: 1.5, color: "muted" },
    body: { fontFamily: "body", fontSize: 20, lineHeight: 1.5, color: "text" },
    body18: { fontFamily: "body", fontSize: 18, lineHeight: 1.5, color: "text" },
    bodyTight: { fontFamily: "body", fontSize: 20, lineHeight: 1.0, color: "text" },
    bodyLoose: { fontFamily: "body", fontSize: 20, lineHeight: 2.0, color: "text" },
    small: { fontFamily: "body", fontSize: 13, lineHeight: 1.4, color: "muted" },
    caption: { fontFamily: "body", fontSize: 12, lineHeight: 1.4, color: "muted" },
    bold: { fontFamily: "body", fontSize: 22, lineHeight: 1.4, color: "text", fontWeight: "bold" },
    latin: { fontFamily: "latin", fontSize: 24, lineHeight: 1.5, color: "text" },
    wenkai: { fontFamily: "wenkai", fontSize: 22, lineHeight: 1.4, color: "text" },
    label: { fontFamily: "body", fontSize: 12, lineHeight: 1.2, color: "accent", fontWeight: "bold", letterSpacing: 1.2 },
  },
  shapeStyles: {
    card: { fill: "surface", stroke: { color: "border", width: 1 }, borderRadius: 16, padding: 16 },
    panel: { fill: "soft", stroke: "none" },
  },
  tableStyles: {
    demo: {
      header: { fill: "border", text: { fontFamily: "body", fontSize: 15, color: "#FFFFFF", fontWeight: "bold" } },
      body: { fill: "surface", text: { fontFamily: "body", fontSize: 15, color: "text" }, stripeFill: "soft", stripeRows: true },
      border: { color: "border", width: 2 },
      padding: { top: 10, right: 14, bottom: 10, left: 14 },
    },
  },
  chartStyles: {
    demo: {
      palette: ["#D22B2B", "#2456D6", "#1F8A4C", "#E8B300", "#7A5AA6"],
      fontFamily: "body",
      title: { fontSize: 16, color: "text", fontWeight: "bold" },
      label: { fontSize: 11, color: "muted" },
      axis: { fontSize: 11, color: "muted" },
      legend: { fontSize: 11, color: "text" },
      grid: { color: "#DAD5CB" },
    },
  },
});
