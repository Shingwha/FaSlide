import { rect, Slide, text, type AuthorChild } from "@faslide/sdk";
import theme from "../theme";

export const PAGE = { width: 1080, height: 1080, margin: 64, contentWidth: 952 };

export function footerNodes(id: string, dark = false): AuthorChild[] {
  return [
    rect({ id: `${id}-footer-rule`, frame: [64, 1010, 952, 1], style: { fill: dark ? theme.colors.darkLine : theme.colors.line, stroke: "none" } }),
    text({
      id: `${id}-footer-left`,
      frame: [64, 1022, 700, 18],
      text: "SHAPE SYSTEM · 0 IMAGES · 100% NATIVE SHAPES",
      style: { base: theme.textStyles.label, fontSize: 11, color: dark ? theme.colors.lightMuted : theme.colors.muted },
    }),
    text({
      id: `${id}-footer-right`,
      frame: [760, 1022, 256, 18],
      text: "FASLIDE / 2026",
      style: { base: theme.textStyles.label, fontSize: 11, color: dark ? theme.colors.lightMuted : theme.colors.muted },
      textAlign: "end",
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
  transition = "fade",
}: {
  id: string;
  index: string;
  kicker: string;
  title: string;
  subtitle: string;
  children: readonly AuthorChild[];
  notes: string;
  transition?: "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom";
}): Slide {
  return Slide({
    id,
    transition,
    background: theme.colors.background,
    notes,
    children: [
      text({ id: `${id}-kicker`, frame: [64, 46, 760, 18], text: kicker, style: theme.textStyles.labelStrong }),
      text({ id: `${id}-index`, frame: [916, 46, 100, 18], text: `${index} / 12`, style: theme.textStyles.label, textAlign: "end" }),
      text({ id: `${id}-title`, frame: [64, 74, 952, 62], text: title, style: theme.textStyles.title }),
      text({ id: `${id}-subtitle`, frame: [64, 144, 952, 32], text: subtitle, style: { base: theme.textStyles.body, fontSize: 18, color: theme.colors.muted } }),
      ...children,
      ...footerNodes(id),
    ],
  });
}
