import { defineSlide, type Slide, picture, ellipse, rect, text, paragraph, span } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer, seal } from "../ui/base";

function ratioRow(label: string, value: string, y: number) {
  return [
    text({
      frame: [944, y + 7, 100, 24],
      text: label,
      textStyle: { base: theme.textStyles.bodySm, fontSize: 14, lineHeight: 1.5, color: theme.colors.muted },
    }),
    text({
      frame: [1040, y, 168, 36],
      text: value,
      textAlign: "right",
      textStyle: {
        fontFamily: theme.fonts.numeral,
        fontSize: 27,
        lineHeight: 1.3,
        letterSpacing: 0.6,
        color: theme.colors.ink,
      },
    }),
  ];
}

export function brewingSlide(): Slide {
  return defineSlide({
    id: "brewing",
    background: theme.colors.bg,
    notes: "第 10 页按反馈重构：以干茶与茶汤的静物照片为中心，把冲泡三变量收成三处旁注。水温、茶水比、浸泡时间仍是三个核心变量：先固定两个，再调第三个。参考科普中国《万能泡茶公式！》（2025）及中国茶叶学会饮法科普；区间为常见参考，实际随茶品、器具、水质与口味调整。中心照片摄影：荼兰 DSGC，Pexels，按 Pexels License 使用。",
    transition: { effect: "fade", duration: 520 },
    children: [
      eyebrow("10   /   冲泡"),
      text({
        frame: [72, 86, 360, 140],
        text: "把山场，\n泡进这一杯",
        textStyle: {
          fontFamily: theme.fonts.heading,
          fontSize: 50,
          fontWeight: "bold",
          lineHeight: 1.25,
          letterSpacing: 2,
          color: theme.colors.ink,
        },
      }),
      text({
        frame: [74, 230, 320, 58],
        text: "先定住两个变量，\n再调第三个。",
        textStyle: { base: theme.textStyles.body, fontSize: 16.5, lineHeight: 1.65, color: theme.colors.inkSoft },
      }),
      ellipse({
        frame: [410, 128, 510, 510],
        style: { fill: "none", stroke: { color: theme.colors.gold!, width: 1.2, opacity: 0.45 } },
      }),
      ellipse({
        frame: [423, 141, 484, 484],
        style: { fill: theme.colors.surfaceGreen },
      }),
      picture({
        src: "assets/images/brewing_circle.jpg",
        frame: [436, 154, 458, 458],
        objectFit: "cover",
        alt: "青花小碟里堆着干茶叶，旁边一只透明玻璃杯中盛着琥珀色茶汤，深色背景柔和虚化。",
        style: { clip: { kind: "ellipse" } },
      }),
      seal("泡", 848, 558, 46, 26),
      text({
        frame: [72, 306, 220, 22],
        text: "01   /   水温",
        textStyle: { base: theme.textStyles.eyebrow, color: theme.colors.gold },
      }),
      text({
        frame: [70, 331, 340, 86],
        text: paragraph({
          parts: [
            span("80–100", { fontFamily: theme.fonts.numeral, fontSize: 68, color: theme.colors.primary }),
            span("℃", { fontFamily: theme.fonts.body, fontSize: 30, color: theme.colors.primary }),
          ],
          textStyle: { lineHeight: 1.05, letterSpacing: 0.6 },
        }),
      }),
      text({
        frame: [74, 419, 330, 28],
        text: "嫩芽偏低，乌龙与黑茶可近沸水。",
        textStyle: { base: theme.textStyles.bodySm, fontSize: 15, lineHeight: 1.6, color: theme.colors.inkSoft },
      }),
      text({
        frame: [74, 458, 330, 40],
        text: "细嫩芽叶 80–90℃  ·  红茶 90–95℃\n乌龙 / 黑茶 95–100℃",
        textStyle: { base: theme.textStyles.body, fontSize: 12, lineHeight: 1.7, color: theme.colors.muted },
      }),
      text({
        frame: [72, 534, 340, 80],
        text: "宁淡勿浓，\n淡了还有余地。",
        textStyle: {
          fontFamily: theme.fonts.heading,
          fontSize: 25,
          lineHeight: 1.48,
          letterSpacing: 1,
          color: theme.colors.primary,
        },
      }),
      text({
        frame: [944, 168, 250, 22],
        text: "02   /   茶水比",
        textStyle: { base: theme.textStyles.eyebrow, color: theme.colors.gold },
      }),
      ...ratioRow("功夫泡", "1:15–25", 202),
      ...ratioRow("大杯闷泡", "1:50–100", 242),
      text({
        frame: [944, 292, 264, 28],
        text: "功夫泡重香，大杯闷泡重甜。",
        textStyle: { base: theme.textStyles.bodySm, fontSize: 14, lineHeight: 1.6, color: theme.colors.inkSoft },
      }),
      text({
        frame: [944, 364, 250, 22],
        text: "03   /   时间",
        textStyle: { base: theme.textStyles.eyebrow, color: theme.colors.gold },
      }),
      text({
        frame: [944, 390, 264, 54],
        text: paragraph({
          parts: [
            span("先快", { fontFamily: theme.fonts.heading, fontSize: 34, fontWeight: "bold", color: theme.colors.ink }),
            span("   →   ", { fontFamily: theme.fonts.body, fontSize: 22, color: theme.colors.gold }),
            span("后慢", { fontFamily: theme.fonts.heading, fontSize: 34, fontWeight: "bold", color: theme.colors.ink }),
          ],
          textStyle: { lineHeight: 1.4, letterSpacing: 1 },
        }),
      }),
      text({
        frame: [944, 450, 266, 76],
        text: "前几泡快注快出；往后每泡逐渐延长。\n苦涩时，先缩短时间，或降低水温。",
        textStyle: { base: theme.textStyles.bodySm, fontSize: 14.5, lineHeight: 1.72, color: theme.colors.inkSoft },
      }),
      rect({ frame: [72, 634, 1136, 1], style: { fill: { color: theme.colors.line!, opacity: 0.8 } } }),
      text({
        frame: [72, 643, 820, 18],
        text: "参考：科普中国《万能泡茶公式！》（2025）· 参数随茶品、器具与口味调整",
        textStyle: { base: theme.textStyles.note, fontSize: 10.5, color: theme.colors.muted },
      }),
      text({
        frame: [908, 643, 300, 18],
        text: "摄影 / 荼兰 DSGC · Pexels",
        textAlign: "right",
        textStyle: { base: theme.textStyles.note, fontSize: 10, color: theme.colors.muted },
      }),
      footer(10),
    ],
  });
}
