import { chart, type Slide, text, type AuthorChild, type AuthorNode } from "@faslide/sdk";
import { bubbleRoutes, busyRoutes, passengersByYear, routesByYear, survey } from "../data/issue";
import { theme } from "../theme";
import { editorialSlide, hRule, vRule } from "../ui/frame";

interface FigureSlideOptions {
  id: string;
  page: string;
  fig: string;
  headline: string;
  deck: string;
  chartNode: AuthorNode;
  caption: string;
  sideKicker: string;
  side: readonly AuthorChild[];
  dividerX?: number;
  sideX?: number;
  sideW?: number;
  deckW?: number;
  deckH?: number;
  notes?: string;
}

function figureSlide(options: FigureSlideOptions): Slide {
  const { id, page, fig, headline, deck, chartNode, caption, sideKicker, side, dividerX = 852, sideX = 880, sideW = 336, deckW = 750, deckH = 48, notes } = options;
  return editorialSlide({
    id,
    page,
    section: "THE DATA DESK",
    notes,
    children: [
      text({ id: `${id}-kicker`, frame: [64, 72, 700, 14], text: fig, textStyle: theme.textStyles.kicker }),
      text({ id: `${id}-headline`, frame: [62, 86, 770, 92], text: headline, textStyle: { base: theme.textStyles.title, fontSize: 42 } }),
      text({ id: `${id}-deck`, frame: [64, 184, deckW, deckH], text: deck, textStyle: { base: theme.textStyles.deck, fontSize: 14 } }),
      chartNode,
      text({
        id: `${id}-caption`,
        frame: [64, 640, 770, 30],
        text: caption,
        textStyle: { base: theme.textStyles.caption, fontSize: 9, letterSpacing: 0.8, lineHeight: 1.45 },
      }),
      vRule(`${id}-divider`, dividerX, 66, 582, theme.colors.hairline!),
      text({ id: `${id}-side-kicker`, frame: [sideX, 72, sideW, 14], text: sideKicker, textStyle: theme.textStyles.kicker }),
      ...side,
    ],
  });
}

function sideBlock({
  id,
  x = 880,
  y,
  title,
  copy,
  width = 336,
  titleSize = 28,
}: {
  id: string;
  x?: number;
  y: number;
  title: string;
  copy: string;
  width?: number;
  titleSize?: number;
}): AuthorChild[] {
  return [
    text({ id: `${id}-title`, frame: [x, y, width, titleSize + 8], text: title, textStyle: { base: theme.textStyles.subhead, fontSize: titleSize, color: theme.colors.oxblood! } }),
    text({ id: `${id}-copy`, frame: [x, y + titleSize + 10, width - 12, 76], text: copy, textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.55 } }),
  ];
}

export function revivalSlide(): Slide {
  return figureSlide({
    id: "fig-revival",
    page: "06",
    fig: "FIG. 01 — THE REVIVAL",
    headline: "Twelve years that brought\nthe sleeper back",
    deck: "Passenger numbers fell for five straight years, collapsed in 2020, and have more than tripled since.",
    chartNode: chart({
      frame: [64, 232, 760, 396],
      type: "line",
      categories: passengersByYear.years,
      series: [{ name: "Passengers (millions)", values: passengersByYear.values, color: theme.colors.oxblood! }],
      showLegend: false,
      showDataLabels: true,
      yAxis: { min: 0, max: 3, numberFormat: "number" },
      style: {
        base: theme.chartStyles.editorial,
        dataLabels: { showValue: true, position: "t", numberFormat: "number" },
        series: { lineWidth: 2.75, dasharray: "none", marker: { symbol: "circle", size: 6 } },
        label: { fontFamily: theme.fonts.body, fontSize: 10, color: theme.colors.oxblood! },
        axis: { fontFamily: theme.fonts.body, fontSize: 10.5, color: theme.colors.muted! },
      },
    }),
    caption: "FIG. 01 — SLEEPER PASSENGERS IN EUROPE, MILLIONS, 2015–2026. DATA: MERIDIAN DATA DESK (ILLUSTRATIVE).",
    sideKicker: "THE ARC",
    side: [
      ...sideBlock({ id: "revival-note-2019", y: 92, title: "2019", copy: "The last timetable. Twelve routes remain after a decade of closures, carrying 1.5 million passengers." }),
      ...sideBlock({ id: "revival-note-2020", y: 198, title: "2020", copy: "The pandemic year. Services fall to 0.7 million passengers and the network shrinks to 11 routes." }),
      ...sideBlock({ id: "revival-note-2026", y: 304, title: "2026", copy: "2.5 million passengers, the highest since 2012 and a 32% rise on 2024." }),
      hRule("revival-side-rule", 880, 428, 336, theme.colors.hairline!),
      text({
        id: "revival-side-close",
        frame: [880, 440, 330, 76],
        text: "The 2020 trough is the hinge of the story: passenger numbers fell by more than half, and the rebuild since has rested on newer carriages and simpler timetables.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.55 },
      }),
    ],
    notes: "Fig. 01 — native line chart of sleeper passengers, 2015–2026. Edit Data in PowerPoint to change the numbers.",
  });
}

