import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  name: "Harbor Review",
  colors: {
    background: "#F4F0E7",
    surface: "#FFFCF5",
    text: "#17272B",
    muted: "#52656A",
    primary: "#0D5C63",
    onPrimary: "#FFFFFF",
    accent: "#B54A2A",
    border: "#D5CDBD",
    highlight: "#D9A441",
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans", emphasis: "MiSans", mono: "MiSans" },
  textStyles: {
    cover: { font: "heading", size: 66, lineHeight: 1.12, color: "text" },
    note: { font: "body", size: 16, lineHeight: 1.45, color: "muted" },
  },
  surfaceStyles: {
    card: { fill: "surface", stroke: { color: "border", width: "hairline" }, shadow: "soft", radius: "lg", padding: "md" },
  },
  chartStyles: {
    editorial: { palette: ["#0D5C63", "#B54A2A", "#5B6D9E"], titleSize: 22, titleColor: "text", labelColor: "muted", gridColor: "border" },
  },
});
