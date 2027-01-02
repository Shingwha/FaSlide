import { defineSlide, type Slide, path, ellipse, text } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer } from "../ui/base";

function cubic(t: number, p0: number, p1: number, p2: number, p3: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

const TS = [0.12, 0.4, 0.63, 0.86];
const nodeX = TS.map((t) => cubic(t, 80, 380, 760, 1200));
const nodeY = TS.map((t) => cubic(t, 465, 530, 205, 300));

const chapters = [
  {
    index: "01",
    name: "山场",
    ref: "P.04",
    accent: "#1F4A3A",
    numColor: "#F7F4EA",
    desc: "纬度、海拔与云雾，\n决定风味从哪里出发。",
  },
  {
    index: "02",
    name: "时间",
    ref: "P.05",
    accent: "#B18A4D",
    numColor: "#14231E",
    desc: "唐煮、宋点、明清撮泡，\n茶一直换着方式被喝下。",
  },
  {
    index: "03",
    name: "手艺",
    ref: "P.06–07",
    accent: "#B3462F",
    numColor: "#FBF4E7",
    desc: "杀青、做青、发酵、渥堆，\n把一片叶子引向六种性格。",
  },
  {
    index: "04",
    name: "杯盏",
    ref: "P.08–11",
    accent: "#0B211A",
    numColor: "#F7F4EA",
    desc: "礼、器、水与感官，\n把山场与手艺交到你手中。",
  },
] as const;

export function journeySlide(): Slide {
  return defineSlide({
    id: "journey",
    background: theme.colors.bg,
    notes: "全篇总览：以“四重门”串起四个章节——山场（P.04）、时间（P.05）、手艺（P.06–07）、杯盏（P.08–11）。这条金色曲线既是阅读路线，也是一杯茶从土地走向日常的路径。",
    transition: { effect: "fade", duration: 520 },
    children: [
      eyebrow("03   /   四重门"),
      text({ frame: [72, 74, 1060, 76], text: "一杯茶，要走过四重门", textStyle: theme.textStyles.h1 }),
      text({
        frame: [74, 145, 960, 30],
        text: "从山场到杯盏，风土、时间、手艺与感官，缺一不可。",
        textStyle: { base: theme.textStyles.body, fontSize: 17, color: theme.colors.inkSoft },
      }),
      path({
        frame: [0, 0, 1280, 720],
        viewBox: { width: 1280, height: 720 },
        commands: [
          { type: "M", x: 80, y: 465 },
          { type: "C", c1x: 380, c1y: 530, c2x: 760, c2y: 205, x: 1200, y: 300 },
        ],
        style: {
          fill: "none",
          stroke: { color: theme.colors.gold!, width: 2.4, opacity: 0.7, linecap: "round" },
        },
      }),
      ellipse({ frame: [74, 459, 12, 12], style: { fill: theme.colors.gold } }),
      ellipse({ frame: [1194, 294, 12, 12], style: { fill: theme.colors.primary } }),
      ...nodeX.flatMap((nx, i) => {
        const ny = nodeY[i]!;
        const c = chapters[i]!;
        const left = nx - 116;
        return [
          ellipse({
            frame: [nx - 52, ny - 52, 104, 104],
            style: { fill: "none", stroke: { color: c.accent, width: 1.5, opacity: 0.32 } },
          }),
          ellipse({
            frame: [nx - 34, ny - 34, 68, 68],
            style: {
              fill: c.accent,
              stroke: { color: "#F8F6EE", width: 2 },
              boxShadow: { color: "#1D2E26", blur: 22, offsetY: 8, opacity: 0.15 },
            },
            textFrame: {
              text: c.index,
              textStyle: {
                fontFamily: theme.fonts.numeral,
                fontSize: 28,
                lineHeight: 1.0,
                color: c.numColor,
              },
              textAlign: "center",
              verticalAnchor: "middle",
            },
          }),
          text({
            frame: [left, ny + 62, 100, 20],
            text: c.index,
            textStyle: { base: theme.textStyles.folio, fontSize: 12, letterSpacing: 1.4, color: theme.colors.gold },
          }),
          text({
            frame: [left + 62, ny + 63, 170, 18],
            text: c.ref,
            textAlign: "right",
            textStyle: { base: theme.textStyles.note, fontSize: 10, letterSpacing: 1.4, color: theme.colors.muted },
          }),
          text({
            frame: [left, ny + 80, 232, 44],
            text: c.name,
            textStyle: {
              fontFamily: theme.fonts.heading,
              fontSize: 36,
              fontWeight: "bold",
              lineHeight: 1.2,
              letterSpacing: 1.5,
              color: theme.colors.ink,
            },
          }),
          text({
            frame: [left, ny + 126, 232, 60],
            text: c.desc,
            textStyle: {
              base: theme.textStyles.bodySm,
              fontSize: 15,
              lineHeight: 1.68,
              color: theme.colors.inkSoft,
            },
          }),
        ];
      }),
      footer(3),
    ],
  });
}
