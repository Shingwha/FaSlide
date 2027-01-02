import { definePresentation, defineSection, defineSlide, type Slide, ellipse, line, rect, roundRect, text, type AuthorChild, type TextStyleLike } from "@faslide/sdk";
import theme from "./theme";

const W = 1500;
const H = 1000;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function barcode(seed: number, x0: number, x1: number, y: number, height: number, prefix: string): AuthorChild[] {
  const rnd = mulberry32(seed);
  const bars: AuthorChild[] = [];
  let x = x0;
  let index = 0;
  while (x < x1 - 3) {
    const width = 2 + Math.floor(rnd() * 5);
    const gap = 2 + Math.floor(rnd() * 4);
    if (x + width > x1) break;
    bars.push(rect({ id: `${prefix}-${index}`, frame: [x, y, width, height], style: { fill: theme.colors.ink!, stroke: "none" } }));
    x += width + gap;
    index++;
  }
  return bars;
}

function field(id: string, x: number, y: number, label: string, value: string, valueStyle: TextStyleLike = theme.textStyles.fieldValue!): AuthorChild[] {
  return [
    text({ id: `${id}-label`, frame: [x, y, 230, 20], text: label, textStyle: theme.textStyles.fieldLabel }),
    text({ id: `${id}-value`, frame: [x, y + 22, 230, 44], text: value, textStyle: valueStyle }),
  ];
}

