import { defineSlide, type Slide, path, ellipse, rect, text, paragraph, span } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer } from "../ui/base";
import { teaTypes } from "../data/content";

const rowCenters = [212, 286, 360, 434, 508, 582];

interface CraftRow {
  name: string;
  chain: readonly (readonly [string, boolean])[];
  note: string;
}

const rows: readonly CraftRow[] = [
  { name: "绿茶", chain: [["杀青", true], [" → 揉捻 → 干燥", false]], note: "以高温定住鲜爽" },
  { name: "白茶", chain: [["萎凋", true], [" → 干燥", false]], note: "少做一步，留住清甜毫香" },
  { name: "黄茶", chain: [["杀青", false], [" → ", false], ["闷黄", true], [" → 干燥", false]], note: "趁热闷黄，酿出甜醇" },
  { name: "乌龙茶", chain: [["萎凋", false], [" → ", false], ["做青", true], [" → 杀青", false]], note: "做青定香，焙火添层次" },
  { name: "红茶", chain: [["萎凋", false], [" → 揉捻 → ", false], ["发酵", true]], note: "氧化转色，酿出蜜甜" },
  { name: "黑茶", chain: [["杀青", false], [" → ", false], ["渥堆", true], [" → 干燥", false]], note: "渥堆之后，陈香渐显" },
];

const branchCommands = [
  { type: "M" as const, x: 220, y: 381 },
  { type: "L" as const, x: 284, y: 381 },
  { type: "M" as const, x: 284, y: 212 },
  { type: "L" as const, x: 284, y: 582 },
  ...rowCenters.flatMap((y) => [
    { type: "M" as const, x: 284, y },
    { type: "L" as const, x: 356, y },
  ]),
];

export function craftSlide(): Slide {
  return defineSlide({
    id: "craft",
    background: theme.colors.bg,
    notes: "制茶路线为简化示意：六大茶类的关键差别在工艺路径。绿茶以杀青定住鲜爽；白茶经萎凋、干燥，最少干预；黄茶以闷黄形成甜醇；乌龙茶以做青形成花果香；红茶经发酵转色生甜；黑茶经渥堆形成陈香。具体工序以 GB/T 30766—2014 对各茶类的定义为准（如黄茶还包括揉捻，乌龙茶还包括揉捻、干燥，红茶还包括揉捻、干燥）。",
    transition: { effect: "fade", duration: 520 },
    children: [
      eyebrow("06   /   制茶"),
      text({ frame: [72, 74, 1040, 76], text: "风味，在工艺里分岔", textStyle: theme.textStyles.h1 }),
      text({
        frame: [74, 145, 950, 30],
        text: "同一片鲜叶，因关键工序的不同，走向六种风味。",
        textStyle: { base: theme.textStyles.body, fontSize: 17, color: theme.colors.inkSoft },
      }),
      path({
        frame: [0, 0, 1280, 720],
        viewBox: { width: 1280, height: 720 },
        commands: branchCommands,
        style: {
          fill: "none",
          stroke: { color: theme.colors.gold!, width: 1.6, opacity: 0.62, linecap: "round", linejoin: "round" },
        },
      }),
      ...rowCenters.map((y) =>
        ellipse({
          frame: [281, y - 3, 6, 6],
          style: { fill: theme.colors.gold, stroke: "none" },
        }),
      ),
      ellipse({
        frame: [92, 323, 116, 116],
        style: {
          fill: {
            kind: "radialGradient",
            stops: [
              { position: 0, color: "#3B6E5A" },
              { position: 0.62, color: "#1F4A3A" },
              { position: 1, color: "#123429" },
            ],
          },
          stroke: { color: "#D9C9A6", width: 1.2, opacity: 0.55 },
          boxShadow: { color: "#1D2E26", blur: 24, offsetY: 10, opacity: 0.16 },
        },
        textFrame: {
          text: "鲜叶",
          textStyle: {
            fontFamily: theme.fonts.heading,
            fontSize: 31,
            fontWeight: "bold",
            lineHeight: 1.2,
            letterSpacing: 2,
            color: theme.colors.onDark,
          },
          textAlign: "center",
          verticalAnchor: "middle",
        },
      }),
      text({
        frame: [72, 459, 156, 22],
        text: "采摘之后",
        textAlign: "center",
        textStyle: { base: theme.textStyles.eyebrow, fontWeight: "normal", fontSize: 11, letterSpacing: 2.4, color: theme.colors.gold },
      }),
      ...rows.flatMap((row, i) => {
        const y = rowCenters[i]!;
        const colors = teaTypes[i]!.colors;
        return [
          ellipse({
            frame: [372, y - 17, 34, 34],
            style: {
              fill: {
                kind: "radialGradient",
                stops: [
                  { position: 0, color: colors[0]! },
                  { position: 0.6, color: colors[1]! },
                  { position: 1, color: colors[2]! },
                ],
              },
              stroke: { color: "#FFFFFF", width: 1, opacity: 0.55 },
            },
          }),
          text({
            frame: [420, y - 23, 150, 46],
            text: row.name,
            verticalAnchor: "middle",
            textStyle: {
              fontFamily: theme.fonts.heading,
              fontSize: 26,
              fontWeight: "bold",
              lineHeight: 1.3,
              letterSpacing: 1,
              color: theme.colors.ink,
            },
          }),
          text({
            frame: [580, y - 20, 370, 40],
            text: paragraph({
              parts: row.chain.map(([value, hot]) =>
                hot
                  ? span(value, { color: theme.colors.primary, fontWeight: "bold" })
                  : span(value, { color: theme.colors.inkSoft }),
              ),
              textStyle: { base: theme.textStyles.body, fontSize: 17.5, lineHeight: 1.5 },
            }),
            verticalAnchor: "middle",
          }),
          text({
            frame: [964, y - 16, 240, 32],
            text: row.note,
            verticalAnchor: "middle",
            textStyle: { base: theme.textStyles.bodySm, fontSize: 14.5, lineHeight: 1.6, color: theme.colors.muted },
          }),
          i < rows.length - 1
            ? rect({
                frame: [374, y + 37, 822, 1],
                style: { fill: { color: theme.colors.line!, opacity: 0.85 } },
              })
            : null,
        ];
      }),
      text({
        frame: [72, 630, 1070, 18],
        text: "工艺路线为简化示意，颜色越深表示常见发酵程度越重 · 分类依据 GB/T 30766—2014《茶叶分类》",
        textStyle: { base: theme.textStyles.note, fontSize: 10.5, color: theme.colors.muted },
      }),
      footer(6),
    ],
  });
}
