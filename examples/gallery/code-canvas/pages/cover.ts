import { container, roundRect, defineSlide, type Slide, text } from "@faslide/sdk";
import { config, palette } from "../lib/config";
import { orbitDots } from "../lib/fields";
import theme from "../theme";

export function coverSlide(): Slide {
  return defineSlide({
    id: "cover",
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
      orbitDots({ id: "cover-orbit", cx: 940, cy: 350, palette, seed: config.seed, rings: 5 }),
      text({ id: "cover-kicker", frame: [72, 64, 700, 28], text: "GENERATIVE SYSTEM / 2026", textStyle: theme.textStyles.label }),
      text({ id: "cover-title", frame: [72, 178, 780, 190], text: "CODE\nCANVAS", textStyle: theme.textStyles.display }),
      text({ id: "cover-subtitle", frame: [72, 396, 720, 54], text: config.subtitle, textStyle: theme.textStyles.body }),
      container({
        id: "cover-meta",
        frame: [72, 500, 720, 52],
        display: "flex",
        flexDirection: "row",
        gap: 14,
        children: config.meta.map((label, index) => roundRect({
          id: `cover-meta-${index}`,
          size: { width: 190, height: 46 },
          style: { fill: theme.colors.surface, stroke: { color: theme.colors.border, width: 1 }, borderRadius: 999 },
          textFrame: {
            text: label,
            textStyle: { base: theme.textStyles.small, color: theme.colors.primary, fontWeight: "bold" },
            textAlign: "center",
            verticalAnchor: "middle",
            padding: 8,
          },
        })),
      }),
      text({ id: "cover-code", frame: [72, 664, 900, 20], text: `orbitDots({ seed: ${config.seed}, rings: 5 })`, textStyle: theme.textStyles.code }),
    ],
  });
}