function passSlide(): Slide {
  return defineSlide({
    id: "boarding-pass-card",
    transition: { effect: "fade" },
    background: theme.colors.desk,
    notes: "BOARDING PASS — card 01 / 02. Flight NY2027, one way, from 2026 to 2027: date 31 DEC 2026, boarding 23:50, gate 00:00, seat 2027. The pass, notches, dashed tear line and barcodes are native shapes.",
    children: [
      roundRect({ id: "pass", frame: [50, 110, 1400, 780], style: { fill: theme.colors.paper!, stroke: "none", borderRadius: 22, boxShadow: { color: "#000000", blur: 30, opacity: 0.14, offsetY: 10 } } }),
      ellipse({ id: "notch-top", frame: [1052, 92, 36, 36], style: { fill: theme.colors.desk!, stroke: "none" } }),
      ellipse({ id: "notch-bottom", frame: [1052, 872, 36, 36], style: { fill: theme.colors.desk!, stroke: "none" } }),
      line({ id: "tear-line", from: [1070, 130], to: [1070, 870], style: { stroke: { color: "#C6CAD2", width: 2, dasharray: "8 8" } } }),

      // Left: header
      roundRect({ id: "logo", frame: [90, 128, 24, 24], style: { fill: theme.colors.blue!, stroke: "none", borderRadius: 6 } }),
      text({ id: "airline", frame: [126, 131, 160, 28], text: "跨年航空", textStyle: theme.textStyles.airline }),
      text({ id: "airline-en", frame: [218, 133, 320, 20], text: "NEW YEAR AIRLINES", textStyle: theme.textStyles.airlineEn }),
      text({ id: "doc-type", frame: [620, 131, 410, 24], text: "BOARDING PASS · 登机牌", textStyle: theme.textStyles.docType, textAlign: "right" }),
      rect({ id: "rule-1", frame: [90, 170, 940, 1], style: { fill: theme.colors.line!, stroke: "none" } }),

      // Route
      text({ id: "from-city", frame: [82, 210, 420, 190], text: "2026", textStyle: theme.textStyles.city }),
      text({ id: "route-arrow", frame: [426, 222, 120, 96], text: "→", textStyle: theme.textStyles.arrow }),
      text({ id: "to-city", frame: [524, 210, 420, 190], text: "2027", textStyle: theme.textStyles.city }),
      text({ id: "from-label", frame: [96, 388, 260, 22], text: "FROM · 出发", textStyle: theme.textStyles.cityLabel }),
      text({ id: "to-label", frame: [538, 388, 260, 22], text: "TO · 到达", textStyle: theme.textStyles.cityLabel }),

      // Details
      ...field("f-flight", 90, 458, "航班 FLIGHT", "NY2027"),
      ...field("f-date", 330, 458, "日期 DATE", "31 DEC 2026", { base: theme.textStyles.fieldValue, fontSize: 27 }),
      ...field("f-gate", 570, 458, "登机口 GATE", "00:00"),
      ...field("f-seat", 810, 458, "座位 SEAT", "2027"),
      ...field("f-board", 90, 562, "登机时间 BOARDING", "23:50"),
      ...field("f-class", 330, 562, "舱位 CLASS", "未来", theme.textStyles.fieldValueCn),
      ...field("f-no", 570, 562, "序号 NO.", "001"),
      ...field("f-arrive", 810, 562, "到达 ARRIVAL", "01 JAN 2027", { base: theme.textStyles.fieldValue, fontSize: 27 }),

      // Note + barcode
      text({ id: "note", frame: [90, 672, 580, 24], text: "请于 23:50 前抵达登机口 · 00:00 准时起飞", textStyle: theme.textStyles.note }),
      text({ id: "note-en", frame: [700, 674, 330, 22], text: "ONE WAY · 不设返程", textStyle: theme.textStyles.noteEn, textAlign: "right" }),
      ...barcode(20261231, 90, 660, 730, 82, "bp-bar"),
      text({ id: "barcode-text", frame: [90, 822, 600, 22], text: "2026 1231 2359 NY2027", textStyle: theme.textStyles.barcode }),

      // Stub
      text({ id: "stub-label", frame: [1104, 124, 300, 18], text: "登机牌存根 · STUB", textStyle: theme.textStyles.stubLabel }),
      text({ id: "stub-big", frame: [1104, 160, 330, 52], text: "2026 → 2027", textStyle: theme.textStyles.stubBig }),
      text({ id: "s-flight-label", frame: [1104, 252, 300, 18], text: "FLIGHT 航班", textStyle: theme.textStyles.stubLabel }),
      text({ id: "s-flight-value", frame: [1104, 272, 300, 32], text: "NY2027", textStyle: theme.textStyles.stubValue }),
      text({ id: "s-seat-label", frame: [1104, 330, 300, 18], text: "SEAT 座位", textStyle: theme.textStyles.stubLabel }),
      text({ id: "s-seat-value", frame: [1104, 350, 300, 32], text: "2027", textStyle: theme.textStyles.stubValue }),
      text({ id: "s-gate-label", frame: [1104, 408, 300, 18], text: "GATE 登机口", textStyle: theme.textStyles.stubLabel }),
      text({ id: "s-gate-value", frame: [1104, 428, 300, 32], text: "00:00", textStyle: theme.textStyles.stubValue }),
      text({ id: "s-date-label", frame: [1104, 486, 300, 18], text: "DATE 日期", textStyle: theme.textStyles.stubLabel }),
      text({ id: "s-date-value", frame: [1104, 506, 300, 32], text: "31 DEC 2026", textStyle: { base: theme.textStyles.stubValue, fontSize: 21 } }),
      ...barcode(20270101, 1104, 1410, 690, 86, "stub-bar"),
      text({ id: "stub-barcode-text", frame: [1104, 786, 306, 22], text: "2027 0101", textStyle: { base: theme.textStyles.barcode, fontSize: 13, letterSpacing: 3 }, textAlign: "center" }),
    ],
  });
}

