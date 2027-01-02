import { defineSlide, type Slide, group, ellipse, path, rect, text } from "@faslide/sdk";
import type { HexColor } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer } from "../ui/base";
import { teaTypes } from "../data/content";

function teaCup(colors: readonly [HexColor, HexColor, HexColor], x: number, y: number) {
  return group({
    frame: [x, y, 132, 132],
    children: [
      ellipse({
        frame: [0, 0, 132, 132],
        style: {
          fill: "#F8F7F1",
          stroke: { color: "#D6D8CB", width: 1.1 },
          boxShadow: { color: "#1D2E26", blur: 20, offsetY: 9, opacity: 0.14 },
        },
      }),
      ellipse({
        frame: [11, 11, 110, 110],
        style: {
          fill: {
            kind: "radialGradient",
            stops: [
              { position: 0, color: colors[0]! },
              { position: 0.58, color: colors[1]! },
              { position: 1, color: colors[2]! },
            ],
          },
          stroke: { color: "#FFFFFF", width: 1.1, opacity: 0.55 },
        },
      }),
      path({
        frame: [0, 0, 132, 132],
        viewBox: { width: 132, height: 132 },
        commands: [
          { type: "M", x: 42, y: 52 },
          { type: "C", c1x: 51, c1y: 36, c2x: 70, c2y: 29, x: 88, y: 35 },
        ],
        style: {
          fill: "none",
          stroke: { color: "#FFFFFF", width: 2.1, opacity: 0.34, linecap: "round" },
        },
      }),
    ],
  });
}

export function sixTeasSlide(): Slide {
  return defineSlide({
    id: "six-teas",
    background: theme.colors.bg,
    notes: "六大茶类依据 GB/T 30766—2014《茶叶分类》，以加工工艺、产品特性为主，结合品种、原料与地域划分。本页按常见“发酵程度”通俗排序；严格而言，茶类以工艺与品质特征界定。杯中圆形为茶汤色谱示意，并非实拍。",
    transition: { effect: "fade", duration: 520 },
    children: [
      eyebrow("07   /   六大茶类"),
      text({ frame: [72, 74, 1000, 78], text: "一片叶子的六种性格", textStyle: theme.textStyles.h1 }),
      text({
        frame: [74, 145, 850, 30],
        text: "茶类的名字，首先写在工艺里——它不只是一个品种，也不只是一种颜色。",
        textStyle: { base: theme.textStyles.body, fontSize: 17, color: theme.colors.inkSoft },
      }),
      text({
        frame: [72, 186, 180, 20],
        text: "轻  ·  清鲜",
        textStyle: { base: theme.textStyles.label, fontSize: 12, color: theme.colors.muted },
      }),
      text({
        frame: [1028, 186, 180, 20],
        text: "深  ·  醇厚",
        textAlign: "right",
        textStyle: { base: theme.textStyles.label, fontSize: 12, color: theme.colors.muted },
      }),
      rect({
        frame: [250, 195, 770, 3],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 0,
            stops: [
              { position: 0, color: "#B5C985" },
              { position: 0.28, color: "#E9D499" },
              { position: 0.5, color: "#E5BD5D" },
              { position: 0.74, color: "#C46A3F" },
              { position: 1, color: "#5B3A28" },
            ],
          },
        },
      }),
      ...teaTypes.flatMap((tea, i) => {
        const x = 94 + i * 186;
        return [
          teaCup(tea.colors, x + 15, 226 + tea.offset),
          text({
            frame: [x, 366, 162, 46],
            text: tea.name,
            textAlign: "center",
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
            frame: [x, 410, 162, 18],
            text: tea.en,
            textAlign: "center",
            textStyle: {
              base: theme.textStyles.label,
              fontSize: 10,
              letterSpacing: 1.6,
              color: theme.colors.gold,
            },
          }),
          text({
            frame: [x, 436, 162, 24],
            text: tea.oxidation,
            textAlign: "center",
            textStyle: {
              base: theme.textStyles.label,
              fontSize: 13.5,
              fontWeight: "bold",
              color: theme.colors.primary,
            },
          }),
          text({
            frame: [x, 464, 162, 24],
            text: tea.craft,
            textAlign: "center",
            textStyle: {
              base: theme.textStyles.bodySm,
              fontSize: 12.5,
              lineHeight: 1.5,
              color: theme.colors.inkSoft,
            },
          }),
          text({
            frame: [x, 494, 162, 44],
            text: tea.flavor,
            textAlign: "center",
            textStyle: {
              base: theme.textStyles.bodySm,
              fontSize: 13.5,
              lineHeight: 1.6,
              color: theme.colors.muted,
            },
          }),
        ];
      }),
      rect({ frame: [72, 576, 1136, 1], style: { fill: theme.colors.line } }),
      text({
        frame: [72, 592, 70, 22],
        text: "读法",
        textStyle: { base: theme.textStyles.eyebrow, color: theme.colors.gold },
      }),
      text({
        frame: [136, 588, 900, 38],
        text: "先看工艺关键词，再读杯中风味；香气与滋味会随品种、产地与年份变化。",
        textStyle: { base: theme.textStyles.bodySm, fontSize: 14.5, color: theme.colors.inkSoft },
      }),
      text({
        frame: [1014, 591, 194, 22],
        text: "汤色为示意 · 非实拍",
        textAlign: "right",
        textStyle: { base: theme.textStyles.note, color: theme.colors.muted },
      }),
      text({
        frame: [72, 636, 1080, 18],
        text: "分类依据：GB/T 30766—2014《茶叶分类》 · “发酵程度”为常见通俗描述，茶类以工艺与品质特征界定。",
        textStyle: { base: theme.textStyles.note, fontSize: 10.5, color: theme.colors.muted },
      }),
      footer(7),
    ],
  });
}
