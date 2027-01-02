import { paragraph, rect, type Slide, text, type AuthorChild } from "@faslide/sdk";
import { paletteSwatches } from "../data/issue";
import { theme } from "../theme";
import { editorialSlide, hRule, vRule } from "../ui/frame";

const COLUMN_ONE = [
  "Meridian Issue 12 is a fictional concept issue, created to show editorial design built with native PowerPoint objects. The magazine, its operators — Nocturne, Borealis Rail, Midnight Mainline, Lumen Sleepers, Vagone Notte — its routes, its survey and every number in this deck are illustrative. They were invented for the story and are not real-world statistics.",
  "Nothing here should be cited as fact. Wherever a figure appears, the caption or source line labels it illustrative.",
  "The five figures are: Fig. 01, a line chart of sleeper passengers, 2015–2026; Fig. 02, a bar chart of the eight busiest routes; Fig. 03, a doughnut chart of survey reasons; Fig. 04, a bubble chart of CO₂ saved against distance; and Fig. 05, a combo chart of routes opened and routes in service.",
];

const COLUMN_TWO = [
  "Every chart is a native, editable PowerPoint chart. Select any chart and choose Edit Data to change the numbers; the typography, palette and layout stay in place.",
  "All artwork — the cover panel, the rail posters, the stars and the rails — is drawn with native vector shapes and paths. No photographs or external images are used. Type is set in Oranienbaum for display and Hedvig Letters Sans for text.",
  "Meridian is published quarterly by nobody in particular. This issue exists as a demonstration: a magazine you can open, edit and re-typeset in PowerPoint.",
];

function paragraphs(copies: readonly string[]) {
  return copies.map((copy, index) =>
    paragraph({
      parts: [copy],
      textStyle: { base: theme.textStyles.body, fontSize: 12.5, lineHeight: 1.62 },
      spaceAfter: index < copies.length - 1 ? 10 : 0,
    }),
  );
}

export function dataDeskSlide(): Slide {
  const swatches: AuthorChild[] = paletteSwatches.flatMap((swatch, index) => {
    const x = 840 + index * 63;
    return [
      rect({ id: `datadesk-swatch-${index}`, frame: [x, 324, 50, 50], style: { fill: swatch.hex, stroke: { color: theme.colors.hairline!, width: 0.75 } } }),
      text({ id: `datadesk-swatch-name-${index}`, frame: [x, 380, 60, 11], text: swatch.name, textStyle: { base: theme.textStyles.label, fontSize: 7.5, letterSpacing: 1.2 } }),
      text({ id: `datadesk-swatch-hex-${index}`, frame: [x, 393, 60, 12], text: swatch.hex, textStyle: { base: theme.textStyles.caption, fontSize: 7.5, letterSpacing: 0.4 } }),
    ];
  });

  return editorialSlide({
    id: "data-desk",
    page: "14",
    section: "THE DATA DESK",
    notes: "Colophon and honesty note: the issue is a fictional concept, every figure is illustrative, and every chart is a native editable PowerPoint chart.",
    children: [
      text({ id: "datadesk-kicker", frame: [64, 72, 500, 14], text: "THE DATA DESK — COLOPHON", textStyle: theme.textStyles.kicker }),
      text({ id: "datadesk-headline", frame: [62, 86, 800, 58], text: "About these figures", textStyle: { base: theme.textStyles.title, fontSize: 50 } }),
      text({
        id: "datadesk-deck",
        frame: [64, 148, 720, 44],
        text: "What is real on these pages, what is invented, and how every chart was made.",
        textStyle: { base: theme.textStyles.deck, fontSize: 15 },
      }),

      text({ id: "datadesk-col-1", frame: [64, 208, 350, 440], text: paragraphs(COLUMN_ONE), textStyle: { base: theme.textStyles.body, fontSize: 12.5, lineHeight: 1.62 } }),
      text({ id: "datadesk-col-2", frame: [438, 208, 350, 440], text: paragraphs(COLUMN_TWO), textStyle: { base: theme.textStyles.body, fontSize: 12.5, lineHeight: 1.62 } }),

      vRule("datadesk-divider", 812, 66, 582, theme.colors.hairline!),

      text({ id: "datadesk-colophon-kicker", frame: [840, 208, 320, 14], text: "COLOPHON", textStyle: theme.textStyles.kicker }),
      text({ id: "datadesk-type-label", frame: [840, 236, 320, 12], text: "TYPE", textStyle: theme.textStyles.label }),
      text({
        id: "datadesk-type-copy",
        frame: [840, 252, 350, 40],
        text: "Oranienbaum — display\nHedvig Letters Sans — text",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.5 },
      }),

      text({ id: "datadesk-palette-label", frame: [840, 306, 320, 12], text: "PALETTE", textStyle: theme.textStyles.label }),
      ...swatches,

      text({ id: "datadesk-next-label", frame: [840, 428, 320, 12], text: "NEXT ISSUE", textStyle: theme.textStyles.label }),
      text({
        id: "datadesk-next-copy",
        frame: [840, 444, 350, 44],
        text: "The Slow City — on sale March 2026. A study of places that ask you to stay longer.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.5 },
      }),

      text({ id: "datadesk-web-label", frame: [840, 504, 320, 12], text: "WEB", textStyle: theme.textStyles.label }),
      text({ id: "datadesk-web-copy", frame: [840, 520, 350, 18], text: "meridian-journal.com", textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5 } }),

      hRule("datadesk-colophon-rule", 840, 558, 376, theme.colors.hairline!),
      text({
        id: "datadesk-colophon-copy",
        frame: [840, 570, 352, 56],
        text: "Printed on paper that does not exist. Set in Oranienbaum and Hedvig Letters Sans. Built with FaSlide as a native PPTX.",
        textStyle: { base: theme.textStyles.caption, fontSize: 10, lineHeight: 1.5 },
      }),
    ],
  });
}
