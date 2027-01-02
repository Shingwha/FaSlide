import { line, rect, text } from "@faslide/sdk";
import { polyNode } from "../lib/shapes";
import theme from "../theme";
import { bookSlide } from "../ui/frame";

const K = {
  cobalt: "#2F4BDE",
  coral: "#D9573F",
  coralLight: "#EDA38F",
  ochre: "#D9A441",
  ink: "#1F2420",
  panel: "#FFFFFF",
  line: "#CFD5D1",
} as const;

interface CardSpec {
  id: string;
  label: string;
  title: string;
  caption: string;
  x: number;
}

const cards: CardSpec[] = [
  { id: "cut", label: "01 / CUT", title: "切开", caption: "沿一条线剪开：只是分成两块，总面积不变。", x: 56 },
  { id: "move", label: "02 / MOVE", title: "移动", caption: "平移、旋转或翻转：形状和面积都没有改变。", x: 432 },
  { id: "compare", label: "03 / COMPARE", title: "比较", caption: "摆法不同，面积相同：等号就成立了。", x: 808 },
];

function cardDiagram(card: CardSpec, y: number) {
  const { x } = card;
  if (card.id === "cut") {
    return [
      polyNode("rule-cut-a", [[x + 108, y + 96], [x + 228, y + 96], [x + 108, y + 216]], K.cobalt),
      polyNode("rule-cut-b", [[x + 228, y + 96], [x + 228, y + 216], [x + 108, y + 216]], K.coralLight),
      line({ id: "rule-cut-line", from: [x + 108, y + 216], to: [x + 228, y + 96], style: { stroke: { color: K.ink, width: 1.6, dasharray: "5 5" } } }),
    ];
  }
  if (card.id === "move") {
    return [
      rect({ id: "rule-move-a", frame: [x + 56, y + 126, 72, 72], style: { fill: K.coral, stroke: "none" } }),
      line({ id: "rule-move-arrow", from: [x + 144, y + 162], to: [x + 236, y + 162], style: { stroke: { color: K.ink, width: 2 } }, endArrow: "triangle" }),
      rect({ id: "rule-move-b", frame: [x + 244, y + 126, 72, 72], style: { fill: K.cobalt, stroke: "none" } }),
    ];
  }
  return [
    rect({ id: "rule-compare-a", frame: [x + 40, y + 124, 96, 64], style: { fill: K.coral, stroke: "none" } }),
    text({ id: "rule-compare-eq", frame: [x + 146, y + 126, 44, 52], text: "=", textStyle: { fontFamily: theme.fonts.heading, fontSize: 38, lineHeight: 1.0, color: K.ink }, textAlign: "center" }),
    rect({ id: "rule-compare-b", frame: [x + 200, y + 108, 64, 96], style: { fill: K.cobalt, stroke: "none" } }),
  ];
}

export function rulesSlide() {
  const cardY = 268;
  return bookSlide({
    id: "rules",
    label: "PROOFS WITHOUT WORDS / 无字证明 / HOW TO READ",
    page: "02 / 12",
    notes: [
      "How to read the book: every proof only cuts, moves, and compares pieces of equal area.",
      "Click each proof page to reveal the steps; all shapes are native and editable.",
    ].join("\n"),
    children: [
      text({ id: "rules-title", frame: [56, 76, 760, 56], text: "看图，就够了", textStyle: theme.textStyles.cjkTitle }),
      text({ id: "rules-subtitle", frame: [56, 132, 760, 34], text: "The rules of the game", textStyle: theme.textStyles.latin }),
      text({
        id: "rules-intro",
        frame: [56, 176, 1088, 60],
        text: "无字证明只做三件事：切开、移动、比较。面积不变，结论就藏在摆放方式里。点击每一页，图形会按步骤就位。",
        textStyle: { base: theme.textStyles.cjkBody, fontSize: 18 },
      }),
      ...cards.flatMap((card) => [
        rect({ id: `rule-card-${card.id}`, frame: [card.x, cardY, 336, 348], style: { fill: K.panel, stroke: { color: K.line, width: 1 } } }),
        text({ id: `rule-label-${card.id}`, frame: [card.x + 22, cardY + 18, 292, 18], text: card.label, textStyle: theme.textStyles.labelStrong }),
        text({ id: `rule-title-${card.id}`, frame: [card.x + 22, cardY + 40, 292, 36], text: card.title, textStyle: { fontFamily: theme.fonts.body, fontSize: 24, lineHeight: 1.3, color: theme.colors.ink } }),
        ...cardDiagram(card, cardY),
        text({ id: `rule-caption-${card.id}`, frame: [card.x + 22, cardY + 272, 292, 60], text: card.caption, textStyle: theme.textStyles.cjkSmall }),
      ]),
      rect({ id: "rules-legend-a", frame: [318, 650, 16, 16], style: { fill: K.cobalt, stroke: "none" } }),
      text({ id: "rules-legend-a-text", frame: [342, 646, 160, 24], text: "同色 = 同一块", textStyle: theme.textStyles.cjkSmall }),
      rect({ id: "rules-legend-b", frame: [508, 650, 16, 16], style: { fill: K.coral, stroke: "none" } }),
      text({ id: "rules-legend-b-text", frame: [532, 646, 180, 24], text: "每步只做一件事", textStyle: theme.textStyles.cjkSmall }),
      rect({ id: "rules-legend-c", frame: [728, 650, 16, 16], style: { fill: K.ochre, stroke: "none" } }),
      text({ id: "rules-legend-c-text", frame: [752, 646, 160, 24], text: "面积始终不变", textStyle: theme.textStyles.cjkSmall }),
    ],
  });
}
