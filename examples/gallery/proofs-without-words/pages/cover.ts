import { rect, text } from "@faslide/sdk";
import { oddSquareEmblem } from "../lib/emblem";
import theme from "../theme";
import { bookSlide } from "../ui/frame";

const emblemPalette = [
  theme.colors.cobalt!,
  theme.colors.coral!,
  theme.colors.ochre!,
  theme.colors.sage!,
  theme.colors.violet!,
];

export function coverSlide() {
  return bookSlide({
    id: "cover",
    label: "PROOFS WITHOUT WORDS / 无字证明 / VOL. 01",
    page: "01 / 12",
    notes: [
      "PROOFS WITHOUT WORDS — cover.",
      "Six classic visual proofs, redrawn with native PowerPoint shapes and native OMML equations.",
      "Further reading: Roger B. Nelsen, Proofs Without Words: Exercises in Visual Thinking (MAA, 1993).",
      "Fonts: Unna, Source Han Serif CN, Quattrocento Sans (SIL OFL 1.1).",
    ].join("\n"),
    children: [
      text({ id: "cover-title-a", frame: [56, 86, 660, 100], text: "PROOFS", textStyle: theme.textStyles.display }),
      text({ id: "cover-title-b", frame: [56, 172, 660, 100], text: "WITHOUT", textStyle: theme.textStyles.display }),
      text({ id: "cover-title-c", frame: [56, 258, 660, 100], text: "WORDS", textStyle: theme.textStyles.display }),
      text({ id: "cover-cjk", frame: [56, 390, 520, 76], text: "无字证明", textStyle: { fontFamily: theme.fonts.body, fontSize: 56, lineHeight: 1.2, color: theme.colors.ink } }),
      text({ id: "cover-sub", frame: [56, 472, 620, 44], text: "六个只需看图就懂的数学事实", textStyle: { base: theme.textStyles.cjkBody, fontSize: 22 } }),
      rect({ id: "cover-rule", frame: [56, 536, 84, 4], style: { fill: theme.colors.ochre, stroke: "none" } }),
      text({ id: "cover-meta-1", frame: [56, 566, 640, 20], text: "12 PAGES · 1200×800 · 3:2", textStyle: theme.textStyles.label }),
      text({ id: "cover-meta-2", frame: [56, 592, 640, 20], text: "NATIVE EQUATIONS · NATIVE SHAPES · CLICK TO PLAY", textStyle: theme.textStyles.label }),
      text({ id: "cover-cta", frame: [56, 660, 640, 20], text: "CLICK TO BEGIN →", textStyle: theme.textStyles.labelStrong }),

      ...oddSquareEmblem("cover-emblem", 780, 130, 300, emblemPalette),
      text({
        id: "cover-emblem-caption",
        frame: [780, 446, 300, 32],
        text: "1 + 3 + 5 + 7 + 9 = 25",
        textStyle: { fontFamily: theme.fonts.heading, fontSize: 24, fontStyle: "italic", lineHeight: 1.2, color: theme.colors.ink },
        textAlign: "center",
      }),
      text({ id: "cover-emblem-label", frame: [780, 486, 300, 20], text: "EVERY PICTURE IS A PROOF", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.4 }, textAlign: "center" }),
    ],
  });
}
