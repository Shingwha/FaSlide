import { line, defineSlide, type Slide, text, type AuthorChild, type ColorValue } from "@faslide/sdk";
import theme from "../theme";

export function StudyHeader({ id, index, title, page, inverse = false }: { id: string; index: string; title: string; page: string; inverse?: boolean }): AuthorChild[] {
  const fg = inverse ? theme.colors.onDark! : theme.colors.ink!;
  return [
    text({ id: `${id}-header-label`, frame: [72, 42, 560, 14], text: `${index} / ${title.toUpperCase()}`, textStyle: { base: theme.textStyles.label, color: inverse ? theme.colors.onDarkMuted! : theme.colors.muted } }),
    text({ id: `${id}-header-folio`, frame: [1108, 40, 100, 16], text: `${page} / 12`, textStyle: { base: theme.textStyles.folio, color: fg }, textAlign: "right" }),
    line({ id: `${id}-header-rule`, from: [72, 64], to: [1208, 64], style: { stroke: { color: fg, width: 1, opacity: inverse ? 0.2 : 0.1 } } }),
  ];
}

export function StudyFooter({ id, inverse = false }: { id: string; inverse?: boolean }): AuthorChild[] {
  const fg = inverse ? theme.colors.onDarkMuted! : theme.colors.muted;
  return [
    text({ id: `${id}-footer-left`, frame: [72, 686, 220, 12], text: "SHAPE", textStyle: { base: theme.textStyles.mono, color: fg } }),
    text({ id: `${id}-footer-right`, frame: [908, 686, 300, 12], text: "STUDIES IN COLOR & FORM", textStyle: { base: theme.textStyles.mono, color: fg }, textAlign: "right" }),
  ];
}

export function StudySlide({
  id,
  index,
  title,
  page,
  children,
  notes,
  background = theme.colors.background,
  inverse = false,
  showHeader = true,
  showFooter = true,
}: {
  id: string;
  index: string;
  title: string;
  page: string;
  children: AuthorChild[];
  notes?: string;
  background?: ColorValue;
  inverse?: boolean;
  showHeader?: boolean;
  showFooter?: boolean;
}): Slide {
  return defineSlide({
    id,
    transition: { effect: "fade" },
    background,
    notes,
    children: [
      ...(showHeader ? StudyHeader({ id, index, title, page, inverse }) : []),
      ...children,
      ...(showFooter ? StudyFooter({ id, inverse }) : []),
    ],
  });
}
