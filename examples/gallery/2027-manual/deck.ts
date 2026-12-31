import { Presentation, Section, Slide, ellipse, line, paragraph, path, rect, roundRect, span, text, type AuthorChild, type PathCommand } from "@faslide/sdk";
import theme from "./theme";

const W = 1200;
const H = 1500;
const M = 88;
const CW = 1024;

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

function barcode(seed: number, x0: number, x1: number, y: number, height: number): AuthorChild[] {
  const rnd = mulberry32(seed);
  const bars: AuthorChild[] = [];
  let x = x0;
  let index = 0;
  while (x < x1 - 3) {
    const width = 2 + Math.floor(rnd() * 5);
    const gap = 2 + Math.floor(rnd() * 4);
    if (x + width > x1) break;
    bars.push(rect({ id: `bar-${index}`, frame: [x, y, width, height], style: { fill: theme.colors.ink!, stroke: "none" } }));
    x += width + gap;
    index++;
  }
  return bars;
}

function header(page: string): AuthorChild[] {
  return [
    text({
      id: "header-left",
      frame: [M, 70, 760, 22],
      text: [paragraph({
        parts: [
          span("2027 使用说明书", { fontFamily: theme.fonts.body!, fontSize: 15, letterSpacing: 2 }),
          span("  ·  USER MANUAL", { fontFamily: theme.fonts.display! }),
        ],
      })],
      style: theme.textStyles.header,
    }),
    text({ id: "header-right", frame: [M + CW - 140, 70, 140, 22], text: page, style: { base: theme.textStyles.header, color: theme.colors.muted! }, textAlign: "end" }),
    rect({ id: "header-rule", frame: [M, 108, CW, 1], style: { fill: theme.colors.line!, stroke: "none" } }),
  ];
}

function footer(): AuthorChild[] {
  return [
    rect({ id: "footer-rule", frame: [M, 1418, CW, 1], style: { fill: theme.colors.line!, stroke: "none" } }),
    text({ id: "footer-left", frame: [M, 1434, 700, 18], text: "FASLIDE — USER MANUAL 2027", style: theme.textStyles.footer }),
    text({ id: "footer-right", frame: [M + CW - 140, 1434, 140, 18], text: "2027", style: theme.textStyles.footer, textAlign: "end" }),
  ];
}

function iconBox(cx: number, cy: number): AuthorChild[] {
  return [
    rect({ id: "icon-box-body", frame: [cx - 95, cy - 25, 190, 120], style: { fill: "none", stroke: { color: theme.colors.ink!, width: 6 }, borderRadius: 4 } }),
    line({ id: "icon-box-flap-l", from: [cx - 95, cy - 25], to: [cx - 140, cy - 75], style: { stroke: { color: theme.colors.ink!, width: 6, linecap: "round" } } }),
    line({ id: "icon-box-flap-r", from: [cx + 95, cy - 25], to: [cx + 140, cy - 75], style: { stroke: { color: theme.colors.ink!, width: 6, linecap: "round" } } }),
    line({ id: "icon-box-flap-l2", from: [cx - 95, cy - 25], to: [cx - 50, cy - 60], style: { stroke: { color: theme.colors.ink!, width: 6, linecap: "round" } } }),
    line({ id: "icon-box-flap-r2", from: [cx + 95, cy - 25], to: [cx + 50, cy - 60], style: { stroke: { color: theme.colors.ink!, width: 6, linecap: "round" } } }),
    text({ id: "icon-box-text", frame: [cx - 95, cy + 16, 190, 48], text: "2027", style: theme.textStyles.iconText, textAlign: "center" }),
  ];
}

function iconSun(cx: number, cy: number): AuthorChild[] {
  const nodes: AuthorChild[] = [
    ellipse({ id: "icon-sun-core", frame: [cx - 52, cy - 52, 104, 104], style: { fill: "none", stroke: { color: theme.colors.ink!, width: 6 } } }),
    text({ id: "icon-sun-text", frame: [cx - 52, cy - 52, 104, 104], text: "24h", style: { base: theme.textStyles.iconText, fontSize: 34 }, textAlign: "center", verticalAnchor: "middle" }),
  ];
  for (let k = 0; k < 8; k++) {
    const angle = (k * Math.PI) / 4;
    nodes.push(line({
      id: `icon-sun-ray-${k}`,
      from: [cx + Math.cos(angle) * 74, cy + Math.sin(angle) * 74],
      to: [cx + Math.cos(angle) * 106, cy + Math.sin(angle) * 106],
      style: { stroke: { color: theme.colors.ink!, width: 6, linecap: "round" } },
    }));
  }
  return nodes;
}

