import type { ConfettiCard } from "../ui/card";

export const FIRST_CARD: ConfettiCard = {
  id: "confetti-2026",
  cardNo: 1,
  year: "2026",
  mode: "dissolve",
  headlineTail: "散场。",
  subline: "THE OLD YEAR, TORN INTO CONFETTI.",
  caption: "把旧的一年，拆成彩纸。",
  seed: 20261231,
  notes: [
    "CONFETTI YEAR — card 01 / 02, 2026, 散场。",
    "The numeral 2026 is a jittered halftone of native PowerPoint ellipses sampled inside the glyph outlines of Hedvig Letters Sans.",
    "Toward the right, dots leave the glyph and turn into coral, cobalt and amber confetti that blows off the right edge of the card.",
    "The next card, 2027, is assembled from the same confetti entering from the left.",
  ].join("\n"),
};

export const SECOND_CARD: ConfettiCard = {
  id: "confetti-2027",
  cardNo: 2,
  year: "2027",
  mode: "assemble",
  headlineTail: "登场。",
  subline: "THE NEW YEAR, MADE OF CONFETTI.",
  caption: "再用这些彩纸，拼成新的一年。",
  seed: 20270101,
  notes: [
    "CONFETTI YEAR — card 02 / 02, 2027, 登场。",
    "The numeral 2027 is made entirely of coral, cobalt and amber confetti dots, gathered from a stream entering at the left edge.",
    "The left side is still assembling while the right side has settled into the glyph shapes of Hedvig Letters Sans.",
    "Read with card 01: the old year is torn into the confetti that makes the new year.",
  ].join("\n"),
};
