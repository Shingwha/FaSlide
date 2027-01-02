import { ellipse, group, rect, roundRect, defineSlide, type Slide, text, type AuthorChild, type AuthorNode } from "@faslide/sdk";
import theme from "../theme";

export const PAGE = { width: 1200, height: 1200, margin: 64, content: 1072 };
export const STRIP = { x: 64, y: 920, width: 1072, height: 216 };

export interface RevealAnswer {
  title: string;
  body: string;
  proof: AuthorChild;
}

export function revealStrip(id: string, answer: RevealAnswer): AuthorNode[] {
  const answerGroup = group({
    id: `${id}-answer`,
    frame: [STRIP.x, STRIP.y, STRIP.width, STRIP.height],
    animation: { effect: "fade", start: "onClick", duration: 420 },
    children: [
      roundRect({ id: `${id}-answer-bg`, frame: [0, 0, STRIP.width, STRIP.height], style: { fill: theme.colors.white!, stroke: { color: theme.colors.ink!, width: 2.5 }, borderRadius: 14 } }),
      ellipse({
        id: `${id}-answer-badge`,
        frame: [30, 56, 104, 104],
        style: { fill: theme.colors.red!, stroke: "none" },
        textFrame: { text: "?", textStyle: { base: theme.textStyles.num, fontSize: 66, color: theme.colors.paper! }, textAlign: "center", verticalAnchor: "middle" },
      }),
      text({ id: `${id}-answer-label`, frame: [158, 22, 320, 18], text: "THE TRICK / 机关", textStyle: theme.textStyles.labelRed }),
      text({ id: `${id}-answer-title`, frame: [158, 46, 348, 36], text: answer.title, textStyle: theme.textStyles.answerTitle }),
      text({ id: `${id}-answer-body`, frame: [158, 90, 348, 114], text: answer.body, textStyle: { ...theme.textStyles.answerBody, fontSize: 14.2, lineHeight: 1.55 } }),
      rect({ id: `${id}-answer-divider`, frame: [518, 30, 2, 156], style: { fill: theme.colors.line!, stroke: "none" } }),
      group({ id: `${id}-proof`, frame: [540, 30, 504, 156], children: answer.proof }),
    ],
  });
  return [answerGroup];
}

export function plateSlide(input: {
  id: string;
  no: string;
  page: string;
  titleZh: string;
  titleEn: string;
  question: string;
  tag: string;
  children: readonly AuthorChild[];
  answer: RevealAnswer;
  notes: string;
}): Slide {
  const { id } = input;
  return defineSlide({
    id,
    transition: { effect: "fade" },
    background: theme.colors.paper!,
    notes: input.notes,
    children: [
      text({ id: `${id}-head-label`, frame: [64, 38, 760, 20], text: `ILLUSION / PLATE ${input.no}`, textStyle: theme.textStyles.labelCjk }),
      text({ id: `${id}-head-page`, frame: [936, 38, 200, 20], text: input.page, textStyle: theme.textStyles.labelMuted, textAlign: "right" }),
      rect({ id: `${id}-head-rule`, frame: [64, 68, 1072, 2], style: { fill: theme.colors.ink!, stroke: "none" } }),
      text({ id: `${id}-title`, frame: [64, 86, 740, 56], text: input.titleZh, textStyle: theme.textStyles.plateCjk }),
      text({ id: `${id}-latin`, frame: [64, 144, 740, 38], text: input.titleEn, textStyle: theme.textStyles.plateLatin }),
      text({ id: `${id}-question`, frame: [64, 190, 740, 24], text: input.question, textStyle: { base: theme.textStyles.small, fontSize: 15 } }),
      roundRect({
        id: `${id}-tag`,
        frame: [826, 92, 310, 34],
        style: { fill: "none", stroke: { color: theme.colors.ink!, width: 1.5 }, borderRadius: 999 },
        textFrame: { text: input.tag, textStyle: { base: theme.textStyles.labelCjk, fontSize: 11.5 }, textAlign: "center", verticalAnchor: "middle" },
      }),
      ...input.children,
      ...revealStrip(id, input.answer),
    ],
  });
}

export type { AuthorChild };
