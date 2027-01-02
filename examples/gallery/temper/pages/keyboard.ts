import { cell, chart, ellipse, equation, path, roundRect, table, text, type AnimationSpec, type AuthorChild, type PathCommand } from "@faslide/sdk";
import { FIFTHS, INTERVALS, RELATIVE_MINORS, cents, etRatio, keyboardNodes } from "../lib/music";
import theme from "../theme";
import { pageSlide } from "../ui/frame";

/* ------------------------------------------------------------------ */
/* 03 — The keyboard                                                   */
/* ------------------------------------------------------------------ */

export function keyboardSlide() {
  const x = 60;
  const y = 240;
  const whiteW = 40;
  const whiteH = 250;
  const scaleKeys = [7, 8, 9, 10, 11, 12, 13, 14];
  const keyboard = keyboardNodes({
    id: "kb",
    x,
    y,
    whiteWidth: whiteW,
    whiteHeight: whiteH,
    blackWidth: 24,
    blackHeight: 152,
    octaves: 4,
    labels: true,
    highlight: scaleKeys,
    highlightColor: theme.colors.butter!,
    animation: (index) => {
      const order = scaleKeys.indexOf(index);
      if (order < 0) return undefined;
      const spec: AnimationSpec = {
        effect: "fade",
        start: order === 0 ? "onClick" : "withPrevious",
        delay: order * 110,
        duration: 320,
      };
      return spec;
    },
  });
  const numberPositions: readonly (readonly [string, number])[] = [
    ["0", 7.5], ["1", 8], ["2", 8.5], ["3", 9], ["4", 9.5], ["5", 10.5], ["6", 11], ["7", 11.5], ["8", 12], ["9", 12.5], ["10", 13], ["11", 13.5], ["12", 14.5],
  ];
  return pageSlide({
    id: "keyboard",
    label: "TEMPER / 02 · THE KEYBOARD",
    page: "03 / 12",
    notes: "键盘：4 个八度加一个 C，共 29 个白键、20 个黑键。中间八度标出 0–12 的半音序号；点击后 C 大调音阶的八个白键会依次点亮。",
    children: [
      text({ id: "kb-title", frame: [56, 76, 900, 50], text: "键盘上的十二个半音", textStyle: theme.textStyles.titleCjk }),
      text({ id: "kb-latin", frame: [56, 128, 900, 28], text: "Seven white keys, five black keys, twelve steps.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      ...numberPositions.map(([label, keyIndex]) => {
        const cx = x + keyIndex * whiteW;
        return text({ id: `kb-num-${label}`, frame: [cx - 20, 204, 40, 20], text: label, textStyle: { fontFamily: theme.fonts.label, fontSize: 11.5, color: label === "0" || label === "12" ? theme.colors.butter! : theme.colors.muted!, fontWeight: "bold" }, textAlign: "center" });
      }),
      ...keyboard.nodes,
      text({ id: "kb-note-c4", frame: [x + 7 * whiteW - 50, 498, 140, 18], text: "C4 · 261.63 Hz", textStyle: { base: theme.textStyles.labelCjk, color: theme.colors.butter! }, textAlign: "center" }),
      text({ id: "kb-note-c5", frame: [x + 14 * whiteW - 50, 498, 140, 18], text: "C5 · 523.25 Hz", textStyle: theme.textStyles.labelMuted, textAlign: "center" }),
      text({ id: "kb-note-c6", frame: [x + 21 * whiteW - 50, 498, 140, 18], text: "C6 · 1046.50 Hz", textStyle: theme.textStyles.labelMuted, textAlign: "center" }),
      ...([
        { key: "twelve", value: "7 + 5 = 12", label: "每个八度：7 个白键 + 5 个黑键 = 12 个半音。" },
        { key: "pattern", value: "2 + 3", label: "黑键按 2 个、3 个一组交替排列，帮你一眼定位 C。" },
        { key: "cent", value: "100¢", label: "相邻两键相差 100 音分，频率比是 2^(1/12) ≈ 1.0595。" },
      ] as const).flatMap((item, index) => {
        const bx = 56 + index * 392;
        return [
          text({ id: `kb-stat-${item.key}-value`, frame: [bx, 544, 360, 58], text: item.value, textStyle: { fontFamily: theme.fonts.display, fontSize: 40, color: theme.colors.butter! } }),
          text({ id: `kb-stat-${item.key}-copy`, frame: [bx, 600, 360, 40], text: item.label, textStyle: { base: theme.textStyles.small, fontSize: 13 } }),
        ];
      }),
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 04 — Circle of fifths                                               */
/* ------------------------------------------------------------------ */

function arcTo(cx: number, cy: number, r: number, a0: number, a1: number): PathCommand[] {
  const segments = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9));
  const step = (a1 - a0) / segments;
  const out: PathCommand[] = [];
  for (let index = 0; index < segments; index++) {
    const s = a0 + step * index;
    const e = s + step;
    const k = (4 / 3) * Math.tan((e - s) / 4);
    const x0 = cx + r * Math.cos(s);
    const y0 = cy + r * Math.sin(s);
    const x1 = cx + r * Math.cos(e);
    const y1 = cy + r * Math.sin(e);
    out.push({ type: "C", c1x: x0 - k * r * Math.sin(s), c1y: y0 + k * r * Math.cos(s), c2x: x1 + k * r * Math.sin(e), c2y: y1 - k * r * Math.cos(e), x: x1, y: y1 });
  }
  return out;
}

function sectorCommands(cx: number, cy: number, rOuter: number, rInner: number, a0: number, a1: number): PathCommand[] {
  return [
    { type: "M", x: cx + rOuter * Math.cos(a0), y: cy + rOuter * Math.sin(a0) },
    ...arcTo(cx, cy, rOuter, a0, a1),
    { type: "L", x: cx + rInner * Math.cos(a1), y: cy + rInner * Math.sin(a1) },
    ...arcTo(cx, cy, rInner, a1, a0),
    { type: "Z" },
  ];
}

const KEY_SIGNATURES = [
  "C · 0", "G · 1#", "D · 2#", "A · 3#", "E · 4#", "B · 5#",
  "F# / Gb · 6", "Db · 5b", "Ab · 4b", "Eb · 3b", "Bb · 2b", "F · 1b",
];

export function fifthsSlide() {
  const cx = 366;
  const cy = 414;
  const rOuter = 214;
  const rMid = 160;
  const rInner = 156;
  const rInnerEdge = 112;
  const rCenter = 102;
  const frame: [number, number, number, number] = [cx - rOuter, cy - rOuter, rOuter * 2, rOuter * 2];
  const viewBox = { width: rOuter * 2, height: rOuter * 2 };
  const wedgeNodes: AuthorChild[] = [];
  const labelNodes: AuthorChild[] = [];
  for (let index = 0; index < 12; index++) {
    const mid = ((-90 + index * 30) * Math.PI) / 180;
    const a0 = mid - Math.PI / 12;
    const a1 = mid + Math.PI / 12;
    const outer = sectorCommands(cx, cy, rOuter, rMid, a0, a1).map((command) => {
      if (command.type === "Z") return command;
      if (command.type === "C") return { ...command, c1x: command.c1x - frame[0], c1y: command.c1y - frame[1], c2x: command.c2x - frame[0], c2y: command.c2y - frame[1], x: command.x - frame[0], y: command.y - frame[1] };
      return { ...command, x: command.x - frame[0], y: command.y - frame[1] };
    });
    wedgeNodes.push(path({
      id: `fifths-wedge-${index}`,
      frame,
      viewBox,
      commands: outer,
      style: { fill: index === 0 ? theme.colors.butter! : index % 2 === 0 ? theme.colors.surface! : theme.colors.surfaceSoft!, stroke: { color: theme.colors.ground!, width: 2 } },
    }));
    const inner = sectorCommands(cx, cy, rInner, rInnerEdge, a0, a1).map((command) => {
      if (command.type === "Z") return command;
      if (command.type === "C") return { ...command, c1x: command.c1x - frame[0], c1y: command.c1y - frame[1], c2x: command.c2x - frame[0], c2y: command.c2y - frame[1], x: command.x - frame[0], y: command.y - frame[1] };
      return { ...command, x: command.x - frame[0], y: command.y - frame[1] };
    });
    wedgeNodes.push(path({
      id: `fifths-inner-${index}`,
      frame,
      viewBox,
      commands: inner,
      style: { fill: index % 2 === 0 ? "#171920" : "#1B1D25", stroke: { color: theme.colors.ground!, width: 2 } },
    }));
    labelNodes.push(text({
      id: `fifths-note-${index}`,
      frame: [cx + Math.cos(mid) * 186 - 34, cy + Math.sin(mid) * 186 - 20, 68, 40],
      text: FIFTHS[index]!,
      textStyle: { fontFamily: theme.fonts.display, fontSize: 26, color: index === 0 ? theme.colors.ink! : theme.colors.paper!, fontWeight: "bold" },
      textAlign: "center",
      verticalAnchor: "middle",
    }));
    labelNodes.push(text({
      id: `fifths-minor-${index}`,
      frame: [cx + Math.cos(mid) * 133 - 34, cy + Math.sin(mid) * 133 - 12, 68, 24],
      text: RELATIVE_MINORS[index]!,
      textStyle: { fontFamily: theme.fonts.body, fontSize: 12.5, color: index === 0 ? theme.colors.butter! : theme.colors.muted!, fontWeight: "bold" },
      textAlign: "center",
      verticalAnchor: "middle",
    }));
  }
  const pointerFrame: [number, number, number, number] = [cx - 240, cy - 240, 480, 480];
  // Compass needle: slim kite head, thin stem and a short counterweight tail in one path.
  // Its geometry spans x 232..248, y 2..478, so the tight bounding box is centred on the ring centre (240, 240)
  // and the spin animation orbits the ring. The two-tone gradient flips inside the centre disc (hidden).
  const needle = path({
    id: "fifths-needle",
    frame: pointerFrame,
    viewBox: { width: 480, height: 480 },
    commands: [
      { type: "M", x: 240, y: 2 },
      { type: "L", x: 248, y: 28 },
      { type: "L", x: 241.5, y: 34 },
      { type: "L", x: 241.5, y: 430 },
      { type: "L", x: 247, y: 442 },
      { type: "L", x: 240, y: 478 },
      { type: "L", x: 233, y: 442 },
      { type: "L", x: 238.5, y: 430 },
      { type: "L", x: 238.5, y: 34 },
      { type: "L", x: 232, y: 28 },
      { type: "Z" },
    ],
    style: {
      fill: {
        kind: "linearGradient",
        angle: 90,
        stops: [
          { position: 0, color: "#F47A5E" },
          { position: 0.42, color: "#E85B3F" },
          { position: 0.5, color: "#8A8478" },
          { position: 1, color: "#6C685E" },
        ],
      },
      stroke: { color: theme.colors.ground!, width: 1.5, linejoin: "round" },
    },
    animation: { effect: "spin", degrees: 30, duration: 600, start: "onClick" },
  });
  return pageSlide({
    id: "fifths",
    label: "TEMPER / 03 · THE CIRCLE OF FIFTHS",
    page: "04 / 12",
    notes: "五度圈：外圈大调、内圈关系小调。从 C 开始顺时针每格是纯五度（700 音分），12 格回到 C。点击后指针顺时针转 30°，指向 G。",
    children: [
      text({ id: "fifths-title", frame: [56, 76, 900, 50], text: "五度圈：音乐的时钟", textStyle: theme.textStyles.titleCjk }),
      text({ id: "fifths-latin", frame: [56, 128, 900, 28], text: "Twelve fifths, one circle — every key in its place.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      ...wedgeNodes,
      ...labelNodes,
      needle,
      ellipse({ id: "fifths-center", frame: [cx - rCenter, cy - rCenter, rCenter * 2, rCenter * 2], style: { fill: theme.colors.ground!, stroke: { color: theme.colors.line!, width: 2 } } }),
      text({ id: "fifths-center-key", frame: [cx - 100, cy - 48, 200, 62], text: "C / Am", textStyle: { fontFamily: theme.fonts.display, fontSize: 40, color: theme.colors.butter!, fontWeight: "bold" }, textAlign: "center" }),
      text({ id: "fifths-center-sub", frame: [cx - 100, cy + 14, 200, 20], text: "0 # · 0 b", textStyle: { fontFamily: theme.fonts.label, fontSize: 12, color: theme.colors.muted!, letterSpacing: 2 }, textAlign: "center" }),
      text({ id: "fifths-hint", frame: [700, 638, 524, 20], text: "点击指针 → 前进一个纯五度：C 走到 G", textStyle: { base: theme.textStyles.caption, fontSize: 12.5, color: theme.colors.coral! } }),

      text({ id: "fifths-how-label", frame: [700, 168, 524, 18], text: "HOW TO READ / 怎么读", textStyle: theme.textStyles.labelCjk }),
      text({ id: "fifths-how-copy", frame: [700, 194, 524, 72], text: "从 12 点方向的 C 出发，顺时针每走一格就是向上一个纯五度（700 音分）。走满 12 格回到 C，正好绕完一个八度。", textStyle: theme.textStyles.body }),
      text({ id: "fifths-keys-label", frame: [700, 280, 524, 18], text: "KEY SIGNATURES / 调号：升号向右，降号向左", textStyle: theme.textStyles.labelCjk }),
      ...KEY_SIGNATURES.flatMap((label, index) => {
        const col = index % 3;
        const row = Math.floor(index / 3);
        const bx = 700 + col * 178;
        const by = 306 + row * 50;
        return [
          roundRect({ id: `fifths-key-${index}-bg`, frame: [bx, by, 168, 42], style: { fill: index === 0 ? theme.colors.butter! : theme.colors.surface!, stroke: { color: theme.colors.line!, width: 1.5 }, borderRadius: 8 } }),
          text({ id: `fifths-key-${index}-label`, frame: [bx, by, 168, 42], text: label, textStyle: { fontFamily: theme.fonts.body, fontSize: 15, color: index === 0 ? theme.colors.ink! : theme.colors.paper!, fontWeight: "bold" }, textAlign: "center", verticalAnchor: "middle" }),
        ];
      }),
      text({ id: "fifths-footnote", frame: [700, 522, 524, 60], text: "外圈是大调，内圈是它的关系小调——两者共用同一组音。例如 C 大调与 A 小调都没有升降号。", textStyle: theme.textStyles.small }),
      text({ id: "fifths-tritone", frame: [700, 596, 524, 40], text: "对径的两格（相差 6 格）互为三全音：C 对 F#，G 对 Db。", textStyle: { base: theme.textStyles.small, color: theme.colors.coral!, fontSize: 13 } }),
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 05 — Intervals                                                      */
/* ------------------------------------------------------------------ */

const DEVIATIONS = INTERVALS.filter((item) => item.semitones >= 1).map((item) => Number((cents(item.value) - item.semitones * 100).toFixed(2)));
const CHART_CATEGORIES = INTERVALS.filter((item) => item.semitones >= 1).map((item) => item.short);
const SELECTED = ["m2", "M3", "P4", "TT", "P5", "M7"];

export function intervalsSlide() {
  return pageSlide({
    id: "intervals",
    label: "TEMPER / 04 · INTERVALS",
    page: "05 / 12",
    notes: "音程：纯律用简单整数比，十二平均律每半音 100 音分。条形图展示各音程在两种律制下的音分偏差。",
    children: [
      text({ id: "int-title", frame: [56, 76, 900, 50], text: "音程：纯律与平均律差多少？", textStyle: theme.textStyles.titleCjk }),
      text({ id: "int-latin", frame: [56, 128, 900, 28], text: "Just intonation vs equal temperament, in cents.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      chart({
        id: "int-chart",
        frame: [56, 160, 640, 490],
        type: "bar",
        title: "JUST − EQUAL / 音分偏差（纯律 − 平均律）",
        categories: CHART_CATEGORIES,
        series: [{ name: "deviation", values: DEVIATIONS }],
        showDataLabels: true,
        showLegend: false,
        yAxis: { min: -20, max: 20, numberFormat: "number" },
        style: {
          palette: ["#E85B3F"],
          fontFamily: theme.fonts.body,
          title: { fontSize: 14, color: theme.colors.paper!, fontWeight: "bold" },
          label: { fontSize: 11, color: theme.colors.paper! },
          axis: { fontSize: 12, color: theme.colors.muted! },
          legend: { fontSize: 11, color: theme.colors.muted! },
          chartArea: { fill: "none" },
          plotArea: { fill: "none" },
          grid: { color: "#272A33", width: 1 },
          axes: { category: { line: { color: "#4A4E5C", width: 1 }, ticks: "none" }, value: { line: { color: "#4A4E5C", width: 1 }, ticks: "none" } },
          series: { gapWidth: 60, fill: "#E85B3F", stroke: "none" },
          dataLabels: { position: "outEnd", showValue: true, numberFormat: "number" },
        },
      }),
      text({ id: "int-formula-label", frame: [700, 168, 524, 18], text: "THE FORMULA / 音分公式", textStyle: theme.textStyles.labelCjk }),
      equation({ id: "int-formula", frame: [700, 194, 524, 46], latex: "c = 1200 \\cdot \\log_2\\!\\left(\\frac{f_2}{f_1}\\right)", fontSize: 24, color: theme.colors.paper!, textAlign: "left" }),
      text({ id: "int-copy", frame: [700, 248, 524, 96], text: "纯律用简单整数比（如 3:2）定音，听起来最协和；但换一个调就会走音。十二平均律把每个半音定成 100 音分，牺牲一点点协和，换来所有调都能自由转调。", textStyle: theme.textStyles.body }),
      table({
        id: "int-table",
        frame: [700, 360, 524, 280],
        columns: [110, 120, 140, 154],
        rowHeights: [40, 40, 40, 40, 40, 40, 40],
        style: {
          header: { fill: theme.colors.butter!, textStyle: { fontFamily: theme.fonts.body, fontSize: 12, color: theme.colors.ink!, fontWeight: "bold", letterSpacing: 1 } },
          body: { fill: theme.colors.surface!, textStyle: { fontFamily: theme.fonts.body, fontSize: 13, color: theme.colors.paper! }, stripeFill: theme.colors.surfaceSoft!, stripeRows: true },
          border: { color: theme.colors.line!, width: 1 },
          padding: { top: 8, right: 12, bottom: 8, left: 12 },
        },
        rows: [
          [cell({ text: "INTERVAL" }), cell({ text: "JUST RATIO" }), cell({ text: "JUST (¢)" }), cell({ text: "EQUAL (¢)" })],
          ...SELECTED.map((short) => {
            const item = INTERVALS.find((entry) => entry.short === short)!;
            return [
              cell({ text: `${item.short} · ${item.name}` }),
              cell({ text: item.ratio }),
              cell({ text: cents(item.value).toFixed(2) }),
              cell({ text: String(item.semitones * 100) }),
            ];
          }),
        ],
      }),
      text({ id: "int-note", frame: [700, 644, 524, 22], text: "五度只差 +1.96 音分，大三度却差 −13.69 音分——平均律的“代价”并不均匀。", textStyle: { base: theme.textStyles.caption, fontSize: 12 } }),
    ],
  });
}

export { etRatio };
