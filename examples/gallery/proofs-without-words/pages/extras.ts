import { cell, inlineMath, paragraph, rect, table, text } from "@faslide/sdk";
import { oddSquareEmblem } from "../lib/emblem";
import theme from "../theme";
import { bookSlide, graphPanel } from "../ui/frame";

const K = {
  cobalt: "#2F4BDE",
  coral: "#D9573F",
  ochre: "#D9A441",
  sage: "#3E8E6E",
  violet: "#7A5AA6",
  ink: "#1F2420",
  panel: "#FFFFFF",
  line: "#CFD5D1",
} as const;

const emblemPalette = [K.cobalt, K.coral, K.ochre, K.sage, K.violet];

export function worksheetSlide() {
  return bookSlide({
    id: "worksheet",
    label: "PROOFS WITHOUT WORDS / 无字证明 / TRY IT",
    page: "09 / 12",
    footerLeft: "PRINT IT · DRAW ON IT · CHECK IT YOURSELF",
    notes: [
      "A worksheet page: a 7×7 grid with the first two odd-number layers filled in (1 and 3).",
      "Readers can finish the remaining layers (5, 7, 9, 11, 13) to verify 49 = 7².",
    ].join("\n"),
    children: [
      text({ id: "worksheet-title", frame: [56, 76, 760, 56], text: "轮到你了", textStyle: theme.textStyles.cjkTitle }),
      text({ id: "worksheet-subtitle", frame: [56, 132, 760, 34], text: "Try it yourself on graph paper", textStyle: theme.textStyles.latin }),
      ...graphPanel("worksheet-graph"),

      rect({ id: "worksheet-square", frame: [136, 216, 280, 280], style: { fill: "none", stroke: { color: K.ink, width: 2.5 } } }),
      rect({ id: "worksheet-ring-1", frame: [136, 216, 40, 40], style: { fill: K.cobalt, stroke: "none" } }),
      text({ id: "worksheet-ring-1-label", frame: [136, 222, 40, 28], text: "1", textStyle: { fontFamily: theme.fonts.heading, fontSize: 22, lineHeight: 1.05, color: "#FFFFFF" }, textAlign: "center" }),
      rect({ id: "worksheet-ring-2-top", frame: [136, 256, 80, 40], style: { fill: K.coral, stroke: "none" } }),
      rect({ id: "worksheet-ring-2-side", frame: [176, 216, 40, 40], style: { fill: K.coral, stroke: "none" } }),
      text({ id: "worksheet-ring-2-label", frame: [136, 262, 80, 28], text: "3", textStyle: { fontFamily: theme.fonts.heading, fontSize: 22, lineHeight: 1.05, color: "#FFFFFF" }, textAlign: "center" }),
      rect({ id: "worksheet-frame", frame: [136, 216, 280, 280], style: { fill: "none", stroke: { color: K.ink, width: 2.5 } } }),
      text({ id: "worksheet-caption", frame: [56, 666, 760, 26], text: "7×7 方格：前两层已经给出，请补完剩下的五层。", textStyle: theme.textStyles.caption, textAlign: "center" }),

      text({ id: "worksheet-challenge-label", frame: [852, 178, 292, 18], text: "CHALLENGES / 小练习", textStyle: theme.textStyles.labelStrong }),
      text({
        id: "worksheet-challenges",
        frame: [852, 206, 292, 260],
        text: [
          paragraph({ parts: ["用 5、7、9、11、13 填满 7×7 方格，验证 1+3+…+13 = 49 = 7²。"], list: { type: "number" }, textStyle: { base: theme.textStyles.cjkSmall, fontSize: 15, lineHeight: 1.7 }, spaceAfter: 8 }),
          paragraph({ parts: ["复制 6 级阶梯拼成 6×7 长方形，验证 1+2+…+6 = 21。"], list: { type: "number" }, textStyle: { base: theme.textStyles.cjkSmall, fontSize: 15, lineHeight: 1.7 }, spaceAfter: 8 }),
          paragraph({ parts: ["画 3×3 与 4×4 正方形，再拼出 5×5：9 + 16 = 25。"], list: { type: "number" }, textStyle: { base: theme.textStyles.cjkSmall, fontSize: 15, lineHeight: 1.7 } }),
        ],
      }),
      text({ id: "worksheet-hint-label", frame: [852, 496, 292, 18], text: "A HINT / 提示", textStyle: theme.textStyles.labelStrong }),
      text({ id: "worksheet-hint", frame: [852, 524, 292, 120], text: "每层 L 形都比上一层多 2 块，边长依次是 1、2、3……先数一数每层缺多少块，再动手补上。", textStyle: { base: theme.textStyles.cjkSmall, fontSize: 15, lineHeight: 1.7 } }),
      text({ id: "worksheet-tip", frame: [852, 640, 292, 70], text: "打印这一页，或在 PowerPoint 里直接复制方块来作答。", textStyle: { base: theme.textStyles.cjkSmall, fontSize: 14, color: theme.colors.muted } }),
    ],
  });
}

