import { cell, type Slide, table, text } from "@faslide/sdk";
import { timetable } from "../data/issue";
import { theme } from "../theme";
import { editorialSlide, hRule } from "../ui/frame";

const HEADERS = ["ROUTE", "OPERATOR", "DEPARTS", "ARRIVES", "JOURNEY", "BERTHS", "FROM"] as const;

export function timetableSlide(): Slide {
  const headerRow = HEADERS.map((label, index) =>
    cell({ text: label, textAlign: index >= 2 ? "right" : "left" }),
  );

  const bodyRows = timetable.map((row) => [
    cell({
      text: row.route,
      textStyle: { fontFamily: theme.fonts.heading, fontSize: 20, color: theme.colors.ink! },
    }),
    cell({ text: row.operator }),
    cell({ text: row.departs, textAlign: "right", textStyle: { color: theme.colors.ink!, fontSize: 13 } }),
    cell({ text: row.arrives, textAlign: "right", textStyle: { color: theme.colors.ink!, fontSize: 13 } }),
    cell({ text: row.journey, textAlign: "right" }),
    cell({ text: row.berths, textAlign: "right" }),
    cell({
      text: row.from,
      textAlign: "right",
      textStyle: { fontFamily: theme.fonts.heading, fontSize: 20, color: theme.colors.oxblood! },
    }),
  ]);

  return editorialSlide({
    id: "timetable",
    page: "12",
    section: "THE TIMETABLE",
    notes: "Native editable table: six sleeper services with departure, arrival, journey time, berths per night and lead-in fare. Operators and figures are illustrative.",
    children: [
      text({ id: "timetable-kicker", frame: [64, 72, 500, 14], text: "THE TIMETABLE — SIX SERVICES", textStyle: theme.textStyles.kicker }),
      text({ id: "timetable-headline", frame: [62, 86, 1000, 54], text: "Six sleepers worth the detour", textStyle: { base: theme.textStyles.title, fontSize: 46 } }),
      text({
        id: "timetable-deck",
        frame: [64, 146, 900, 24],
        text: "Departures, arrivals and berths for the services we would put at the top of any timetable. Times are local.",
        textStyle: { base: theme.textStyles.deck, fontSize: 15 },
      }),

      table({
        frame: [64, 194, 1152, 368],
        columns: [330, 225, 105, 105, 125, 140, 122],
        rows: [headerRow, ...bodyRows],
        style: theme.tableStyles.timetable,
        headerRows: 1,
        rowHeights: [44, 54, 54, 54, 54, 54, 54],
      }),

      hRule("timetable-note-rule", 64, 588, 1152, theme.colors.hairline!),
      text({
        id: "timetable-note-left",
        frame: [64, 598, 700, 34],
        text: "Berths = lower and upper berths per night, both directions. Operators are fictional; all figures are illustrative — see page 14.",
        textStyle: { base: theme.textStyles.caption, fontSize: 10, lineHeight: 1.45 },
      }),
      text({
        id: "timetable-note-right",
        frame: [796, 598, 420, 34],
        text: "FARES ARE LEAD-IN PRICES PER BERTH, ONE WAY, INCLUDING RESERVATION.",
        textStyle: { base: theme.textStyles.label, fontSize: 8.5, lineHeight: 1.5 },
        textAlign: "right",
      }),
    ],
  });
}
