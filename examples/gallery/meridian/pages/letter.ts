import { paragraph, type Slide, text } from "@faslide/sdk";
import { theme } from "../theme";
import { editorialSlide, hRule, vRule } from "../ui/frame";

const LEDE = "he first sleeper I ever took left Vienna just after nine in the evening. I had a lower berth, a paperback, and no particular reason to be anywhere at dawn.";

const COLUMN_ONE = [
  "Somewhere around the Austrian border the carriage went quiet; somewhere after that, the mountains arrived without my having to look for them. I woke to coffee, a corridor full of morning light, and the strange sense of having been given a night back.",
  "That was twelve years ago, when the night train looked like a relic. Lines were closing and the received wisdom was that nobody would pay to travel slowly. The received wisdom was wrong. This issue is about what changed: new operators, new corridors, and a generation of travellers who seem to have decided that how you arrive is part of where you are going.",
];

const COLUMN_TWO = [
  "Numbers tell only half of it. Ask passengers why they booked a berth and the answers are rarely purely practical: the romance of it comes up almost as often as the cost of a hotel night. The sleeper car survives because it is useful and sentimental at once — a piece of infrastructure that behaves like a piece of design.",
  "There is a caution in the figures too. Growth has been fast, but the network is still smaller than a generation ago, and the busiest routes sell out days ahead. The night train is back; whether it becomes ordinary again is the next chapter, and it will be written by timetables, not nostalgia.",
  "Every chart in this issue is a native, editable PowerPoint chart. Change the data and the story changes with it. Turn to page 14 for the colophon — and for the honest note on where these figures come from.",
];

const ISSUE_STATS = [
  { value: "35", label: "sleeper routes in service across Europe by the end of 2026" },
  { value: "2.5M", label: "passengers carried in 2026, the highest since 2012" },
  { value: "4,200", label: "travellers surveyed for our Fig. 03 doughnut" },
  { value: "84%", label: "less CO₂ than flying, on average, per passenger" },
];

function bodyParagraphs(copies: readonly string[], spaceAfter = 10) {
  return copies.map((copy, index) =>
    paragraph({
      parts: [copy],
      textStyle: theme.textStyles.body,
      spaceAfter: index < copies.length - 1 ? spaceAfter : 0,
    }),
  );
}

export function letterSlide(): Slide {
  return editorialSlide({
    id: "letter",
    page: "03",
    section: "EDITOR'S LETTER",
    notes: "Editor's letter set in two columns with a native drop cap and a 'this issue in numbers' sidebar.",
    children: [
      text({ id: "letter-kicker", frame: [64, 72, 400, 14], text: "FROM THE EDITOR — 03", textStyle: theme.textStyles.kicker }),
      text({ id: "letter-headline", frame: [62, 86, 900, 58], text: "The romance of the sleeper car", textStyle: { base: theme.textStyles.title, fontSize: 50 } }),
      text({
        id: "letter-deck",
        frame: [64, 148, 720, 48],
        text: "Twenty years ago the night train looked finished. Our Winter issue asks how it found its way back — and why it matters.",
        textStyle: { base: theme.textStyles.deck, fontSize: 15 },
      }),

      // Drop cap: a large initial beside the indented opening, then the column continues full width.
      text({ id: "letter-dropcap", frame: [64, 208, 46, 60], text: "T", textStyle: { fontFamily: theme.fonts.heading, fontSize: 54, lineHeight: 0.9, color: theme.colors.oxblood! } }),
      text({ id: "letter-lede", frame: [112, 210, 302, 88], text: LEDE, textStyle: theme.textStyles.body }),
      text({ id: "letter-col-1", frame: [64, 302, 350, 296], text: bodyParagraphs(COLUMN_ONE), textStyle: theme.textStyles.body }),
      text({ id: "letter-col-2", frame: [438, 208, 350, 440], text: bodyParagraphs(COLUMN_TWO), textStyle: theme.textStyles.body }),

      vRule("letter-divider", 812, 66, 582, theme.colors.hairline!),

      text({ id: "letter-stats-kicker", frame: [840, 208, 320, 14], text: "THIS ISSUE IN NUMBERS", textStyle: theme.textStyles.kicker }),
      ...ISSUE_STATS.flatMap((stat, index) => {
        const y = 234 + index * 76;
        return [
          text({ id: `letter-stat-value-${index}`, frame: [840, y, 360, 48], text: stat.value, textStyle: { base: theme.textStyles.subhead, fontSize: 42, color: theme.colors.oxblood! } }),
          text({ id: `letter-stat-label-${index}`, frame: [840, y + 45, 344, 28], text: stat.label, textStyle: { base: theme.textStyles.caption, fontSize: 10.5, lineHeight: 1.4 } }),
        ];
      }),

      hRule("letter-sign-rule", 840, 556, 376, theme.colors.hairline!),
      text({ id: "letter-signature", frame: [840, 566, 340, 34], text: "Elise Marchetti", textStyle: { base: theme.textStyles.subhead, fontSize: 28 } }),
      text({ id: "letter-signature-role", frame: [840, 604, 340, 14], text: "EDITOR-IN-CHIEF, MERIDIAN", textStyle: theme.textStyles.label }),
    ],
  });
}
