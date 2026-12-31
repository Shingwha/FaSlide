import { Theme } from "@faslide/sdk";

export default Theme({
  id: "manual",
  name: "USER MANUAL 2027",
  colors: {
    paper: "#FFFFFF",
    panel: "#F6F7F9",
    ink: "#15171C",
    soft: "#4A4F59",
    muted: "#7A808C",
    line: "#E3E5EA",
    blue: "#1F3BFF",
  },
  fonts: {
    display: "Hedvig Letters Sans",
    body: "MiSans",
  },
  textStyles: {
    header: { fontFamily: "display", fontSize: 14.5, lineHeight: 1.2, color: "ink", letterSpacing: 3 },
    title: { fontFamily: "body", fontSize: 56, lineHeight: 1.25, fontWeight: "bold", color: "ink", letterSpacing: 2 },
    titleEn: { fontFamily: "display", fontSize: 15, lineHeight: 1.3, color: "muted", letterSpacing: 4 },
    stepNo: { fontFamily: "display", fontSize: 60, lineHeight: 1.0, fontWeight: "bold", color: "blue", letterSpacing: 0 },
    stepLabel: { fontFamily: "body", fontSize: 26, lineHeight: 1.35, fontWeight: "bold", color: "ink", letterSpacing: 1.5 },
    stepNote: { fontFamily: "body", fontSize: 17, lineHeight: 1.45, color: "soft", letterSpacing: 0.5 },
    iconText: { fontFamily: "display", fontSize: 38, lineHeight: 1.0, fontWeight: "bold", color: "ink", letterSpacing: 0.5 },
    iconTextSm: { fontFamily: "display", fontSize: 13, lineHeight: 1.3, color: "muted", letterSpacing: 2.4 },
    iconTextBig: { fontFamily: "display", fontSize: 56, lineHeight: 1.0, fontWeight: "bold", color: "ink", letterSpacing: 0 },
    itemQty: { fontFamily: "display", fontSize: 64, lineHeight: 1.0, fontWeight: "bold", color: "ink", letterSpacing: -1 },
    itemLabel: { fontFamily: "body", fontSize: 24, lineHeight: 1.35, fontWeight: "bold", color: "ink", letterSpacing: 1.2 },
    itemNote: { fontFamily: "body", fontSize: 17, lineHeight: 1.5, color: "soft", letterSpacing: 0.5 },
    barcodeText: { fontFamily: "display", fontSize: 15, lineHeight: 1.3, color: "ink", letterSpacing: 3.5 },
    madeIn: { fontFamily: "body", fontSize: 14, lineHeight: 1.3, fontWeight: "bold", color: "muted", letterSpacing: 2 },
    madeInNote: { fontFamily: "body", fontSize: 16, lineHeight: 1.4, color: "soft", letterSpacing: 1 },
    footer: { fontFamily: "display", fontSize: 12.5, lineHeight: 1.2, color: "muted", letterSpacing: 2.6 },
  },
});