const proofRows = [
  { id: "odd", plate: "01", latex: "1+3+5+\\cdots+(2n-1)=n^2", move: "L 形逐层铺满正方形", page: "03" },
  { id: "arith", plate: "02", latex: "1+2+\\cdots+n=\\frac{n(n+1)}{2}", move: "两个阶梯拼成长方形", page: "04" },
  { id: "geo", plate: "03", latex: "\\frac{1}{2}+\\frac{1}{4}+\\frac{1}{8}+\\cdots=1", move: "不断取走剩下的一半", page: "05" },
  { id: "diff", plate: "04", latex: "a^2-b^2=(a-b)(a+b)", move: "切一刀，旋转，重新拼接", page: "06" },
  { id: "pyth", plate: "05", latex: "a^2+b^2=c^2", move: "四个三角形，两种摆法", page: "07" },
  { id: "circle", plate: "06", latex: "A=\\frac{1}{2}\\cdot 2\\pi r\\cdot r=\\pi r^2", move: "同心细环展开成三角形", page: "08" },
];

export function summarySlide() {
  return bookSlide({
    id: "summary",
    label: "PROOFS WITHOUT WORDS / 无字证明 / INDEX",
    page: "10 / 12",
    notes: "Index of the six proofs with native inline equations inside a native table.",
    children: [
      text({ id: "summary-title", frame: [56, 76, 760, 56], text: "六张图，六个恒等式", textStyle: theme.textStyles.cjkTitle }),
      text({ id: "summary-subtitle", frame: [56, 132, 760, 34], text: "Index of proofs", textStyle: theme.textStyles.latin }),
      table({
        id: "summary-table",
        frame: [56, 180, 1088, 424],
        columns: [{ width: 84 }, { width: 430 }, { width: 420 }, { width: 154 }],
        style: {
          header: { fill: K.ink, textStyle: { fontFamily: theme.fonts.sans, fontSize: 11, letterSpacing: 1.4, color: "#FFFFFF" } },
          body: { fill: K.panel, textStyle: { fontFamily: theme.fonts.body, fontSize: 15, color: K.ink }, stripeFill: "#EEF1EE", stripeRows: true },
          border: { color: K.line, width: 1 },
          padding: { top: 13, right: 16, bottom: 13, left: 16 },
        },
        rows: [
          [
            cell({ text: "PLATE" }),
            cell({ text: "IDENTITY" }),
            cell({ text: "THE MOVE IN THE PICTURE" }),
            cell({ text: "PAGE" }),
          ],
          ...proofRows.map((row) => [
            cell({ text: row.plate, textStyle: { fontFamily: theme.fonts.heading, fontSize: 19, color: K.ochre } }),
            cell({ text: [paragraph({ parts: [inlineMath(row.latex)], textStyle: { fontFamily: theme.fonts.heading, fontSize: 17, color: K.ink } })] }),
            cell({ text: row.move }),
            cell({ text: row.page, textStyle: { fontFamily: theme.fonts.heading, fontSize: 18, color: K.ochre } }),
          ]),
        ],
      }),
      text({
        id: "summary-note",
        frame: [56, 636, 1088, 56],
        text: "每一个恒等式都能只看图验证：切开、移动、比较面积。回到前面的页面单击，可以看到分步摆放的动画。",
        textStyle: { base: theme.textStyles.cjkBody, fontSize: 16 },
      }),
    ],
  });
}

