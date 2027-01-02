import { defineSlide, type Slide, picture, rect, text } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer } from "../ui/base";
import { tastingSteps } from "../data/content";

export function tastingSlide(): Slide {
  return defineSlide({
    id: "tasting",
    background: theme.colors.bg,
    notes: "品鉴的四个入口：观色、闻香、品味、看叶底。照片为青瓷茶杯与干茶俯拍（摄影：RDNE Stock project，Pexels）。风味描述因茶而异，本页只提供品鉴顺序与观察维度。",
    transition: { effect: "fade", duration: 520 },
    children: [
      picture({
        src: "assets/images/tea_tasting_band.jpg",
        frame: [0, 0, 1280, 424],
        objectFit: "cover",
        alt: "俯拍茶席：一只青瓷碗中盛着干茶，旁边数只青瓷小杯中盛着清绿茶汤。",
      }),
      rect({
        frame: [0, 0, 1280, 290],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: "#04130E", opacity: 0.9 },
              { position: 0.5, color: "#04130E", opacity: 0.52 },
              { position: 1, color: "#04130E", opacity: 0 },
            ],
          },
        },
      }),
      rect({
        frame: [0, 0, 780, 424],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 0,
            stops: [
              { position: 0, color: "#04130E", opacity: 0.64 },
              { position: 0.55, color: "#04130E", opacity: 0.28 },
              { position: 1, color: "#04130E", opacity: 0 },
            ],
          },
        },
      }),
      rect({
        frame: [0, 320, 1280, 104],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: "#04130E", opacity: 0 },
              { position: 0.5, color: "#04130E", opacity: 0.26 },
              { position: 1, color: "#04130E", opacity: 0.66 },
            ],
          },
        },
      }),
      eyebrow("11   /   品鉴", { color: theme.colors.goldLight }),
      text({ frame: [72, 76, 820, 76], text: "一杯茶的四次相遇", textStyle: theme.textStyles.h1Dark }),
      text({
        frame: [74, 146, 720, 32],
        text: "观色、闻香、品味、看叶底——让注意力回到此刻。",
        textStyle: { base: theme.textStyles.body, fontSize: 17, color: theme.colors.onDarkSoft },
      }),
      text({
        frame: [910, 388, 298, 20],
        text: "摄影  /  RDNE Stock project · Pexels",
        textAlign: "right",
        textStyle: { base: theme.textStyles.note, fontSize: 10, color: "#E1E9E0" },
      }),
      rect({ frame: [72, 460, 1136, 1], style: { fill: theme.colors.line } }),
      ...[72 + 288, 72 + 576, 72 + 864].map((x) =>
        rect({ frame: [x - 10, 482, 1, 148], style: { fill: { color: theme.colors.line!, opacity: 0.8 } } }),
      ),
      ...tastingSteps.flatMap((step, i) => {
        const x = 72 + i * 288;
        return [
          text({
            frame: [x, 478, 60, 22],
            text: step.index,
            textStyle: { base: theme.textStyles.folio, fontSize: 13, letterSpacing: 1.4, color: theme.colors.gold },
          }),
          text({
            frame: [x, 500, 250, 48],
            text: step.name,
            textStyle: {
              fontFamily: theme.fonts.heading,
              fontSize: 32,
              fontWeight: "bold",
              lineHeight: 1.3,
              letterSpacing: 1,
              color: theme.colors.ink,
            },
          }),
          text({
            frame: [x, 552, 236, 74],
            text: step.desc,
            textStyle: { base: theme.textStyles.bodySm, fontSize: 15, lineHeight: 1.75, color: theme.colors.inkSoft },
          }),
        ];
      }),
      text({
        frame: [72, 634, 1040, 18],
        text: "品鉴记录不必复杂：写下你最先闻到的香、最明显的滋味，以及咽下之后的感受。",
        textStyle: { base: theme.textStyles.note, fontSize: 10.5, color: theme.colors.muted },
      }),
      footer(11),
    ],
  });
}
