import { Theme } from "@faslide/sdk";

export default Theme({
  id: "model3d-fixture",
  name: "Model 3D fixture",
  colors: {
    background: "#FFFFFF",
    surface: "#F5F7FA",
    text: "#111827",
    muted: "#52606D",
    primary: "#2456D6",
    onPrimary: "#FFFFFF",
    accent: "#0D9488",
    onAccent: "#FFFFFF",
    border: "#D7DDE8",
  },
  modelStyles: {
    technical: {
      base: "plain",
      color: "theme",
      edges: "feature",
      shadow: "soft",
      advanced: { edges: { hiddenLines: true, width: 0.9 } },
    },
  },
});
