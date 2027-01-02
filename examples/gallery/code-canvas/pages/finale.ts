import { ellipse, defineSlide, type Slide, text } from "@faslide/sdk";
import { config, palette } from "../lib/config";
import { radialBloom } from "../lib/fields";
import theme from "../theme";
import { SlideFrame } from "../ui/frame";

export function finaleSlide(): Slide {
  return defineSlide({
    id: "finale",
    transition: { effect: "fade" },
    background: {
      kind: "linearGradient",
      angle: 135,
      stops: [
        { position: 0, color: theme.colors.dark! },
        { position: 1, color: theme.colors.surface! },
      ],
    },
    children: [
      radialBloom({ id: "finale-outer", cx: 640, cy: 330, palette, seed: config.seed + 24, petals: 120, minRadius: 180, maxRadius: 330 }),
      radialBloom({ id: "finale-inner", cx: 640, cy: 330, palette: [...palette].reverse(), seed: config.seed + 28, petals: 64, minRadius: 70, maxRadius: 175 }),
      ellipse({ id: "finale-center", frame: [455, 245, 370, 170], style: { fill: { color: theme.colors.dark!, opacity: 0.88 }, stroke: { color: theme.colors.border!, width: 1 } } }),
      text({
        id: "finale-title",
        frame: [475, 270, 330, 120],
        text: "INFINITE\nCOMPOSITIONS",
        textStyle: { base: theme.textStyles.center, fontSize: 30, color: theme.colors.text },
        textAlign: "center",
        verticalAnchor: "middle",
      }),
      SlideFrame({ id: "finale-frame", index: "15", title: "Finale", code: "radialBloom({ petals: 120 }) + radialBloom({ petals: 64 })" }),
    ],
  });
}
