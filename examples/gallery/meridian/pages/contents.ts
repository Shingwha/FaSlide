import { type Slide, text, type AuthorChild } from "@faslide/sdk";
import { contents, contributors } from "../data/issue";
import { theme } from "../theme";
import { editorialSlide, hRule, vRule } from "../ui/frame";
import { monogram } from "../ui/marks";

export function contentsSlide(): Slide {
  const list: AuthorChild[] = contents.flatMap((item, index) => {
    const y = 186 + index * 38.5;
    return [
      hRule(`contents-rule-${index}`, 64, y - 6, 664, theme.colors.hairline!),
      text({ id: `contents-page-${index}`, frame: [64, y, 42, 24], text: item.page, textStyle: theme.textStyles.folio }),
      text({ id: `contents-title-${index}`, frame: [112, y - 1, 254, 24], text: item.title, textStyle: { base: theme.textStyles.subhead, fontSize: 17 } }),
      text({ id: `contents-desc-${index}`, frame: [372, y + 2, 356, 20], text: item.desc, textStyle: { base: theme.textStyles.caption, fontSize: 10.5 } }),
    ];
  });

  const people: AuthorChild[] = contributors.flatMap((person, index) => {
    const y = 108 + index * 98;
    return [
      ...monogram({ id: `contents-mono-${index}`, x: 780, y, size: 52, initials: person.initials }),
      text({ id: `contents-person-name-${index}`, frame: [848, y - 2, 360, 24], text: person.name, textStyle: { base: theme.textStyles.subhead, fontSize: 20 } }),
      text({ id: `contents-person-role-${index}`, frame: [848, y + 27, 360, 14], text: person.role.toUpperCase(), textStyle: theme.textStyles.label }),
      text({ id: `contents-person-bio-${index}`, frame: [780, y + 58, 432, 32], text: person.bio, textStyle: { base: theme.textStyles.caption, fontSize: 10.5, lineHeight: 1.45 } }),
    ];
  });

  const miniStats = [
    { value: "35", label: "SLEEPER ROUTES" },
    { value: "05", label: "NATIVE CHARTS" },
    { value: "01", label: "TIMETABLE" },
  ];

  return editorialSlide({
    id: "contents",
    page: "02",
    section: "CONTENTS",
    notes: "Contents and masthead. Twelve entries map one-to-one onto the pages that follow; contributors are fictional.",
    children: [
      text({ id: "contents-kicker", frame: [64, 72, 400, 14], text: "ISSUE 12 — WINTER 2026", textStyle: theme.textStyles.kicker }),
      text({ id: "contents-headline", frame: [62, 86, 520, 66], text: "Contents", textStyle: { base: theme.textStyles.title, fontSize: 58 } }),
      text({ id: "contents-deck", frame: [64, 152, 620, 22], text: "Fourteen pages on the return of the sleeper car.", textStyle: { base: theme.textStyles.bodySmall, fontSize: 11.5, color: theme.colors.muted! } }),
      ...list,

      vRule("contents-divider", 752, 66, 582, theme.colors.hairline!),

      text({ id: "contents-contrib-kicker", frame: [780, 72, 300, 14], text: "CONTRIBUTORS", textStyle: theme.textStyles.kicker }),
      ...people,

      text({ id: "contents-cover-kicker", frame: [780, 418, 300, 14], text: "ON THE COVER", textStyle: theme.textStyles.kicker }),
      text({
        id: "contents-cover-copy",
        frame: [780, 438, 432, 60],
        text: "Nocturne's 21:25 Vienna – Venice service, drawn for Meridian as a sunrise over the rails. Every image in this issue is native vector — no photographs.",
        textStyle: { base: theme.textStyles.bodySmall, fontSize: 11, lineHeight: 1.55 },
      }),

      hRule("contents-stats-rule", 780, 524, 436, theme.colors.hairline!),
      ...miniStats.flatMap((stat, index) => {
        const x = 780 + index * 150;
        return [
          text({ id: `contents-stat-value-${index}`, frame: [x, 536, 140, 44], text: stat.value, textStyle: { base: theme.textStyles.subhead, fontSize: 38, color: theme.colors.oxblood! } }),
          text({ id: `contents-stat-label-${index}`, frame: [x, 584, 140, 14], text: stat.label, textStyle: theme.textStyles.label }),
        ];
      }),
    ],
  });
}
