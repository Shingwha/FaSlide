import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  id: "theme",
  name: "Function Review",
  colors: {
    background: "#F7F3EB",
    surface: "#FFFFFF",
    text: "#1E2A2E",
    muted: "#647078",
    primary: "#0C615F",
    onPrimary: "#FFFFFF",
    accent: "#D05B3D",
    border: "#DED6C8",
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
  textStyles: {
    title: { fontFamily: "heading", fontSize: 44, lineHeight: 1.12, color: "text" },
    body: { fontFamily: "body", fontSize: 20, lineHeight: 1.4, color: "text" },
    small: { fontFamily: "body", fontSize: 14, lineHeight: 1.35, color: "muted" },
    metric: { fontFamily: "heading", fontSize: 32, lineHeight: 1.1, color: "primary" },
  },
  shapeStyles: {
    card: {
      fill: "surface",
      stroke: { color: "border", width: 1 },
      borderRadius: 18,
    },
  },
  tableStyles: {
    report: {
      header: { fill: "primary", textStyle: { fontFamily: "body", fontSize: 14, color: "onPrimary" } },
      body: { fill: "surface", textStyle: { fontFamily: "body", fontSize: 14, color: "text" }, stripeFill: "background", stripeRows: true },
      border: { color: "border", width: 1 },
      padding: { top: 8, right: 12, bottom: 8, left: 12 },
    },
  },
});
