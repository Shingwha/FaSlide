import { rect, Slide, text, type AuthorChild } from "@faslide/sdk";
import theme from "../theme";

export const PAGE = { width: 1280, height: 720, margin: 56, content: 1168 };

export function pageSlide(input: {
  id: string;
  label: string;
  page: string;
  children: readonly AuthorChild[];
  notes: string;
  transition?: "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom";
}): Slide {
  const { id } = input;
  return Slide({
    id,
    transition: input.transition ?? "fade",
    background: theme.colors.ground!,
    notes: input.notes,
    children: [
      text({ id: `${id}-head-label`, frame: [56, 30, 820, 20], text: input.label, style: theme.textStyles.label }),
      text({ id: `${id}-head-page`, frame: [1024, 30, 200, 20], text: input.page, style: theme.textStyles.labelMuted, textAlign: "end" }),
      rect({ id: `${id}-head-rule`, frame: [56, 54, 1168, 1.5], style: { fill: theme.colors.line!, stroke: "none" } }),
      ...input.children,
      rect({ id: `${id}-foot-rule`, frame: [56, 676, 1168, 1.5], style: { fill: theme.colors.line!, stroke: "none" } }),
      text({ id: `${id}-foot-left`, frame: [56, 686, 640, 18], text: "TEMPER — TWELVE NOTES, ONE OCTAVE", style: theme.textStyles.labelMuted }),
      text({ id: `${id}-foot-right`, frame: [744, 686, 480, 18], text: "FASLIDE / VOL. 01", style: theme.textStyles.labelMuted, textAlign: "end" }),
    ],
  });
}
