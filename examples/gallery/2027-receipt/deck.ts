import { Presentation, Section, Slide, line, paragraph, path, rect, roundRect, span, text, type AuthorChild, type PathCommand } from "@faslide/sdk";
import theme from "./theme";

const W = 720;
const H = 1500;
const M = 64;
const RIGHT = 656;
const PAPER = { x: 26, y: 28, w: 668, h: 1444, tooth: 11, teeth: 24 };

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

const MONTHS: readonly (readonly [string, string, number])[] = [
  ["01", "JAN", 31], ["02", "FEB", 28], ["03", "MAR", 31], ["04", "APR", 30],
  ["05", "MAY", 31], ["06", "JUN", 30], ["07", "JUL", 31], ["08", "AUG", 31],
  ["09", "SEP", 30], ["10", "OCT", 31], ["11", "NOV", 30], ["12", "DEC", 31],
];

function paperPath(): AuthorChild {
  const { x, y, w, h, tooth, teeth } = PAPER;
  const step = w / teeth;
  const commands: PathCommand[] = [{ type: "M", x, y: y + tooth }];
  for (let i = 0; i < teeth; i++) {
    commands.push({ type: "L", x: x + (i + 0.5) * step, y });
    commands.push({ type: "L", x: x + (i + 1) * step, y: y + tooth });
  }
  commands.push({ type: "L", x: x + w, y: y + h - tooth });
  for (let i = teeth - 1; i >= 0; i--) {
    commands.push({ type: "L", x: x + (i + 0.5) * step, y: y + h });
    commands.push({ type: "L", x: x + i * step, y: y + h - tooth });
  }
  commands.push({ type: "Z" });
  return path({
    id: "paper",
    frame: [0, 0, W, H],
    viewBox: { width: W, height: H },
    commands,
    style: {
      fill: theme.colors.paper!,
      stroke: "none",
      boxShadow: { color: "#000000", blur: 26, opacity: 0.16, offsetY: 10 },
    },
  });
}

function dashRule(id: string, y: number): AuthorChild {
  return line({ id, from: [M, y], to: [RIGHT, y], style: { stroke: { color: "#A7ABB3", width: 1.6, dasharray: "7 6" } } });
}

function barcode(seed: number, y: number, height: number): AuthorChild[] {
  const rnd = mulberry32(seed);
  const widths: number[] = [];
  const gaps: number[] = [];
  let total = 0;
  for (let i = 0; i < 52; i++) {
    const width = 2 + Math.floor(rnd() * 5);
    const gap = i === 51 ? 0 : 3 + Math.floor(rnd() * 4);
    widths.push(width);
    gaps.push(gap);
    total += width + gap;
  }
  let x = Math.round((W - total) / 2);
  const bars: AuthorChild[] = [];
  widths.forEach((width, index) => {
    bars.push(rect({ id: `bar-${index}`, frame: [x, y, width, height], style: { fill: theme.colors.ink!, stroke: "none" } }));
    x += width + gaps[index]!;
  });
  return bars;
}

interface ReceiptVariant {
  id: string;
  year: "2026" | "2027";
  title: string;
  serial: string;
  dateRange: string;
  status: string;
  balance: string;
  stampCn: string;
  stampEn: string;
  stampColor: `#${string}`;
  noteA: string;
  noteB: string;
  barcodeText: string;
  thanks: string;
  thanksEn: string;
  note: string;
  noteEn: string;
  seed: number;
  notes: string;
}

const FIRST: ReceiptVariant = {
  id: "receipt-2026",
  year: "2026",
  title: "2026 年度小票",
  serial: "2026-1231-2359",
  dateRange: "2026.01.01 — 2026.12.31",
  status: "已用完 USED UP",
  balance: "0 天",
  stampCn: "已用完",
  stampEn: "USED UP · 2026",
  stampColor: "#D93A2B",
  noteA: "2026 的 365 天，",
  noteB: "已全部用完。",
  barcodeText: "2026 1231 2359",
  thanks: "谢谢惠顾 · 欢迎再来",
  thanksEn: "THANK YOU · SEE YOU IN 2027",
  note: "时间商品，概不退换。",
  noteEn: "NO REFUNDS · NO RETURNS",
  seed: 20261231,
  notes: "THE RECEIPT — card 01 / 02. 2026 is itemised as its twelve months (31+28+31+30+31+30+31+31+30+31+30+31 = 365 days) and stamped 已用完 / USED UP. All shapes and text are native; the paper edge, dashed rules, barcode and stamp are generated in TypeScript.",
};

