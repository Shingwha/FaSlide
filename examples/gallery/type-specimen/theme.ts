import { defineTheme } from "@faslide/sdk";

export default defineTheme({
  id: "type-specimen",
  name: "TYPE",
  colors: {
    background: "#0B0B0B",
    surface: "#151515",
    paper: "#F2EEE4",
    muted: "#918D83",
    acid: "#D8FF3E",
    line: "#3A3A35",
  },
  fonts: {
    display: "Alimama ShuHeiTi",
    latin: "Quattrocento Sans",
    cjk: "LXGW Neo XiHei",
  },
  textStyles: {
    display: { fontFamily: "latin", fontSize: 236, lineHeight: 0.84, color: "paper", letterSpacing: -7 },
    cjkDisplay: { fontFamily: "display", fontSize: 390, lineHeight: 0.92, color: "acid", letterSpacing: -12, fontWeight: "bold" },
    title: { fontFamily: "display", fontSize: 58, lineHeight: 1.05, color: "paper", fontWeight: "bold" },
    body: { fontFamily: "cjk", fontSize: 24, lineHeight: 1.5, color: "paper" },
    small: { fontFamily: "cjk", fontSize: 14, lineHeight: 1.5, color: "muted" },
    label: { fontFamily: "latin", fontSize: 13, lineHeight: 1.2, color: "acid", fontWeight: "bold", letterSpacing: 2.2 },
    labelCjk: { fontFamily: "cjk", fontSize: 13, lineHeight: 1.2, color: "acid", fontWeight: "bold", letterSpacing: 2.2 },
    specimen: { fontFamily: "latin", fontSize: 62, lineHeight: 1, color: "paper", letterSpacing: -1 },
    specimenCjk: { fontFamily: "display", fontSize: 58, lineHeight: 1.1, color: "paper", fontWeight: "bold" },
    micro: { fontFamily: "latin", fontSize: 12, lineHeight: 1.4, color: "muted", letterSpacing: 1.1 },
  },
});