export function notesSlide() {
  return bookSlide({
    id: "notes",
    label: "PROOFS WITHOUT WORDS / 无字证明 / NOTES",
    page: "11 / 12",
    notes: [
      "Background notes on proofs without words and further reading.",
      "Reference: Roger B. Nelsen, Proofs Without Words: Exercises in Visual Thinking (MAA, 1993) and Proofs Without Words II (MAA, 2000).",
    ].join("\n"),
    children: [
      text({ id: "notes-title", frame: [56, 76, 760, 56], text: "关于无字证明", textStyle: theme.textStyles.cjkTitle }),
      text({ id: "notes-subtitle", frame: [56, 132, 760, 34], text: "Notes & further reading", textStyle: theme.textStyles.latin }),
      text({
        id: "notes-body",
        frame: [56, 184, 640, 360],
        text: [
          paragraph({ parts: ["“无字证明”（proof without words）指用一张图、必要时配一行公式，就能让人信服的数学论证。图形一移动，结论就变得显而易见。"], textStyle: theme.textStyles.cjkBody, spaceAfter: 12 }),
          paragraph({ parts: ["1993 年，美国数学协会（MAA）出版了 Roger B. Nelsen 编著的《Proofs Without Words: Exercises in Visual Thinking》，把散见于数学期刊的这类图片汇集成册；续编于 2000 年出版。"], textStyle: theme.textStyles.cjkBody, spaceAfter: 12 }),
          paragraph({ parts: ["本册的六张图都是经典的视觉证明：奇数求和、等差数列、几何级数、平方差、勾股定理与圆面积。每一页都可以在 PowerPoint 中单击，分步看到图形如何就位。"], textStyle: theme.textStyles.cjkBody }),
        ],
      }),

      text({ id: "notes-reading-label", frame: [760, 178, 384, 18], text: "FURTHER READING / 延伸阅读", textStyle: theme.textStyles.labelStrong }),
      rect({ id: "notes-book-card", frame: [760, 208, 384, 178], style: { fill: K.panel, stroke: { color: K.line, width: 1 } } }),
      text({ id: "notes-book-title", frame: [784, 222, 336, 36], text: "Proofs Without Words", textStyle: { fontFamily: theme.fonts.heading, fontSize: 27, fontStyle: "italic", lineHeight: 1.15, color: K.ink } }),
      text({ id: "notes-book-sub", frame: [784, 260, 336, 28], text: "Exercises in Visual Thinking", textStyle: { fontFamily: theme.fonts.heading, fontSize: 18, lineHeight: 1.2, color: K.ink } }),
      text({ id: "notes-book-meta", frame: [784, 294, 336, 24], text: "Roger B. Nelsen · MAA · 1993", textStyle: { base: theme.textStyles.label, fontSize: 12, letterSpacing: 1.2, color: theme.colors.muted } }),
      text({ id: "notes-book-more", frame: [784, 326, 336, 24], text: "续编：Proofs Without Words II（2000）", textStyle: theme.textStyles.cjkSmall }),

      text({ id: "notes-equations-label", frame: [760, 416, 384, 18], text: "ABOUT THE EQUATIONS / 关于公式", textStyle: theme.textStyles.labelStrong }),
      text({ id: "notes-equations", frame: [760, 444, 384, 100], text: "所有公式都是 PowerPoint 原生 OMML 公式，可直接编辑；所有图形均由原生形状与路径绘制，没有使用任何图片。", textStyle: { base: theme.textStyles.cjkSmall, fontSize: 15, lineHeight: 1.7 } }),
      text({ id: "notes-play-label", frame: [760, 566, 384, 18], text: "HOW TO PLAY / 播放方式", textStyle: theme.textStyles.labelStrong }),
      text({ id: "notes-play", frame: [760, 594, 384, 90], text: "在 PowerPoint 中从第一页开始放映，每页单击一次，图形会按步骤出现。", textStyle: { base: theme.textStyles.cjkSmall, fontSize: 15, lineHeight: 1.7 } }),
    ],
  });
}