const SECOND: ReceiptVariant = {
  id: "receipt-2027",
  year: "2027",
  title: "2027 年度小票",
  serial: "2027-0101-0000",
  dateRange: "2027.01.01 — 2027.12.31",
  status: "全新 UNUSED",
  balance: "365 天",
  stampCn: "未使用",
  stampEn: "UNUSED · 2027",
  stampColor: "#1F3BFF",
  noteA: "2027 的 365 天，",
  noteB: "一天都还没用。",
  barcodeText: "2027 0101 0000",
  thanks: "请妥善保管 · 慢慢使用",
  thanksEn: "KEEP IT SAFE · TAKE YOUR TIME",
  note: "时间商品，概不挂失。",
  noteEn: "NO LOSS REPORT · NO REISSUE",
  seed: 20270101,
  notes: "THE RECEIPT — card 02 / 02. The 2027 receipt is fresh: the same twelve months and 365 days, balance 365, stamped 未使用 / UNUSED in cobalt. Read with card 01: 2026 is used up, 2027 has not been touched.",
};

function receiptSlide(v: ReceiptVariant): Slide {
  const children: AuthorChild[] = [
    paperPath(),
    text({ id: "store", frame: [M, 60, RIGHT - M, 26], text: "跨年商店 · NEW YEAR STORE", style: theme.textStyles.store, textAlign: "center" }),
    text({ id: "title", frame: [M, 94, RIGHT - M, 48], text: v.title, style: theme.textStyles.title, textAlign: "center" }),
    text({ id: "sub", frame: [M, 146, RIGHT - M, 22], text: `RECEIPT · NO. ${v.serial}`, style: theme.textStyles.sub, textAlign: "center" }),
    dashRule("rule-1", 180),
    text({ id: "meta-1-l", frame: [M, 192, 220, 24], text: "日期 DATE", style: theme.textStyles.metaLabel }),
    text({ id: "meta-1-r", frame: [280, 192, RIGHT - 280, 24], text: v.dateRange, style: theme.textStyles.metaValue, textAlign: "end" }),
    text({ id: "meta-2-l", frame: [M, 220, 220, 24], text: "收银员 CASHIER", style: theme.textStyles.metaLabel }),
    text({ id: "meta-2-r", frame: [280, 220, RIGHT - 280, 24], text: "时间 TIME", style: theme.textStyles.metaValueBody, textAlign: "end" }),
    dashRule("rule-2", 258),
    text({ id: "col-item", frame: [M, 272, 240, 20], text: "项目 ITEM", style: theme.textStyles.colHead }),
    text({ id: "col-days", frame: [400, 272, RIGHT - 400, 20], text: "天数 DAYS", style: theme.textStyles.colHead, textAlign: "end" }),
  ];

  MONTHS.forEach(([number, en, days], index) => {
    const y = 304 + index * 43;
    children.push(
      text({
        id: `item-${number}`,
        frame: [M, y, 260, 36],
        text: [paragraph({
          parts: [
            span(number, { fontFamily: theme.fonts.display!, fontSize: 25 }),
            span(`  月 · ${en}`, { fontFamily: theme.fonts.body!, fontSize: 16, color: theme.colors.muted! }),
          ],
        })],
        style: theme.textStyles.itemName,
      }),
      line({ id: `leader-${number}`, from: [296, y + 22], to: [520, y + 22], style: { stroke: { color: "#C3C6CD", width: 2.4, dasharray: "0.1 6.5", linecap: "round" } } }),
      text({ id: `days-${number}`, frame: [520, y, 136, 36], text: String(days), style: theme.textStyles.itemDays, textAlign: "end" }),
    );
  });

  children.push(
    dashRule("rule-3", 840),
    text({ id: "total-label", frame: [M, 854, 260, 46], text: "合计 TOTAL", style: theme.textStyles.totalLabel }),
    text({
      id: "total-value",
      frame: [380, 842, 276, 54],
      text: [paragraph({ parts: [span("365", { fontFamily: theme.fonts.display!, fontSize: 36 }), span(" 天", { fontFamily: theme.fonts.body!, fontSize: 22 })] })],
      style: theme.textStyles.totalValue,
      textAlign: "end",
    }),
    text({ id: "status-l", frame: [M, 914, 220, 26], text: "状态 STATUS", style: theme.textStyles.statusLabel }),
    text({ id: "status-r", frame: [360, 914, RIGHT - 360, 26], text: v.status, style: { base: theme.textStyles.statusValue, color: v.stampColor }, textAlign: "end" }),
    text({ id: "balance-l", frame: [M, 944, 220, 26], text: "余额 BALANCE", style: theme.textStyles.statusLabel }),
    text({ id: "balance-r", frame: [360, 944, RIGHT - 360, 26], text: v.balance, style: theme.textStyles.statusValue, textAlign: "end" }),
    text({ id: "note-a", frame: [M, 1004, 270, 30], text: v.noteA, style: theme.textStyles.noteLine }),
    text({ id: "note-b", frame: [M, 1035, 270, 30], text: v.noteB, style: theme.textStyles.noteLine }),
    roundRect({ id: "stamp-outer", frame: [350, 986, 306, 116], style: { fill: "none", stroke: { color: v.stampColor, width: 3.2 }, borderRadius: 12 } }),
    roundRect({ id: "stamp-inner", frame: [360, 996, 286, 96], style: { fill: "none", stroke: { color: v.stampColor, width: 1.4 }, borderRadius: 7 } }),
    text({ id: "stamp-cn", frame: [350, 1004, 306, 54], text: v.stampCn, style: { base: theme.textStyles.stampCn, color: v.stampColor }, textAlign: "center" }),
    text({ id: "stamp-en", frame: [350, 1058, 306, 20], text: v.stampEn, style: { base: theme.textStyles.stampEn, color: v.stampColor }, textAlign: "center" }),
    ...barcode(v.seed, 1130, 94),
    text({ id: "barcode-text", frame: [M, 1234, RIGHT - M, 26], text: v.barcodeText, style: theme.textStyles.barcodeText, textAlign: "center" }),
    text({ id: "thanks", frame: [M, 1284, RIGHT - M, 34], text: v.thanks, style: theme.textStyles.thanks, textAlign: "center" }),
    text({ id: "thanks-en", frame: [M, 1324, RIGHT - M, 20], text: v.thanksEn, style: theme.textStyles.thanksEn, textAlign: "center" }),
    text({ id: "note", frame: [M, 1362, RIGHT - M, 26], text: v.note, style: theme.textStyles.note, textAlign: "center" }),
    text({ id: "note-en", frame: [M, 1394, RIGHT - M, 18], text: v.noteEn, style: theme.textStyles.noteEn, textAlign: "center" }),
    dashRule("rule-4", 1424),
    text({ id: "tail", frame: [M, 1436, RIGHT - M, 22], text: `— ${v.year} —`, style: theme.textStyles.tail, textAlign: "center" }),
  );

  return Slide({
    id: v.id,
    transition: { effect: "fade" },
    background: theme.colors.desk,
    notes: v.notes,
    children,
  });
}

export function makeDeck() {
  return Presentation({
    title: "2027 RECEIPT",
    author: "FaSlide",
    subject: "Two 2027 New Year receipts: 2026 is itemised, used up and stamped PAID; 2027 is fresh, untouched and stamped UNUSED.",
    language: "zh-CN",
    theme,
    size: { width: W, height: H },
    fontEmbedding: "subset",
    sections: [Section({
      id: "receipt",
      title: "2027 RECEIPT",
      slides: [receiptSlide(FIRST), receiptSlide(SECOND)],
    })],
  });
}

export default makeDeck();
