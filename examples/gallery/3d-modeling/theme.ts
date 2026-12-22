import { Theme } from "@faslide/sdk";

export default Theme({
  id: "3d-modeling",
  name: "3D Modeling",
  colors: {
    background: "#FFFFFF",
    surface: "#F6F8FB",
    surfaceAlt: "#EEF3FA",
    text: "#0B1220",
    muted: "#5B6475",
    line: "#DDE3ED",
    primary: "#2563EB",
    accent: "#0D9488",
    violet: "#7C3AED",
    amber: "#D97706",
    coral: "#E11D48",
    cyan: "#0891B2",
  },
  fonts: { heading: "MiSans", body: "MiSans", mono: "MiSans" },
  textStyles: {
    display: { fontFamily: "heading", fontSize: 58, lineHeight: 1.0, color: "text", fontWeight: "bold" },
    title: { fontFamily: "heading", fontSize: 34, lineHeight: 1.12, color: "text", fontWeight: "bold" },
    body: { fontFamily: "body", fontSize: 17, lineHeight: 1.45, color: "text" },
    small: { fontFamily: "body", fontSize: 12, lineHeight: 1.35, color: "muted" },
    label: { fontFamily: "body", fontSize: 11, lineHeight: 1.2, color: "primary", fontWeight: "bold", letterSpacing: 1.4 },
  },
  modelStyles: {
    blueprint: {
      base: "technical",
      palette: ["#2563EB", "#0D9488", "#7C3AED", "#D97706"],
      shadow: "none",
    },
    pastel: {
      base: "plain",
      color: "theme",
      palette: ["#60A5FA", "#5EEAD4", "#C4B5FD", "#FCD34D"],
      edges: "feature",
      lighting: "studio",
    },
    landscape: {
      base: "plain",
      color: "source",
      surface: "solid",
      edges: "all",
      lighting: "studio",
      shadow: "none",
      atmosphere: "none",
      advanced: {
        material: { backfaceCull: true },
        lighting: { ambient: 0.68, keyIntensity: 0.25, fillIntensity: 0.15, rimIntensity: 0.05 },
        edges: { color: "#0B4F4A", width: 0.45, opacity: 0.35, hiddenLines: false, silhouette: false },
      },
    },
  },
});
