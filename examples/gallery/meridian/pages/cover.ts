import { paragraph, defineSlide, type Slide, span, text } from "@faslide/sdk";
import { ISSUE } from "../data/issue";
import { theme } from "../theme";
import { barcode, coverPanel } from "../ui/art";
import { hRule } from "../ui/frame";

const COVER_LINES = [
  { page: "09", title: "The green case for slow travel", caption: "Every 100 km by sleeper saves about 7 kg of CO₂." },
  { page: "11", title: "Three berths to book before spring", caption: "Vienna, Stockholm, Nice: our shortlist." },
  { page: "12", title: "The timetable, reborn", caption: "Six sleepers worth the detour." },
] as const;

export function coverSlide(): Slide {
  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.paper!,
    notes: "Cover — MERIDIAN Issue 12, The Night Train Issue. All artwork is native vector; all figures in this issue are illustrative.",
    children: [
      coverPanel({ id: "cover-art", x: 700, y: 0, w: 580, h: 720 }),
      text({
        id: "cover-panel-caption",
        frame: [700, 664, 580, 14],
        text: "NOCTURNE — DEPART AT DUSK. ARRIVE AT DAWN.",
        textStyle: theme.textStyles.kickerGold,
        textAlign: "center",
      }),

      text({ id: "cover-masthead", frame: [60, 34, 630, 112], text: "MERIDIAN", textStyle: theme.textStyles.masthead }),
      hRule("cover-masthead-rule", 64, 150, 588, theme.colors.ink!, 2),
      text({ id: "cover-tagline", frame: [64, 160, 340, 14], text: "THE TRAVEL & DESIGN QUARTERLY", textStyle: theme.textStyles.label }),
      text({ id: "cover-issue", frame: [352, 160, 300, 14], text: "ISSUE 12 · WINTER 2026", textStyle: theme.textStyles.label, textAlign: "right" }),

      text({ id: "cover-kicker", frame: [64, 204, 560, 14], text: "COVER STORY — THE NIGHT TRAIN ISSUE", textStyle: theme.textStyles.kicker }),
      text({
        id: "cover-title",
        frame: [62, 224, 610, 140],
        text: "The Night Train\nRenaissance",
        textStyle: { base: theme.textStyles.display, fontSize: 64 },
      }),
      text({
        id: "cover-deck",
        frame: [64, 374, 566, 62],
        text: "Europe fell out of love with the sleeper car once. A new generation of night trains — and of travellers — is bringing it back.",
        textStyle: { base: theme.textStyles.deck, fontSize: 14.5 },
      }),

      ...COVER_LINES.flatMap((item, index) => {
        const y = 462 + index * 58;
        return [
          hRule(`cover-line-rule-${index}`, 64, y, 588, theme.colors.hairline!),
          text({
            id: `cover-line-title-${index}`,
            frame: [64, y + 9, 588, 24],
            text: [
              paragraph({
                parts: [
                  span(item.page, { fontFamily: theme.fonts.heading, fontSize: 17, color: theme.colors.oxblood! }),
                  span(`  ${item.title}`, { fontSize: 13, color: theme.colors.ink! }),
                ],
              }),
            ],
            textStyle: { base: theme.textStyles.body, lineHeight: 1.3 },
          }),
          text({ id: `cover-line-cap-${index}`, frame: [64, y + 33, 588, 16], text: item.caption, textStyle: { base: theme.textStyles.caption, fontSize: 10.5 } }),
        ];
      }),

      hRule("cover-bottom-rule", 64, 644, 588, theme.colors.ink!, 1.2),
      text({ id: "cover-price", frame: [64, 654, 320, 14], text: `${ISSUE.price} · ${ISSUE.url}`, textStyle: theme.textStyles.label }),
      text({ id: "cover-total", frame: [452, 654, 200, 14], text: "14 PAGES · 5 CHARTS", textStyle: theme.textStyles.label, textAlign: "right" }),
      ...barcode({ id: "cover-barcode", x: 64, y: 684, w: 110, h: 18 }),
      text({
        id: "cover-barcode-digits",
        frame: [186, 688, 200, 12],
        text: "9 771234 560012",
        textStyle: { base: theme.textStyles.caption, fontSize: 8.5, letterSpacing: 1.2 },
      }),
      text({
        id: "cover-credit",
        frame: [420, 688, 232, 12],
        text: "ILLUSTRATION: MERIDIAN STUDIO",
        textStyle: { base: theme.textStyles.caption, fontSize: 7.5, letterSpacing: 1.2 },
        textAlign: "right",
      }),
    ],
  });
}
