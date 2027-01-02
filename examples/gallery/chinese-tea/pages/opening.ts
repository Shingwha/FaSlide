import { defineSlide, type Slide, picture, rect, path, text, type PathCommand } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer } from "../ui/base";

const leafCommands: PathCommand[] = [
  { type: "M", x: 305, y: 12 },
  { type: "C", c1x: 430, c1y: 100, c2x: 545, c2y: 260, x: 548, y: 420 },
  { type: "C", c1x: 552, c1y: 586, c2x: 448, c2y: 712, x: 305, y: 828 },
  { type: "C", c1x: 180, c1y: 716, c2x: 52, c2y: 586, x: 50, y: 420 },
  { type: "C", c1x: 48, c1y: 258, c2x: 164, c2y: 104, x: 305, y: 12 },
  { type: "Z" },
];

const leafVeins: PathCommand[] = [
  { type: "M", x: 302, y: 24 },
  { type: "C", c1x: 294, c1y: 250, c2x: 298, c2y: 600, x: 305, y: 816 },
  { type: "M", x: 301, y: 332 },
  { type: "C", c1x: 250, c1y: 306, c2x: 190, c2y: 280, x: 140, y: 246 },
  { type: "M", x: 301, y: 332 },
  { type: "C", c1x: 360, c1y: 304, c2x: 425, c2y: 278, x: 480, y: 244 },
  { type: "M", x: 300, y: 486 },
  { type: "C", c1x: 236, c1y: 470, c2x: 172, c2y: 456, x: 106, y: 436 },
  { type: "M", x: 300, y: 486 },
  { type: "C", c1x: 368, c1y: 470, c2x: 432, c2y: 456, x: 500, y: 434 },
  { type: "M", x: 301, y: 624 },
  { type: "C", c1x: 248, c1y: 628, c2x: 194, c2y: 642, x: 142, y: 666 },
  { type: "M", x: 301, y: 624 },
  { type: "C", c1x: 360, c1y: 630, c2x: 416, c2y: 644, x: 470, y: 670 },
];

const pillars = [
  { index: "01", name: "草木", desc: "给风味以来处" },
  { index: "02", name: "人手", desc: "给叶子以性格" },
  { index: "03", name: "时间", desc: "给茶汤以回响" },
];

export function openingSlide(): Slide {
  return defineSlide({
    id: "opening",
    background: theme.colors.bg,
    notes: "开篇命题：“茶”字拆开，是草、人、木——人在草木间。茶不止于解渴，而是草木、人手与时间共同写成的作品。右侧叶片形窗口内为上海茶席实拍（摄影：HAI MU，Pexels）。",
    transition: { effect: "fade", duration: 520 },
    children: [
      picture({
        src: "assets/images/tea_table.jpg",
        frame: [778, 14, 574, 760],
        objectFit: "cover",
        alt: "俯拍中式茶席：白瓷茶壶、茶杯、茶点与小番茄盛在竹制茶盘上。",
        style: { clip: { kind: "path", viewBox: { width: 600, height: 840 }, commands: leafCommands } },
      }),
      path({
        frame: [778, 14, 574, 760],
        viewBox: { width: 600, height: 840 },
        commands: leafVeins,
        style: {
          fill: "none",
          stroke: { color: "#FFF6E1", width: 1.15, opacity: 0.36, linecap: "round", linejoin: "round" },
        },
      }),
      eyebrow("02   /   人在草木间"),
      text({
        frame: [72, 104, 650, 170],
        text: "茶，\n是人在草木间。",
        textStyle: {
          base: theme.textStyles.h1,
          fontSize: 60,
          lineHeight: 1.24,
          letterSpacing: 2,
        },
      }),
      text({
        frame: [74, 292, 580, 96],
        text: "草木是天地的笔触，人是手艺的转译；\n茶，是二者之间最温柔的相遇。",
        textStyle: {
          base: theme.textStyles.lead,
          fontSize: 21,
          lineHeight: 1.72,
          letterSpacing: 0.6,
        },
      }),
      rect({ frame: [74, 426, 568, 1], style: { fill: theme.colors.line } }),
      ...pillars.flatMap((p, i) => {
        const x = 72 + i * 210;
        return [
          text({
            frame: [x, 450, 48, 24],
            text: p.index,
            textStyle: { base: theme.textStyles.folio, fontSize: 15, color: theme.colors.gold, letterSpacing: 1.4 },
          }),
          text({
            frame: [x, 476, 190, 42],
            text: p.name,
            textStyle: { base: theme.textStyles.h3, fontSize: 30, lineHeight: 1.3 },
          }),
          text({
            frame: [x, 526, 196, 24],
            text: p.desc,
            textStyle: { base: theme.textStyles.bodySm, fontSize: 14, color: theme.colors.muted },
          }),
        ];
      }),
      text({
        frame: [72, 610, 560, 30],
        text: "“茶者，南方之嘉木也。”",
        textStyle: {
          base: theme.textStyles.quote,
          fontSize: 19,
          color: theme.colors.primary,
          letterSpacing: 1,
        },
      }),
      text({
        frame: [378, 616, 300, 22],
        text: "—— 陆羽《茶经》",
        textStyle: { base: theme.textStyles.note, color: theme.colors.muted },
      }),
      footer(2, { width: 610 }),
    ],
  });
}
