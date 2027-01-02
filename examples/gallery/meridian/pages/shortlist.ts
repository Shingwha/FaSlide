import { type Slide, text, type AuthorChild } from "@faslide/sdk";
import { shortlist } from "../data/issue";
import { theme } from "../theme";
import { routePoster } from "../ui/art";
import { editorialSlide, hRule } from "../ui/frame";

export function shortlistSlide(): Slide {
  const columns: AuthorChild[] = shortlist.flatMap((item, index) => {
    const x = 64 + index * 394;
    return [
      routePoster({ id: `shortlist-poster-${index}`, x, y: 188, variant: item.variant }),
      text({ id: `shortlist-number-${index}`, frame: [x, 404, 58, 38], text: item.number, textStyle: { base: theme.textStyles.subhead, fontSize: 30, color: theme.colors.oxblood! } }),
      text({ id: `shortlist-route-${index}`, frame: [x + 62, 402, 300, 38], text: item.route, textStyle: { base: theme.textStyles.subhead, fontSize: 27 } }),
      text({ id: `shortlist-meta-${index}`, frame: [x, 446, 360, 14], text: item.meta, textStyle: theme.textStyles.label }),
      text({ id: `shortlist-copy-${index}`, frame: [x, 470, 346, 116], text: item.copy, textStyle: { base: theme.textStyles.bodySmall, fontSize: 12, lineHeight: 1.58 } }),
      hRule(`shortlist-rule-${index}`, x, 604, 360, theme.colors.hairline!),
      text({ id: `shortlist-berth-label-${index}`, frame: [x, 616, 90, 12], text: "BEST BERTH", textStyle: { base: theme.textStyles.label, fontSize: 8.5 } }),
      text({ id: `shortlist-berth-${index}`, frame: [x + 96, 613, 264, 18], text: item.berth, textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, color: theme.colors.ink! } }),
    ];
  });

  return editorialSlide({
    id: "shortlist",
    page: "11",
    section: "THE SHORTLIST",
    notes: "Three-route editorial shortlist with native rail-poster artwork in three colourways (dawn, night, riviera).",
    children: [
      text({ id: "shortlist-kicker", frame: [64, 72, 500, 14], text: "THE SHORTLIST — THREE BERTHS", textStyle: theme.textStyles.kicker }),
      text({ id: "shortlist-headline", frame: [62, 86, 1000, 54], text: "Three berths to book before spring", textStyle: { base: theme.textStyles.title, fontSize: 46 } }),
      text({
        id: "shortlist-deck",
        frame: [64, 146, 860, 24],
        text: "Our editors rode fourteen sleepers this winter. These are the three we would book again tomorrow.",
        textStyle: { base: theme.textStyles.deck, fontSize: 15 },
      }),
      ...columns,
    ],
  });
}