export function corridorsSlide(): Slide {
  return figureSlide({
    id: "fig-corridors",
    page: "07",
    fig: "FIG. 02 — THE CORRIDORS",
    headline: "Where the sleepers run",
    deck: "Eight routes carry more than a third of all sleeper passengers in Europe.",
    chartNode: chart({
      frame: [64, 228, 760, 400],
      type: "bar",
      categories: busyRoutes.map((route) => route.route),
      series: [{ name: "Passengers (thousands)", values: busyRoutes.map((route) => route.passengers), color: theme.colors.oxblood! }],
      showLegend: false,
      showDataLabels: true,
      style: {
        base: theme.chartStyles.editorial,
        dataLabels: { showValue: true, position: "outEnd", numberFormat: "integer" },
        series: { gapWidth: 44 },
        label: { fontFamily: theme.fonts.body, fontSize: 10.5, color: theme.colors.inkSoft! },
        axis: { fontFamily: theme.fonts.body, fontSize: 10.5, color: theme.colors.inkSoft! },
      },
    }),
    caption: "FIG. 02 — BUSIEST SLEEPER ROUTES, THOUSANDS OF PASSENGERS, 2026. DATA: MERIDIAN DATA DESK (ILLUSTRATIVE).",
    sideKicker: "THE SHORT VERSION",
    side: [
      ...sideBlock({ id: "corridors-stat", y: 92, title: "312K", copy: "passengers on the Vienna – Venice route in 2026, the busiest sleeper service in Europe.", titleSize: 44 }),
      hRule("corridors-side-rule", 880, 210, 336, theme.colors.hairline!),
      text({
        id: "corridors-side-1",
        frame: [880, 224, 330, 64],
        text: "The top eight routes are all 1,500 km or less: short enough to sleep through, long enough to skip a flight.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.55 },
      }),
      text({
        id: "corridors-side-2",
        frame: [880, 296, 330, 64],
        text: "68% of berths on these eight routes sell out on Friday evenings, according to operator booking data.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.55 },
      }),
      text({
        id: "corridors-side-3",
        frame: [880, 368, 330, 64],
        text: "Notice the spread: the busiest routes are not the longest ones. Frequency and a civilised departure time matter more than distance.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.55 },
      }),
      hRule("corridors-side-rule-2", 880, 452, 336, theme.colors.hairline!),
      text({ id: "corridors-side-label", frame: [880, 464, 300, 14], text: "DID YOU KNOW", textStyle: theme.textStyles.kickerMuted }),
      text({
        id: "corridors-side-close",
        frame: [880, 482, 330, 70],
        text: "Every route in the top eight departs between 17:40 and 22:10 — late enough for dinner, early enough for a full night's sleep.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.55 },
      }),
    ],
    notes: "Fig. 02 — native horizontal bar chart of the eight busiest routes. Categories are plotted ascending so the busiest sits at the top.",
  });
}

