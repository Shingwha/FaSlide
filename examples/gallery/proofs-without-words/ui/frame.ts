import { equation, paragraph, rect, defineSlide, type Slide, text, type AuthorChild, type TransitionSpec } from "@faslide/sdk";
import theme from "../theme";

export const PAGE = { width: 1200, height: 800, margin: 56, contentWidth: 1088 };
export const PANEL = { x: 56, y: 176, width: 760, height: 480, cell: 40 };
export const COLUMN = { x: 840, width: 316 };

export function bookSlide({
  id,
  label,
  page,
  children,
  notes,
  footerLeft = "A PICTURE YOU CAN CHECK BY MOVING THE PIECES",
  footerRight = "FASLIDE / PROOFS WITHOUT WORDS",
  transition = { effect: "fade" },
}: {
  id: string;
  label: string;
  page: string;
  children: readonly AuthorChild[];
  notes?: string;
  footerLeft?: string;
  footerRight?: string;
  transition?: TransitionSpec;
}): Slide {
  return defineSlide({
    id,
    transition,
    background: theme.colors.background,
    notes,
    children: [
      text({ id: `${id}-header-label`, frame: [56, 30, 700, 20], text: label, textStyle: theme.textStyles.label }),
      text({ id: `${id}-header-page`, frame: [1044, 30, 100, 20], text: page, textStyle: theme.textStyles.sansLabel, textAlign: "right" }),
      rect({ id: `${id}-header-rule`, frame: [56, 58, 1088, 1], style: { fill: theme.colors.line, stroke: "none" } }),
      ...children,
      rect({ id: `${id}-footer-rule`, frame: [56, 724, 1088, 1], style: { fill: theme.colors.line, stroke: "none" } }),
      text({ id: `${id}-footer-left`, frame: [56, 736, 760, 20], text: footerLeft, textStyle: { base: theme.textStyles.sansLabel, fontSize: 11, letterSpacing: 1.4 } }),
      text({ id: `${id}-footer-right`, frame: [844, 736, 300, 20], text: footerRight, textStyle: { base: theme.textStyles.sansLabel, fontSize: 11, letterSpacing: 1.4 }, textAlign: "right" }),
    ],
  });
}

export function graphPanel(id: string): AuthorChild[] {
  const { x, y, width, height, cell } = PANEL;
  const nodes: AuthorChild[] = [
    rect({ id: `${id}-panel`, frame: [x, y, width, height], style: { fill: theme.colors.panel, stroke: { color: theme.colors.line!, width: 1 } } }),
  ];
  for (let column = 1; column * cell < width; column++) {
    nodes.push(rect({ id: `${id}-grid-v-${column}`, frame: [x + column * cell, y + 1, 1, height - 2], style: { fill: theme.colors.grid, stroke: "none" } }));
  }
  for (let row = 1; row * cell < height; row++) {
    nodes.push(rect({ id: `${id}-grid-h-${row}`, frame: [x + 1, y + row * cell, width - 2, 1], style: { fill: theme.colors.grid, stroke: "none" } }));
  }
  return nodes;
}

export function proofSlide({
  id,
  page,
  title,
  subtitle,
  latex,
  exampleLatex,
  idea,
  steps,
  caption,
  diagram,
  notes,
  equationFontSize = 30,
}: {
  id: string;
  page: string;
  title: string;
  subtitle: string;
  latex: string;
  exampleLatex?: string;
  idea: string;
  steps: readonly string[];
  caption: string;
  diagram: readonly AuthorChild[];
  notes: string;
  equationFontSize?: number;
}): Slide {
  return bookSlide({
    id,
    label: `PROOFS WITHOUT WORDS / 无字证明 / PLATE ${page.slice(0, 2)}`,
    page,
    notes,
    children: [
      text({ id: `${id}-title`, frame: [56, 76, 760, 56], text: title, textStyle: theme.textStyles.cjkTitle }),
      text({ id: `${id}-subtitle`, frame: [56, 132, 760, 34], text: subtitle, textStyle: theme.textStyles.latin }),
      ...graphPanel(`${id}-graph`),
      ...diagram,
      text({ id: `${id}-caption`, frame: [56, 666, 760, 26], text: caption, textStyle: theme.textStyles.caption, textAlign: "center" }),

      text({ id: `${id}-identity-label`, frame: [COLUMN.x, 178, COLUMN.width, 18], text: "THE IDENTITY / 恒等式", textStyle: theme.textStyles.labelStrong }),
      equation({ id: `${id}-equation`, frame: [COLUMN.x, 204, COLUMN.width, 80], latex, fontSize: equationFontSize, color: theme.colors.ink, textAlign: "left" }),
      ...(exampleLatex
        ? [equation({ id: `${id}-example`, frame: [COLUMN.x, 288, COLUMN.width, 40], latex: exampleLatex, fontSize: 19, color: theme.colors.muted, textAlign: "left" })]
        : []),
      rect({ id: `${id}-column-rule-a`, frame: [COLUMN.x, 342, COLUMN.width, 1], style: { fill: theme.colors.line, stroke: "none" } }),
      text({ id: `${id}-idea-label`, frame: [COLUMN.x, 356, COLUMN.width, 18], text: "THE PICTURE / 看图", textStyle: theme.textStyles.labelStrong }),
      text({ id: `${id}-idea`, frame: [COLUMN.x, 382, COLUMN.width, 128], text: idea, textStyle: theme.textStyles.cjkBody }),
      text({ id: `${id}-steps-label`, frame: [COLUMN.x, 522, COLUMN.width, 18], text: "HOW TO READ / 怎么读", textStyle: theme.textStyles.labelStrong }),
      text({
        id: `${id}-steps`,
        frame: [COLUMN.x, 546, COLUMN.width, 150],
        text: steps.map((step) => paragraph({ parts: [step], list: { type: "number" }, textStyle: { base: theme.textStyles.cjkSmall, fontSize: 15, lineHeight: 1.6 }, spaceAfter: 4 })),
      }),
    ],
  });
}
