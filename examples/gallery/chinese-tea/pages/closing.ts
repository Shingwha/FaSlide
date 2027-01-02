import { defineSlide, type Slide, picture, rect, text } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow } from "../ui/base";

export function closingSlide(): Slide {
  return defineSlide({
    id: "closing",
    notes: "收束：把日子泡慢一点。资料参考：UNESCO 人类非物质文化遗产代表作名录《中国传统制茶技艺及其相关习俗》（2022）；GB/T 30766—2014《茶叶分类》；文化和旅游部《中国传统制茶技艺及其相关习俗》列入非遗名录报道；农业农村部茶区划分与茶树起源研究；中国茶叶学会《茶的饮法演变》；科普中国《万能泡茶公式！》（2025）。图片来源：Pexels（Chunry、HAI MU、Anil Sharma、Antoni Shkraba、RDNE Stock project、Ivan S），均按 Pexels License 使用。",
    transition: { effect: "fade", duration: 650 },
    children: [
      picture({
        src: "assets/images/tea_closing.jpg",
        frame: [0, 0, 1280, 720],
        objectFit: "cover",
        alt: "身着赭红长袍的女子在国画屏风前端起一只小茶杯，面前木桌上摆着紫砂壶与品茗杯。",
      }),
      rect({
        frame: [0, 0, 900, 720],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 0,
            stops: [
              { position: 0, color: "#04130E", opacity: 0.95 },
              { position: 0.42, color: "#04130E", opacity: 0.85 },
              { position: 0.76, color: "#04130E", opacity: 0.3 },
              { position: 1, color: "#04130E", opacity: 0 },
            ],
          },
        },
      }),
      rect({
        frame: [0, 0, 1280, 130],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: "#04130E", opacity: 0.55 },
              { position: 0.5, color: "#04130E", opacity: 0.24 },
              { position: 1, color: "#04130E", opacity: 0 },
            ],
          },
        },
      }),
      rect({
        frame: [0, 560, 1280, 160],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: "#04130E", opacity: 0 },
              { position: 0.5, color: "#04130E", opacity: 0.42 },
              { position: 1, color: "#04130E", opacity: 0.9 },
            ],
          },
        },
      }),
      eyebrow("12   /   收束", { color: theme.colors.goldLight }),
      text({
        frame: [72, 146, 640, 232],
        text: "把日子，\n泡慢一点。",
        textStyle: {
          fontFamily: theme.fonts.heading,
          fontSize: 82,
          fontWeight: "bold",
          lineHeight: 1.28,
          letterSpacing: 4,
          color: theme.colors.onDark,
        },
      }),
      text({
        frame: [74, 410, 520, 74],
        text: "茶不必懂到最后，\n先认真喝好这一杯。",
        textStyle: { base: theme.textStyles.lead, fontSize: 21, lineHeight: 1.7, color: theme.colors.onDarkSoft },
      }),
      rect({ frame: [74, 504, 56, 2], style: { fill: theme.colors.goldLight } }),
      text({
        frame: [74, 523, 520, 26],
        text: "知山  ·  识艺  ·  慢饮",
        textStyle: { base: theme.textStyles.label, fontSize: 14, letterSpacing: 3.4, color: theme.colors.goldLight },
      }),
      text({
        frame: [72, 648, 1090, 18],
        text: "资料：UNESCO（2022）· GB/T 30766—2014 · 文化和旅游部 · 农业农村部 · 科普中国 · 中国茶叶学会",
        textStyle: { base: theme.textStyles.note, fontSize: 9.5, lineHeight: 1.5, color: "#9EB2A6" },
      }),
      text({
        frame: [72, 663, 1090, 18],
        text: "图片：Pexels — Chunry · HAI MU · Anil Sharma · Antoni Shkraba · RDNE Stock project · Ivan S · 荼兰 DSGC",
        textStyle: { base: theme.textStyles.note, fontSize: 9.5, lineHeight: 1.5, color: "#9EB2A6" },
      }),
      text({
        frame: [1108, 680, 100, 22],
        text: "12 / 12",
        textAlign: "right",
        textStyle: { base: theme.textStyles.folio, color: theme.colors.onDarkMuted },
      }),
    ],
  });
}
