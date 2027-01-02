import { defineSlide, type Slide, picture, rect, text } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer } from "../ui/base";
import { teaRegions } from "../data/content";

export function terroirSlide(): Slide {
  return defineSlide({
    id: "terroir",
    notes: "四大茶区（江南、江北、华南、西南）依据文化和旅游部 2022 年相关说明及农业农村部茶区划分。图片为云雾山地茶园意象图（摄影：Anil Sharma，Pexels），拍摄地点未在来源页标注为中国，因此仅作氛围图，不代表任一具体茶区。",
    transition: { effect: "fade", duration: 520 },
    children: [
      picture({
        src: "assets/images/tea_hills.jpg",
        frame: [0, 0, 1280, 720],
        objectFit: "cover",
        alt: "云雾之下的层层茶山，晨光穿过云层照亮绿色茶垄。",
      }),
      rect({
        frame: [0, 0, 1280, 720],
        style: { fill: { color: "#061A14", opacity: 0.1 } },
      }),
      rect({
        frame: [0, 0, 1280, 310],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: "#04130E", opacity: 0.9 },
              { position: 0.52, color: "#04130E", opacity: 0.55 },
              { position: 1, color: "#04130E", opacity: 0 },
            ],
          },
        },
      }),
      rect({
        frame: [0, 362, 1280, 358],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: "#061A14", opacity: 0 },
              { position: 0.4, color: "#061A14", opacity: 0.74 },
              { position: 1, color: "#061A14", opacity: 0.97 },
            ],
          },
        },
      }),
      eyebrow("04   /   四大茶区", { color: theme.colors.goldLight }),
      text({ frame: [72, 76, 880, 76], text: "一方水土，一味茶", textStyle: theme.textStyles.h1Dark }),
      text({
        frame: [74, 146, 830, 30],
        text: "从江南到西南，气候、海拔与品种，写下不同的风味底色。",
        textStyle: { base: theme.textStyles.body, fontSize: 17, color: theme.colors.onDarkSoft },
      }),
      text({
        frame: [946, 46, 262, 20],
        text: "云雾茶山 · 意象图",
        textAlign: "right",
        textStyle: { base: theme.textStyles.caption, fontSize: 11, color: "#E1E9E0" },
      }),
      ...[346, 634, 922].map((x) =>
        rect({
          frame: [x, 504, 1, 124],
          style: { fill: { color: theme.colors.onDark!, opacity: 0.22 } },
        }),
      ),
      ...teaRegions.flatMap((region, i) => {
        const x = 72 + i * 288;
        return [
          text({
            frame: [x, 486, 80, 22],
            text: region.index,
            textStyle: { base: theme.textStyles.folio, fontSize: 13, letterSpacing: 1.4, color: theme.colors.goldLight },
          }),
          text({
            frame: [x, 508, 262, 44],
            text: region.name,
            textStyle: {
              fontFamily: theme.fonts.heading,
              fontSize: 32,
              fontWeight: "bold",
              lineHeight: 1.25,
              letterSpacing: 1,
              color: theme.colors.onDark,
            },
          }),
          text({
            frame: [x, 551, 264, 22],
            text: region.provinces,
            textStyle: { base: theme.textStyles.body, fontSize: 12, lineHeight: 1.5, color: theme.colors.onDarkMuted },
          }),
          text({
            frame: [x, 577, 262, 24],
            text: region.teas,
            textStyle: {
              base: theme.textStyles.bodySm,
              fontSize: 14.5,
              fontWeight: "bold",
              lineHeight: 1.5,
              color: theme.colors.goldLight,
            },
          }),
          text({
            frame: [x, 605, 262, 24],
            text: region.note,
            textStyle: { base: theme.textStyles.bodySm, fontSize: 14, lineHeight: 1.5, color: theme.colors.onDark },
          }),
        ];
      }),
      text({
        frame: [72, 640, 1080, 18],
        text: "资料：文化和旅游部 · 农业农村部茶区划分；产区列举仅为代表，非完整名录。",
        textStyle: { base: theme.textStyles.note, fontSize: 10, color: theme.colors.onDarkMuted },
      }),
      footer(4, { dark: true }),
    ],
  });
}