function tagSlide(): Slide {
  return defineSlide({
    id: "baggage-tag-card",
    transition: { effect: "fade" },
    background: theme.colors.desk,
    notes: "BOARDING PASS — card 02 / 02, the baggage tag. Destination 2027, from 2026 on flight NY2027: contents are memories, wishes and a little courage; one piece, 365 days; handle with care.",
    children: [
      roundRect({ id: "tag", frame: [90, 230, 1320, 540], style: { fill: theme.colors.paper!, stroke: "none", borderRadius: 28, boxShadow: { color: "#000000", blur: 30, opacity: 0.14, offsetY: 10 } } }),
      ellipse({ id: "hole", frame: [152, 472, 52, 52], style: { fill: theme.colors.desk!, stroke: { color: "#C6CAD2", width: 2 } } }),

      // Left content
      text({ id: "tag-title", frame: [250, 260, 500, 22], text: "行李牌 · BAGGAGE TAG", textStyle: theme.textStyles.tagTitle }),
      text({ id: "tag-to-label", frame: [250, 296, 300, 20], text: "TO · 目的地", textStyle: theme.textStyles.fieldLabel }),
      text({ id: "tag-big", frame: [244, 342, 760, 210], text: "2027", textStyle: theme.textStyles.tagBig }),
      text({ id: "tag-from", frame: [250, 502, 720, 34], text: "FROM 2026 · FLIGHT NY2027", textStyle: theme.textStyles.tagLine }),
      text({ id: "tag-contents", frame: [250, 556, 720, 34], text: "内物：回忆、愿望、一点点勇气", textStyle: theme.textStyles.tagCn }),
      text({ id: "tag-meta", frame: [250, 604, 720, 34], text: "件数 1 件 · 重量 365 天", textStyle: theme.textStyles.tagCnSoft }),
      ...barcode(20270102, 250, 690, 656, 64, "tag-bar"),
      text({ id: "tag-barcode-text", frame: [250, 728, 440, 22], text: "2027 0101 0000", textStyle: { base: theme.textStyles.barcode, fontSize: 13, letterSpacing: 3 } }),

      // Right caution block
      text({ id: "caution", frame: [1010, 306, 360, 60], text: "小心轻放", textStyle: theme.textStyles.caution }),
      text({ id: "caution-en", frame: [1010, 380, 360, 22], text: "HANDLE WITH CARE", textStyle: theme.textStyles.cautionEn }),
      text({ id: "caution-note", frame: [1010, 418, 360, 30], text: "请勿倒置 · 请勿淋湿 · 请勿催更", textStyle: { base: theme.textStyles.note, fontSize: 19 } }),
      rect({ id: "tag-rule", frame: [1010, 478, 360, 1], style: { fill: theme.colors.line!, stroke: "none" } }),
      text({ id: "r-from-label", frame: [1010, 496, 200, 20], text: "寄件人 FROM", textStyle: theme.textStyles.miniLabel }),
      text({ id: "r-from-value", frame: [1010, 516, 200, 32], text: "2026", textStyle: theme.textStyles.miniValue }),
      text({ id: "r-to-label", frame: [1190, 496, 180, 20], text: "收件人 TO", textStyle: theme.textStyles.miniLabel }),
      text({ id: "r-to-value", frame: [1190, 516, 180, 32], text: "你", textStyle: { base: theme.textStyles.miniValue, fontFamily: theme.fonts.body! } }),
      text({ id: "r-no-label", frame: [1010, 582, 200, 20], text: "运单号 NO.", textStyle: theme.textStyles.miniLabel }),
      text({ id: "r-no-value", frame: [1010, 602, 360, 32], text: "NY2027-0101", textStyle: theme.textStyles.miniValue }),
    ],
  });
}

export function makeDeck() {
  return definePresentation({
    title: "2027 BOARDING PASS",
    author: "FaSlide",
    subject: "A two-page New Year boarding pass: flight NY2027 from 2026 to 2027, one way, gate 00:00, plus a baggage tag that says handle with care.",
    language: "zh-CN",
    theme,
    size: { width: W, height: H },
    fontEmbedding: "subset",
    sections: [defineSection({
      id: "boarding-pass",
      title: "2027 BOARDING PASS",
      slides: [passSlide(), tagSlide()],
    })],
  });
}

export default makeDeck();