function iconPage(cx: number, cy: number): AuthorChild[] {
  const page: PathCommand[] = [
    { type: "M", x: cx - 70, y: cy - 90 },
    { type: "L", x: cx + 30, y: cy - 90 },
    { type: "L", x: cx + 70, y: cy - 50 },
    { type: "L", x: cx + 70, y: cy + 90 },
    { type: "L", x: cx - 70, y: cy + 90 },
    { type: "Z" },
  ];
  return [
    path({ id: "icon-page-outline", frame: [0, 0, W, H], viewBox: { width: W, height: H }, commands: page, style: { fill: "none", stroke: { color: theme.colors.ink!, width: 6, linejoin: "round" } } }),
    line({ id: "icon-page-fold-1", from: [cx + 30, cy - 90], to: [cx + 30, cy - 50], style: { stroke: { color: theme.colors.ink!, width: 6 } } }),
    line({ id: "icon-page-fold-2", from: [cx + 30, cy - 50], to: [cx + 70, cy - 50], style: { stroke: { color: theme.colors.ink!, width: 6 } } }),
    line({ id: "icon-page-x1", from: [cx + 18, cy + 26], to: [cx + 74, cy + 82], style: { stroke: { color: theme.colors.blue!, width: 10, linecap: "round" } } }),
    line({ id: "icon-page-x2", from: [cx + 74, cy + 26], to: [cx + 18, cy + 82], style: { stroke: { color: theme.colors.blue!, width: 10, linecap: "round" } } }),
  ];
}

function iconCalendar(cx: number, cy: number): AuthorChild[] {
  return [
    roundRect({ id: "icon-cal-body", frame: [cx - 85, cy - 75, 170, 165], style: { fill: "none", stroke: { color: theme.colors.ink!, width: 6 }, borderRadius: 10 } }),
    line({ id: "icon-cal-head", from: [cx - 85, cy - 35], to: [cx + 85, cy - 35], style: { stroke: { color: theme.colors.ink!, width: 6 } } }),
    roundRect({ id: "icon-cal-ring-l", frame: [cx - 45, cy - 92, 12, 32], style: { fill: theme.colors.ink!, stroke: "none", borderRadius: 6 } }),
    roundRect({ id: "icon-cal-ring-r", frame: [cx + 33, cy - 92, 12, 32], style: { fill: theme.colors.ink!, stroke: "none", borderRadius: 6 } }),
    text({ id: "icon-cal-text", frame: [cx - 80, cy - 22, 160, 64], text: "31", style: theme.textStyles.iconTextBig, textAlign: "center" }),
    text({ id: "icon-cal-dec", frame: [cx - 80, cy + 48, 160, 18], text: "DEC", style: theme.textStyles.iconTextSm, textAlign: "center" }),
  ];
}

interface Step {
  label: string;
  note: string;
  icon: (cx: number, cy: number) => AuthorChild[];
}

const STEPS: readonly Step[] = [
  { label: "打开包装", note: "1 月 1 日 00:00，准时拆封。", icon: iconBox },
  { label: "每日使用", note: "一天一次，每次 24 小时。", icon: iconSun },
  { label: "请勿折叠", note: "请勿折叠，请勿虚度。", icon: iconPage },
  { label: "用完即止", note: "有效期 365 天，12 月 31 日到期。", icon: iconCalendar },
];

