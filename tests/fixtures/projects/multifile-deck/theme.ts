import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  id: "theme",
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
    cover: { fontFamily: "heading", fontSize: 66, lineHeight: 1.12, color: "text" },
    note: { fontFamily: "body", fontSize: 16, lineHeight: 1.45, color: "muted" },
  },
  shapeStyles: {
    card: {
      fill: "surface",
      stroke: { color: "border", width: "hairline" },
      boxShadow: "soft",
      borderRadius: "lg",
    },
  },
  chartStyles: {
    editorial: {
      palette: ["#0D5C63", "#B54A2A", "#5B6D9E"],
      title: { fontSize: 22, color: "text" },
      label: { color: "muted" },
      grid: { color: "border" },
    },
  },
});
