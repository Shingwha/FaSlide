import { rect, defineSlide, type Slide, text, type AuthorChild, type TransitionSpec } from "@faslide/sdk";
import type { Band } from "../data/genera";
import theme from "../theme";

export const PAGE = { width: 900, height: 1200, margin: 64, contentWidth: 772 };

export function atlasSlide({
  id,
  label,
  page,
  children,
  notes,
  transition = { effect: "fade" },
  footerLeft = "ILLUSTRATIONS ARE STYLIZED NATIVE SHAPES · NOT PHOTOGRAPHS",
  footerRight = "FASLIDE / CLOUD ATLAS",
}: {
  id: string;
  label: string;
  page: string;
  children: readonly AuthorChild[];
  notes?: string;
  transition?: TransitionSpec;
  footerLeft?: string;
  footerRight?: string;
}): Slide {
  return defineSlide({
    id,
    transition,
    background: theme.colors.background,
    notes,
    children: [
      text({ id: `${id}-header-label`, frame: [64, 38, 620, 20], text: label, textStyle: theme.textStyles.sansLabel }),
      text({ id: `${id}-header-page`, frame: [720, 38, 116, 20], text: page, textStyle: theme.textStyles.sansLabel, textAlign: "right" }),
      rect({ id: `${id}-header-rule`, frame: [64, 70, 772, 1], style: { fill: theme.colors.line, stroke: "none" } }),
      ...children,
      rect({ id: `${id}-footer-rule`, frame: [64, 1126, 772, 1], style: { fill: theme.colors.line, stroke: "none" } }),
      text({ id: `${id}-footer-left`, frame: [64, 1138, 620, 20], text: footerLeft, textStyle: { base: theme.textStyles.sansLabel, fontSize: 11, letterSpacing: 1.4 } }),
      text({ id: `${id}-footer-right`, frame: [640, 1138, 196, 20], text: footerRight, textStyle: { base: theme.textStyles.sansLabel, fontSize: 11, letterSpacing: 1.4 }, textAlign: "right" }),
    ],
  });
}

export function altitudeBar({
  id,
  bands,
  y = 780,
}: {
  id: string;
  bands: readonly Band[];
  y?: number;
}): AuthorChild[] {
  const segments: readonly { band: Band; x: number; label: string }[] = [
    { band: "low", x: 64, label: "LOW · 0–2 km" },
    { band: "middle", x: 325, label: "MIDDLE · 2–7 km" },
    { band: "high", x: 586, label: "HIGH · 5–13 km" },
  ];
  return segments.flatMap((segment) => {
    const active = bands.includes(segment.band);
    return [
      rect({
        id: `${id}-${segment.band}-bar`,
        frame: [segment.x, y, 250, 8],
        style: { fill: active ? theme.colors.ochre : theme.colors.line, stroke: "none" },
      }),
      text({
        id: `${id}-${segment.band}-label`,
        frame: [segment.x, y + 14, 250, 20],
        text: segment.label,
        textStyle: {
          base: theme.textStyles.sansLabel,
          fontSize: 11,
          letterSpacing: 1.4,
          color: active ? theme.colors.ink : theme.colors.muted,
        },
      }),
    ];
  });
}