function stepsSlide(): Slide {
  const nodes: AuthorChild[] = [
    ...header("01 / 02"),
    text({ id: "title", frame: [M, 136, 900, 78], text: "2027 使用说明书", style: theme.textStyles.title }),
    text({ id: "title-en", frame: [M, 224, 700, 20], text: "USER MANUAL · 4 STEPS", style: theme.textStyles.titleEn }),
  ];

  STEPS.forEach((step, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = M + col * 524;
    const y = 272 + row * 520;
    const cx = x + 250;
    const cy = y + 206;
    nodes.push(
      roundRect({ id: `panel-${index + 1}`, frame: [x, y, 500, 500], style: { fill: theme.colors.panel!, stroke: "none", borderRadius: 24 } }),
      text({ id: `step-no-${index + 1}`, frame: [x + 34, y + 26, 80, 70], text: String(index + 1), style: theme.textStyles.stepNo }),
      ...step.icon(cx, cy),
      text({ id: `step-label-${index + 1}`, frame: [x + 34, y + 384, 432, 40], text: step.label, style: theme.textStyles.stepLabel }),
      text({ id: `step-note-${index + 1}`, frame: [x + 34, y + 434, 432, 30], text: step.note, style: theme.textStyles.stepNote }),
    );
  });

  nodes.push(...footer());
  return Slide({
    id: "manual-steps",
    transition: { effect: "fade" },
    background: theme.colors.paper,
    notes: "USER MANUAL 2027 — card 01 / 02. Four illustrated steps: open the package on 1 January 00:00, use once a day for 24 hours, do not fold, expires after 365 days on 31 December. Icons are native lines, paths, ellipses and text.",
    children: nodes,
  });
}

interface PackItem {
  qty: string;
  label: string;
  note: string;
}

const PACK: readonly PackItem[] = [
  { qty: "×1", label: "2027 · 一整年", note: "全新未拆封，请从 1 月 1 日 00:00 开始使用。" },
  { qty: "365", label: "天 · DAYS", note: "每天 24 小时，含全部周末与节假日。" },
  { qty: "12", label: "个月 · MONTHS", note: "一月到十二月，按月发放，不可预支。" },
  { qty: "104", label: "天周末 · WEEKEND DAYS", note: "52 个周六，加 52 个周日。" },
  { qty: "1", label: "个全新的开始", note: "说明书仅供参考；怎么写，你说了算。" },
  { qty: "0", label: "粒后悔药", note: "本产品不含后悔药，请放心使用。" },
];

function packSlide(): Slide {
  const nodes: AuthorChild[] = [
    ...header("02 / 02"),
    text({ id: "title", frame: [M, 136, 900, 78], text: "包装清单", style: theme.textStyles.title }),
    text({ id: "title-en", frame: [M, 224, 700, 20], text: "PACKAGE CONTENTS", style: theme.textStyles.titleEn }),
  ];

  PACK.forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = M + col * 524;
    const y = 272 + row * 296;
    nodes.push(
      text({ id: `item-qty-${index + 1}`, frame: [x, y, 480, 76], text: item.qty, style: theme.textStyles.itemQty }),
      text({ id: `item-label-${index + 1}`, frame: [x, y + 86, 490, 36], text: item.label, style: theme.textStyles.itemLabel }),
      text({ id: `item-note-${index + 1}`, frame: [x, y + 132, 490, 56], text: item.note, style: theme.textStyles.itemNote }),
      rect({ id: `item-rule-${index + 1}`, frame: [x, y + 212, 500, 1], style: { fill: theme.colors.line!, stroke: "none" } }),
    );
  });

  nodes.push(
    ...barcode(20270101, M, 620, 1214, 78),
    text({ id: "barcode-text", frame: [M, 1302, 520, 22], text: "2027 0101 3650", style: theme.textStyles.barcodeText }),
    text({ id: "made-in", frame: [600, 1224, 512, 22], text: "MADE IN TIME · 跨年制造", style: theme.textStyles.madeIn, textAlign: "end" }),
    text({ id: "made-in-note", frame: [600, 1256, 512, 24], text: "检验员：时间 · 检验合格", style: theme.textStyles.madeInNote, textAlign: "end" }),
    ...footer(),
  );

  return Slide({
    id: "manual-contents",
    transition: { effect: "fade" },
    background: theme.colors.paper,
    notes: "USER MANUAL 2027 — card 02 / 02, package contents: one 2027, 365 days, 12 months, 104 weekend days (52 Saturdays + 52 Sundays — verified for 2027), one fresh start and zero regret pills.",
    children: nodes,
  });
}

export function makeDeck() {
  return Presentation({
    title: "2027 USER MANUAL",
    author: "FaSlide",
    subject: "A two-page user manual for 2027: four illustrated steps for using the year and a package contents list with 365 days, 12 months, 104 weekend days and zero regret pills.",
    language: "zh-CN",
    theme,
    size: { width: W, height: H },
    fontEmbedding: "subset",
    sections: [Section({
      id: "manual",
      title: "2027 USER MANUAL",
      slides: [stepsSlide(), packSlide()],
    })],
  });
}

export default makeDeck();