export function colophonSlide() {
  return bookSlide({
    id: "colophon",
    label: "PROOFS WITHOUT WORDS / 无字证明 / COLOPHON",
    page: "12 / 12",
    footerLeft: "THANK YOU FOR LOOKING",
    footerRight: "END / 12",
    notes: [
      "Colophon. Further reading: Roger B. Nelsen, Proofs Without Words (MAA, 1993) and Proofs Without Words II (MAA, 2000).",
      "All equations are native OMML; all diagrams are native shapes and paths; no images are used.",
      "Fonts: Unna, Source Han Serif CN, Quattrocento Sans (SIL OFL 1.1). Built with FaSlide.",
    ].join("\n"),
    children: [
      text({ id: "colophon-quote", frame: [56, 168, 720, 104], text: "A proof without words is a picture you can check.", textStyle: { fontFamily: theme.fonts.heading, fontSize: 40, fontStyle: "italic", lineHeight: 1.15, color: theme.colors.ink } }),
      text({ id: "colophon-quote-cjk", frame: [56, 292, 720, 44], text: "一张好图，胜过千言万语。", textStyle: { base: theme.textStyles.cjkHeading, fontSize: 28 } }),
      rect({ id: "colophon-rule", frame: [56, 358, 84, 4], style: { fill: K.ochre, stroke: "none" } }),

      text({ id: "colophon-sources-label", frame: [56, 392, 660, 18], text: "SOURCES / 参考", textStyle: theme.textStyles.labelStrong }),
      text({
        id: "colophon-sources",
        frame: [56, 420, 680, 170],
        text: [
          paragraph({ parts: ["Roger B. Nelsen, Proofs Without Words: Exercises in Visual Thinking, Mathematical Association of America, 1993."], textStyle: theme.textStyles.cjkSmall, spaceAfter: 6 }),
          paragraph({ parts: ["Roger B. Nelsen, Proofs Without Words II: More Exercises in Visual Thinking, Mathematical Association of America, 2000."], textStyle: theme.textStyles.cjkSmall, spaceAfter: 6 }),
          paragraph({ parts: ["本册中的图形为经典视觉证明的重新绘制；所有公式、图形与动画均可在 PowerPoint 中直接编辑。"], textStyle: theme.textStyles.cjkSmall }),
        ],
      }),
      text({ id: "colophon-fonts-label", frame: [56, 616, 660, 18], text: "FONTS / 字体", textStyle: theme.textStyles.labelStrong }),
      text({ id: "colophon-fonts", frame: [56, 644, 680, 24], text: "Unna · Source Han Serif CN · Quattrocento Sans（SIL OFL 1.1）", textStyle: theme.textStyles.cjkSmall }),
      text({ id: "colophon-made", frame: [56, 684, 660, 20], text: "MADE WITH FASLIDE · 12 PAGES · 1200×800", textStyle: theme.textStyles.label }),

      ...oddSquareEmblem("colophon-emblem", 820, 180, 300, emblemPalette),
      text({ id: "colophon-emblem-caption", frame: [820, 496, 300, 32], text: "1 + 3 + 5 + 7 + 9 = 25", textStyle: { fontFamily: theme.fonts.heading, fontSize: 24, fontStyle: "italic", lineHeight: 1.2, color: theme.colors.ink }, textAlign: "center" }),
      text({ id: "colophon-emblem-label", frame: [820, 536, 300, 20], text: "PROOFS WITHOUT WORDS / 无字证明", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.2 }, textAlign: "center" }),
    ],
  });
}
