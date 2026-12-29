import { rect, Slide, text, type AuthorChild, type BackgroundInput, type ColorValue } from "@faslide/sdk";
import { theme } from "../theme";

export const PAGE = { w: 1280, h: 720, m: 64, cw: 1152 };
const HEADER = { labelY: 25, ruleY: 47, footerRuleY: 678, footerY: 688 };

export type Tone = "light" | "dark";
export type SlideTransition = "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom";

export function hRule(id: string, x: number, y: number, w: number, color: ColorValue, thickness = 1) {
  return rect({ id, frame: [x, y, w, thickness], style: { fill: color, stroke: "none" } });
}

export function vRule(id: string, x: number, y: number, h: number, color: ColorValue) {
  return rect({ id, frame: [x, y, 1, h], style: { fill: color, stroke: "none" } });
}

export function editorialSlide({
  id,
  page,
  section,
  tone = "light",
  children,
  notes,
  background,
  transition = "fade",
  contentRight = PAGE.m + PAGE.cw,
}: {
  id: string;
  page: string;
  section: string;
  tone?: Tone;
  children: readonly AuthorChild[];
  notes?: string;
  background?: BackgroundInput;
  transition?: SlideTransition;
  contentRight?: number;
}): Slide {
  const dark = tone === "dark";
  const ruleColor: ColorValue = dark ? theme.colors.onDarkLine! : theme.colors.hairline!;
  const labelStyle = dark ? theme.textStyles.labelDark : theme.textStyles.label;
  const sectionStyle = dark ? theme.textStyles.kickerGold : theme.textStyles.kicker;
  const ruleWidth = contentRight - PAGE.m;

  return Slide({
    id,
    transition,
    background: background ?? (dark ? theme.colors.midnight! : theme.colors.paper!),
    notes,
    children: [
      ...children,
      text({ id: `${id}-section`, frame: [PAGE.m, HEADER.labelY, 400, 14], text: section, style: sectionStyle }),
      text({ id: `${id}-brand`, frame: [contentRight - 440, HEADER.labelY, 440, 14], text: "MERIDIAN — ISSUE 12 · WINTER 2026", style: labelStyle, textAlign: "end" }),
      hRule(`${id}-hrule`, PAGE.m, HEADER.ruleY, ruleWidth, ruleColor),
      hRule(`${id}-frule`, PAGE.m, HEADER.footerRuleY, ruleWidth, ruleColor),
      text({ id: `${id}-foot-left`, frame: [PAGE.m, HEADER.footerY, 400, 14], text: "THE NIGHT TRAIN ISSUE", style: labelStyle }),
      text({ id: `${id}-foot-right`, frame: [contentRight - 200, HEADER.footerY, 200, 14], text: `${page} / 14`, style: labelStyle, textAlign: "end" }),
    ],
  });
}
