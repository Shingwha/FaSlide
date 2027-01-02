import { rect, defineSlide, type Slide, text, type AuthorChild, type TransitionSpec } from "@faslide/sdk";
import theme from "../theme";

export const PAGE = { width: 1080, height: 1080, margin: 64, contentWidth: 952 };

export function footerNodes(id: string, dark = false): AuthorChild[] {
  return [
    rect({ id: `${id}-footer-rule`, frame: [64, 1010, 952, 1], style: { fill: dark ? theme.colors.darkLine : theme.colors.line, stroke: "none" } }),
    text({
      id: `${id}-footer-left`,
      frame: [64, 1022, 700, 18],
      text: "SHAPE SYSTEM · 0 IMAGES · 100% NATIVE SHAPES",
      textStyle: { base: theme.textStyles.label, fontSize: 11, color: dark ? theme.colors.lightMuted : theme.colors.muted },
    }),
    text({
      id: `${id}-footer-right`,
      frame: [760, 1022, 256, 18],
      text: "FASLIDE / 2026",
      textStyle: { base: theme.textStyles.label, fontSize: 11, color: dark ? theme.colors.lightMuted : theme.colors.muted },
      textAlign: "right",
    }),
  ];
}

export function shotSlide({
  id,
  index,
  kicker,
  title,
  subtitle,
  children,
  notes,
  transition = { effect: "fade" },
}: {
  id: string;
  index: string;
  kicker: string;
  title: string;
  subtitle: string;
  children: readonly AuthorChild[];
  notes: string;
  transition?: TransitionSpec;
}): Slide {
  return defineSlide({
    id,
    transition,
    background: theme.colors.background,
    notes,
    children: [
      text({ id: `${id}-kicker`, frame: [64, 46, 760, 18], text: kicker, textStyle: theme.textStyles.labelStrong }),
      text({ id: `${id}-index`, frame: [916, 46, 100, 18], text: `${index} / 12`, textStyle: theme.textStyles.label, textAlign: "right" }),
      text({ id: `${id}-title`, frame: [64, 74, 952, 62], text: title, textStyle: theme.textStyles.title }),
      text({ id: `${id}-subtitle`, frame: [64, 144, 952, 32], text: subtitle, textStyle: { base: theme.textStyles.body, fontSize: 18, color: theme.colors.muted } }),
      ...children,
      ...footerNodes(id),
    ],
  });
}
