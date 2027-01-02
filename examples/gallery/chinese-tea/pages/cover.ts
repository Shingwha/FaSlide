import { defineSlide, type Slide, picture, rect, text } from "@faslide/sdk";
import { theme } from "../theme";
import { seal } from "../ui/base";

export function coverSlide(): Slide {
  return defineSlide({
    id: "cover",
    notes: "封面：一盏中国茶。影像为杭州龙井茶园实拍（摄影：Chunry，Pexels）。引文出自陆羽《茶经·一之源》：“茶者，南方之嘉木也。”",
    transition: { effect: "fade", duration: 650 },
    children: [
      picture({
        src: "assets/images/cover_garden.jpg",
        frame: [0, 0, 1280, 720],
        objectFit: "cover",
        alt: "杭州龙井茶园中，一把玻璃茶壶与白瓷杯静置在栏杆上，远处是层层茶垄。",
      }),
      rect({
        frame: [0, 0, 1280, 720],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 0,
            stops: [
              { position: 0, color: "#04130E", opacity: 0.95 },
              { position: 0.36, color: "#04130E", opacity: 0.76 },
              { position: 0.62, color: "#04130E", opacity: 0.2 },
              { position: 1, color: "#04130E", opacity: 0.02 },
            ],
          },
        },
      }),
      rect({
        frame: [0, 505, 1280, 215],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: "#04130E", opacity: 0 },
              { position: 0.48, color: "#04130E", opacity: 0.3 },
              { position: 1, color: "#04130E", opacity: 0.72 },
            ],
          },
        },
      }),
      text({
        frame: [72, 43, 760, 22],
        text: "A CUP OF CHINESE TEA   /   中国茶文化小览",
        textStyle: {
          base: theme.textStyles.eyebrow,
          fontWeight: "normal",
          letterSpacing: 2.4,
          color: "#D9C79F",
        },
      }),
      text({
        frame: [1100, 43, 108, 22],
        text: "01 / 12",
        textAlign: "right",
        textStyle: { base: theme.textStyles.folio, color: theme.colors.onDarkMuted },
      }),
      text({
        frame: [68, 152, 800, 150],
        text: "一盏中国茶",
        textStyle: {
          base: theme.textStyles.display,
          fontSize: 112,
          color: theme.colors.onDark,
          letterSpacing: 8,
        },
      }),
      seal("茶", 702, 178, 46, 27),
      text({
        frame: [74, 316, 620, 38],
        text: "从山野到杯中的东方风土",
        textStyle: {
          base: theme.textStyles.lead,
          fontSize: 24,
          letterSpacing: 4,
          color: "#EFF2E8",
        },
      }),
      rect({ frame: [74, 371, 62, 2], style: { fill: theme.colors.goldLight } }),
      text({
        frame: [74, 392, 430, 80],
        text: "一片叶子，穿过山场、手艺与时间，\n最后停在一只杯子里。",
        textStyle: {
          base: theme.textStyles.body,
          fontSize: 18,
          lineHeight: 1.85,
          letterSpacing: 0.8,
          color: "#CBD9CE",
        },
      }),
      text({
        frame: [74, 556, 360, 32],
        text: "“茶者，南方之嘉木也。”",
        textStyle: {
          base: theme.textStyles.quote,
          fontSize: 21,
          letterSpacing: 1.2,
          color: "#E7EDE3",
        },
      }),
      text({
        frame: [74, 596, 360, 22],
        text: "—— 陆羽《茶经·一之源》",
        textStyle: { base: theme.textStyles.small, fontSize: 13, color: "#B8CABF" },
      }),
      text({
        frame: [820, 681, 388, 20],
        text: "杭州 · 龙井茶园   /   摄影 Chunry · Pexels",
        textAlign: "right",
        textStyle: { base: theme.textStyles.note, fontSize: 10.5, color: "#C7D5CA" },
      }),
    ],
  });
}