export function travellerSlide(): Slide {
  return figureSlide({
    id: "fig-traveller",
    page: "08",
    fig: "FIG. 03 — THE TRAVELLER",
    headline: "Four reasons to sleep on a train",
    deck: "We asked 4,200 sleeper passengers why they chose the berth over the boarding gate. Climate came first — but not by as much as you might think.",
    chartNode: chart({
      frame: [64, 250, 540, 384],
      type: "doughnut",
      categories: survey.map((item) => item.label),
      series: [{ name: "Share of respondents", values: survey.map((item) => item.share) }],
      pointColors: survey.map((item) => theme.colors[item.token]!),
      showLegend: true,
      legendPosition: "bottom",
      showDataLabels: true,
      style: {
        base: theme.chartStyles.editorial,
        dataLabels: { showValue: false, showPercent: true, showCategoryName: false, showSeriesName: false, numberFormat: "percent" },
        label: { fontFamily: theme.fonts.body, fontSize: 15, color: theme.colors.surface! },
        legend: { fontFamily: theme.fonts.body, fontSize: 10.5, color: theme.colors.inkSoft! },
        series: { gapWidth: 0 },
      },
    }),
    caption: "FIG. 03 — MAIN REASON FOR CHOOSING THE SLEEPER, SHARE OF 4,200 RESPONDENTS. DATA: MERIDIAN DATA DESK (ILLUSTRATIVE).",
    sideKicker: "IN THEIR WORDS",
    dividerX: 628,
    sideX: 660,
    sideW: 556,
    deckW: 540,
    deckH: 68,
    side: [
      text({
        id: "traveller-quote",
        frame: [658, 100, 560, 170],
        text: "“I don't want to arrive faster. I want to arrive differently.”",
        textStyle: { base: theme.textStyles.quote, fontSize: 44 },
      }),
      hRule("traveller-quote-rule", 660, 286, 556, theme.colors.hairline!),
      text({ id: "traveller-quote-attr", frame: [660, 298, 540, 14], text: "MARTA K. — VIENNA – VENICE, BERTH 12", textStyle: theme.textStyles.label }),
      text({
        id: "traveller-note-1",
        frame: [660, 340, 520, 56],
        text: "One in three passengers names romance or cost as the single biggest reason for choosing the sleeper.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 12, lineHeight: 1.55 },
      }),
      text({
        id: "traveller-note-2",
        frame: [660, 404, 520, 56],
        text: "Under-35s now make up 46% of first-time sleeper passengers, up from 31% in 2021.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 12, lineHeight: 1.55 },
      }),
      hRule("traveller-note-rule", 660, 478, 556, theme.colors.hairline!),
      text({
        id: "traveller-note-3",
        frame: [660, 490, 520, 80],
        text: "Climate is the headline, but the sleeper's real advantage is that it solves two problems at once: it moves you, and it puts you to bed.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 12, lineHeight: 1.55 },
      }),
    ],
    notes: "Fig. 03 — native doughnut chart of survey reasons, with centred percentage labels and a serif pull quote.",
  });
}

