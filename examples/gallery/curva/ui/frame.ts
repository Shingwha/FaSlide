import { paragraph, rect, defineSlide, type Slide, span, text, type AuthorChild, type BackgroundInput } from "@faslide/sdk";
import theme from "../theme";

export const PAGE = { width: 1200, height: 800, margin: 56, contentWidth: 1088 };
export const HEADER = { labelY: 30, ruleY: 56, footerRuleY: 744, footerY: 754 };
export const PLATE = { x: 56, y: 150, width: 1088, height: 572 };
export const MASTHEAD = "CURVA — A FIELD ATLAS OF DRAWN CURVES";
export const FOOTER_LEFT = "DRAWN IN TYPESCRIPT / NATIVE POWERPOINT SHAPES & PATHS";

export type SlideTone = "light" | "night";

export interface PlateSlideOptions {
  id: string;
  page: string;
  children: readonly AuthorChild[];
  fig?: string;
  title?: string;
  cnTitle?: string;
  phrase?: string;
  tone?: SlideTone;
  background?: BackgroundInput;
  notes?: string;
  headerLabel?: string;
  footerLeft?: string;
  footerRight?: string;
}

export function plateSlide({
  id,
  page,
  children,
  fig,
  title,
  cnTitle,
  phrase,
  tone = "light",
  background,
  notes,
  headerLabel = MASTHEAD,
  footerLeft = FOOTER_LEFT,
  footerRight = "FASLIDE — CURVA",
}: PlateSlideOptions): Slide {
  const light = tone === "light";
  const headerStyle = light ? theme.textStyles.label : theme.textStyles.labelOnNight;
  const footerStyle = light ? theme.textStyles.footer : theme.textStyles.footerOnNight;
  const fg = light ? theme.colors.muted! : theme.colors.mutedOnNight!;
  const rule = light ? theme.colors.line! : theme.colors.nightLine!;

  const titleRow: AuthorChild[] = [];
  if (title) {
    titleRow.push(
      text({ id: `${id}-fig`, frame: [PAGE.margin, 80, 40, 18], text: fig ?? "", textStyle: light ? theme.textStyles.figLabel : theme.textStyles.figLabelOnNight }),
      text({ id: `${id}-title`, frame: [92, 66, 680, 52], text: title, textStyle: light ? theme.textStyles.plateTitle : theme.textStyles.plateTitleOnNight }),
    );
    if (cnTitle) {
      const parts = [span(cnTitle, { color: light ? theme.colors.ink! : theme.colors.lightOnNight!, fontWeight: "bold" })];
      if (phrase) parts.push(span(`  ${phrase}`, { color: fg }));
      titleRow.push(text({
        id: `${id}-subtitle`,
        frame: [94, 120, 1040, 22],
        text: [paragraph({ parts })],
        textStyle: light ? theme.textStyles.subtitle : theme.textStyles.subtitleOnNight,
      }));
    }
  }

  return defineSlide({
    id,
    transition: { effect: "fade" },
    background: background ?? (tone === "night" ? theme.colors.night : theme.colors.ground),
    notes,
    children: [
      ...children,
      ...titleRow,
      text({ id: `${id}-header-label`, frame: [PAGE.margin, HEADER.labelY, 800, 16], text: headerLabel, textStyle: { base: headerStyle, color: fg } }),
      text({ id: `${id}-header-page`, frame: [1044, HEADER.labelY, 100, 16], text: page, textStyle: { base: headerStyle, color: fg }, textAlign: "right" }),
      rect({ id: `${id}-header-rule`, frame: [PAGE.margin, HEADER.ruleY, PAGE.contentWidth, 1], style: { fill: rule, stroke: "none" } }),
      rect({ id: `${id}-footer-rule`, frame: [PAGE.margin, HEADER.footerRuleY, PAGE.contentWidth, 1], style: { fill: rule, stroke: "none" } }),
      text({ id: `${id}-footer-left`, frame: [PAGE.margin, HEADER.footerY, 760, 16], text: footerLeft, textStyle: { base: footerStyle, color: fg } }),
      text({ id: `${id}-footer-right`, frame: [844, HEADER.footerY, 300, 16], text: footerRight, textStyle: { base: footerStyle, color: fg }, textAlign: "right" }),
    ],
  });
}
