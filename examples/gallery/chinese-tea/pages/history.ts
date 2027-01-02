import { defineSlide, type Slide, rect, line, ellipse, text } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer } from "../ui/base";
import { historyBeats } from "../data/content";

export function historySlide(): Slide {
  return defineSlide({
    id: "history",
    notes: "饮法简史：唐煎煮、宋点茶、明清撮泡，并非彼此截然替代，而是因茶品、阶层、地域与用途不同而并行消长（中国茶叶学会《茶的饮法演变》）。陆羽《茶经》系统总结唐代茶事；2022 年“中国传统制茶技艺及其相关习俗”列入 UNESCO 人类非遗代表作名录。",
    transition: { effect: "fade", duration: 520 },
    background: {
      kind: "linearGradient",
      angle: 125,
      stops: [
        { position: 0, color: "#0A1F18" },
        { position: 1, color: "#143327" },
      ],
    },
    children: [
      text({
        frame: [930, 118, 360, 440],
        text: "茶",
        textAlign: "center",
        textStyle: {
          fontFamily: theme.fonts.heading,
          fontSize: 352,
          fontWeight: "bold",
          lineHeight: 1.0,
          color: "#12392D",
        },
      }),
      eyebrow("05   /   饮法简史", { color: theme.colors.goldLight }),
      text({ frame: [72, 76, 820, 76], text: "饮法三变，茶味千年", textStyle: theme.textStyles.h1Dark }),
      text({
        frame: [74, 146, 830, 30],
        text: "煮、点、泡并非简单替代，而是在不同茶品与场景中并行消长。",
        textStyle: { base: theme.textStyles.body, fontSize: 17, color: theme.colors.onDarkMuted },
      }),
      line({
        from: [72, 220],
        to: [928, 220],
        style: { stroke: { color: theme.colors.goldLight!, width: 1.2, opacity: 0.55 } },
      }),
      ...[282, 502, 722].map((x) =>
        line({
          from: [x, 260],
          to: [x, 488],
          style: { stroke: { color: theme.colors.onDark!, width: 1, opacity: 0.14 } },
        }),
      ),
      ...historyBeats.flatMap((beat, i) => {
        const x = 72 + i * 220;
        const last = i === historyBeats.length - 1;
        return [
          ellipse({
            frame: [x, 212, 16, 16],
            style: {
              fill: last ? theme.colors.seal : theme.colors.primaryDeep,
              stroke: { color: theme.colors.goldLight!, width: 1.6 },
            },
          }),
          text({
            frame: [x, 238, 200, 88],
            text: beat.era,
            textStyle: {
              fontFamily: theme.fonts.heading,
              fontSize: 64,
              fontWeight: "bold",
              lineHeight: 1.12,
              letterSpacing: 2,
              color: theme.colors.onDark,
            },
          }),
          text({
            frame: [x + (beat.era.length > 1 ? 150 : 82), 285, 110, 34],
            text: beat.stage,
            textStyle: {
              fontFamily: theme.fonts.heading,
              fontSize: 23,
              fontWeight: "bold",
              lineHeight: 1.25,
              letterSpacing: 2,
              color: theme.colors.goldLight,
            },
          }),
          text({
            frame: [x, 334, 200, 24],
            text: beat.when,
            textStyle: {
              base: theme.textStyles.body,
              fontSize: 12,
              fontWeight: "bold",
              lineHeight: 1.5,
              letterSpacing: 0.8,
              color: theme.colors.goldLight,
            },
          }),
          text({
            frame: [x, 370, 190, 122],
            text: beat.desc,
            textStyle: {
              base: theme.textStyles.body,
              fontSize: 15,
              lineHeight: 1.75,
              color: theme.colors.onDarkMuted,
            },
          }),
        ];
      }),
      rect({ frame: [72, 542, 768, 1], style: { fill: { color: theme.colors.onDark!, opacity: 0.18 } } }),
      text({
        frame: [72, 556, 790, 76],
        text: "一片叶子，经过炭火、茶筅与沸水，\n变成一套关于分寸的生活学问。",
        textStyle: {
          fontFamily: theme.fonts.heading,
          fontSize: 24,
          lineHeight: 1.55,
          letterSpacing: 1,
          color: theme.colors.onDark,
        },
      }),
      text({
        frame: [72, 642, 860, 18],
        text: "资料：中国茶叶学会《茶的饮法演变》 · 文化和旅游部 · UNESCO（2022）",
        textStyle: { base: theme.textStyles.note, fontSize: 10, color: theme.colors.onDarkMuted },
      }),
      footer(5, { dark: true }),
    ],
  });
}
