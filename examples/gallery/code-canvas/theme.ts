import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  id: "theme",
  name: "CODE CANVAS",
  colors: {
    background: "#0A0D12",
    surface: "#111722",
    text: "#F5F1E8",
    muted: "#7F8C9F",
    primary: "#5EEAD4",
    onPrimary: "#07110F",
    accent: "#FB7185",
    border: "#263244",
    lilac: "#C4B5FD",
    gold: "#FBBF24",
    blue: "#60A5FA",
    pink: "#F472B6",
    lime: "#A3E635",
    dark: "#05070A",
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans", emphasis: "MiSans", mono: "MiSans" },
  textStyles: {
    display: { fontFamily: "heading", fontSize: 74, lineHeight: 1.02, color: "text" },
    title: { fontFamily: "heading", fontSize: 40, lineHeight: 1.1, color: "text" },
    body: { fontFamily: "body", fontSize: 18, lineHeight: 1.4, color: "text" },
    small: { fontFamily: "body", fontSize: 13, lineHeight: 1.35, color: "muted" },
    label: { fontFamily: "body", fontSize: 13, lineHeight: 1.2, color: "primary", fontWeight: "bold", letterSpacing: 1.4 },
    code: { fontFamily: "mono", fontSize: 12, lineHeight: 1.3, color: "muted" },
    center: { fontFamily: "heading", fontSize: 32, lineHeight: 1.1, color: "text" },
  },
});
