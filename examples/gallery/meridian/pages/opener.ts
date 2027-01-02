import { type Slide, text } from "@faslide/sdk";
import { theme } from "../theme";
import { featurePanel } from "../ui/art";
import { editorialSlide, hRule } from "../ui/frame";

export function openerSlide(): Slide {
  return editorialSlide({
    id: "opener",
    page: "04",
    section: "COVER STORY",
    tone: "dark",
    contentRight: 636,
    notes: "Feature opener in midnight blue with the cover-story title, standfirst and byline; right panel echoes the cover artwork.",
    children: [
      featurePanel({ id: "opener-art", x: 700, y: 0, w: 580, h: 720 }),

      text({ id: "opener-kicker", frame: [64, 92, 560, 14], text: "COVER STORY — THE NIGHT TRAIN ISSUE", textStyle: theme.textStyles.kickerGold }),
      text({
        id: "opener-title",
        frame: [62, 116, 610, 172],
        text: "The Night Train\nRenaissance",
        textStyle: { base: theme.textStyles.displayDark, fontSize: 76 },
      }),
      text({
        id: "opener-deck",
        frame: [64, 314, 540, 92],
        text: "Europe fell out of love with the sleeper car once. A new generation of night trains — and a new generation of travellers — are bringing it back. A special report on the revival of the long way home.",
        textStyle: { base: theme.textStyles.deckDark, fontSize: 16.5 },
      }),

      hRule("opener-byline-rule", 64, 436, 540, theme.colors.onDarkLine!),
      text({ id: "opener-byline", frame: [64, 450, 560, 14], text: "WORDS BY JONAS LINDQVIST", textStyle: theme.textStyles.labelDark }),
      text({ id: "opener-credit", frame: [64, 468, 560, 14], text: "ILLUSTRATION BY THE MERIDIAN STUDIO · DATA BY THE DATA DESK", textStyle: theme.textStyles.labelDark }),

      text({
        id: "opener-footer-kicker",
        frame: [64, 612, 580, 14],
        text: "THE REVIVAL · THE GREEN CASE · THE SHORTLIST · THE TIMETABLE",
        textStyle: theme.textStyles.kickerGold,
      }),
    ],
  });
}