export function greenCaseSlide(): Slide {
  return figureSlide({
    id: "fig-green",
    page: "09",
    fig: "FIG. 04 — THE GREEN CASE",
    headline: "The longer the journey,\nthe bigger the saving",
    deck: "Against flying the same route, a sleeper berth saves about 7 kg of CO₂ per passenger for every 100 km.",
    chartNode: chart({
      frame: [64, 236, 772, 396],
      type: "bubble",
      series: bubbleRoutes.map((route) => ({
        name: route.route,
        xValues: [route.distanceKm],
        values: [route.co2SavedKg],
        sizeValues: [route.passengersK],
        color: theme.colors[route.token]!,
      })),
      showLegend: true,
      legendPosition: "right",
      showDataLabels: false,
      yAxis: { min: 0, max: 120, numberFormat: "integer" },
      style: {
        base: theme.chartStyles.editorial,
        legend: { fontFamily: theme.fonts.body, fontSize: 10, color: theme.colors.inkSoft! },
        axis: { fontFamily: theme.fonts.body, fontSize: 10, color: theme.colors.muted! },
        series: { marker: { symbol: "circle", size: 8 } },
      },
    }),
    caption: "FIG. 04 — CO₂ SAVED PER PASSENGER VS ROUTE DISTANCE; BUBBLE AREA = ANNUAL PASSENGERS (THOUSANDS). DATA: MERIDIAN DATA DESK (ILLUSTRATIVE).",
    sideKicker: "HOW TO READ IT",
    side: [
      ...sideBlock({ id: "green-x", y: 92, title: "Distance", copy: "Horizontal axis: route length in kilometres.", titleSize: 22 }),
      ...sideBlock({ id: "green-y", y: 176, title: "Saving", copy: "Vertical axis: CO₂ saved per passenger against flying the same route, in kilograms.", titleSize: 22 }),
      ...sideBlock({ id: "green-bubble", y: 270, title: "Volume", copy: "Bubble area: annual passengers on the route, in thousands.", titleSize: 22 }),
      hRule("green-side-rule", 880, 362, 336, theme.colors.hairline!),
      text({
        id: "green-side-close",
        frame: [880, 374, 330, 92],
        text: "The line to remember: roughly 7 kg of CO₂ saved for every 100 km. The longer the journey, the stronger the case for the sleeper.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.55 },
      }),
      text({
        id: "green-side-highlight",
        frame: [880, 482, 330, 76],
        text: "Paris – Nice: 1,360 km, 97 kg saved, 286,000 passengers a year. Stockholm – Berlin: 1,500 km, 107 kg saved.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.55, color: theme.colors.oxblood! },
      }),
    ],
    notes: "Fig. 04 — native bubble chart: distance vs CO₂ saved, bubble size = passengers. One series per route so each bubble carries its own legend colour.",
  });
}

export function buildOutSlide(): Slide {
  return figureSlide({
    id: "fig-buildout",
    page: "10",
    fig: "FIG. 05 — THE BUILD-OUT",
    headline: "From a handful of lines\nto a network again",
    deck: "New routes opened each year (columns) and the total in service at year end (line), 2019–2026.",
    chartNode: chart({
      frame: [64, 236, 772, 396],
      type: "combo",
      categories: routesByYear.years,
      series: [
        { name: "New routes opened", type: "column", values: routesByYear.opened, color: theme.colors.gold! },
        { name: "Routes in service", type: "line", values: routesByYear.inService, color: theme.colors.oxblood! },
      ],
      showLegend: true,
      legendPosition: "top",
      showDataLabels: true,
      yAxis: { min: 0, max: 40, numberFormat: "integer" },
      style: {
        base: theme.chartStyles.editorial,
        dataLabels: { showValue: true, numberFormat: "integer" },
        series: { gapWidth: 62, lineWidth: 2.75, marker: { symbol: "circle", size: 6 } },
        label: { fontFamily: theme.fonts.body, fontSize: 10, color: theme.colors.inkSoft! },
        axis: { fontFamily: theme.fonts.body, fontSize: 10.5, color: theme.colors.muted! },
      },
    }),
    caption: "FIG. 05 — NEW ROUTES OPENED PER YEAR (COLUMNS) AND ROUTES IN SERVICE AT YEAR END (LINE), 2019–2026. DATA: MERIDIAN DATA DESK (ILLUSTRATIVE).",
    sideKicker: "MILESTONES",
    side: [
      ...sideBlock({ id: "buildout-2021", y: 92, title: "2021", copy: "Two routes open: the first new sleepers in a generation." }),
      ...sideBlock({ id: "buildout-2023", y: 198, title: "2023", copy: "Four routes open as three operators order new carriages." }),
      ...sideBlock({ id: "buildout-2026", y: 304, title: "2026", copy: "35 routes in service. Four more are announced for 2027." }),
      hRule("buildout-side-rule", 880, 428, 336, theme.colors.hairline!),
      text({ id: "buildout-stat", frame: [878, 434, 200, 54], text: "35", textStyle: { base: theme.textStyles.subhead, fontSize: 44, color: theme.colors.oxblood! } }),
      text({
        id: "buildout-stat-copy",
        frame: [880, 486, 330, 48],
        text: "routes in service by the end of 2026 — 23 more than in 2019.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, lineHeight: 1.55 },
      }),
    ],
    notes: "Fig. 05 — native combo chart: columns for routes opened per year, line for routes in service. Both series share the same count axis.",
  });
}
