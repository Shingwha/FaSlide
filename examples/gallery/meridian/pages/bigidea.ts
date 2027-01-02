import { type Slide, text, type AuthorChild } from "@faslide/sdk";
import { passengersByYear, routesByYear, sparkYears, under35Share } from "../data/issue";
import { theme } from "../theme";
import { editorialSlide, vRule } from "../ui/frame";
import { sparkBars } from "../ui/marks";

const COLUMNS = [
  {
    index: "01",
    label: "PASSENGERS",
    value: "2.5M",
    copy: "sleeper passengers carried across Europe in 2026 — up 32% on 2024 and the highest total since 2012.",
    values: passengersByYear.values.slice(-6),
  },
  {
    index: "02",
    label: "ROUTES",
    value: "35",
    copy: "night routes in service by December 2026, up from 12 in 2019. Four more are announced for 2027.",
    values: routesByYear.inService.slice(-6),
  },
  {
    index: "03",
    label: "FIRST-TIMERS",
    value: "46%",
    copy: "of first-time sleeper passengers are under 35, according to our survey of 4,200 travellers.",
    values: under35Share,
  },
] as const;

export function bigIdeaSlide(): Slide {
  const columns: AuthorChild[] = COLUMNS.flatMap((column, index) => {
    const x = 64 + index * 400;
    return [
      text({ id: `bigidea-col-kicker-${index}`, frame: [x, 282, 300, 14], text: `${column.index} / ${column.label}`, textStyle: theme.textStyles.kicker }),
      text({ id: `bigidea-col-value-${index}`, frame: [x - 2, 306, 344, 106], text: column.value, textStyle: theme.textStyles.metric }),
      text({ id: `bigidea-col-copy-${index}`, frame: [x, 424, 320, 84], text: column.copy, textStyle: theme.textStyles.body }),
      ...sparkBars({
        id: `bigidea-spark-${index}`,
        x,
        y: 536,
        w: 300,
        h: 66,
        values: column.values,
        labels: sparkYears,
      }),
    ];
  });

  return editorialSlide({
    id: "bigidea",
    page: "05",
    section: "THE BIG IDEA",
    notes: "Three headline numbers, each with a native bar sparkline for 2021–2026. All figures illustrative.",
    children: [
      text({ id: "bigidea-kicker", frame: [64, 72, 500, 14], text: "IN THREE NUMBERS", textStyle: theme.textStyles.kicker }),
      text({
        id: "bigidea-headline",
        frame: [62, 88, 1120, 116],
        text: "A continent rediscovers\nthe long way home",
        textStyle: { base: theme.textStyles.title, fontSize: 50 },
      }),
      text({
        id: "bigidea-deck",
        frame: [64, 204, 760, 24],
        text: "Three numbers that explain why the sleeper car is no longer a nostalgia act.",
        textStyle: { base: theme.textStyles.deck, fontSize: 15 },
      }),

      vRule("bigidea-divider-1", 440, 282, 352, theme.colors.hairline!),
      vRule("bigidea-divider-2", 840, 282, 352, theme.colors.hairline!),
      ...columns,

      text({
        id: "bigidea-source",
        frame: [64, 644, 900, 16],
        text: "ILLUSTRATIVE DATA — MERIDIAN DATA DESK. SPARKLINES COVER 2021–2026; BARS ARE SCALED TO EACH SERIES.",
        textStyle: { base: theme.textStyles.caption, fontSize: 8.5, letterSpacing: 1 },
      }),
    ],
  });
}
