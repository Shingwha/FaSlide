import { model3D, Presentation, Section, Slide } from "@faslide/sdk";
import theme from "./theme";

export default Presentation({
  title: "Model 3D fixture",
  theme,
  sections: [Section({
    id: "main",
    slides: [Slide({
      id: "models",
      children: [
        model3D({
          id: "assembly",
          src: "./assets/assembly.glb",
          box: [24, 24, 360, 300],
          style: { base: theme.modelStyles.technical, color: "mono" },
          view: { angle: "iso", explode: 0.35 },
          alt: "Exploded three-part mechanical assembly",
          animation: { effect: "fadeIn", duration: 600 },
        }),
        model3D({ id: "tetra", src: "./assets/tetra.obj", box: [420, 24, 240, 240], style: theme.modelStyles.clay }),
        model3D({ id: "triangle", src: "./assets/triangle.stl", box: [720, 24, 240, 240], style: theme.modelStyles.xray }),
      ],
    })],
  })],
});
