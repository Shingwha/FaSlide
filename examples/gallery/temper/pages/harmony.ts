import { cell, ellipse, equation, line, path, rect, roundRect, table, text, type AnimationSpec, type AuthorChild, type ColorValue } from "@faslide/sdk";
import { BLUES_BARS, CHORDS, keyboardNodes, waveCommands } from "../lib/music";
import theme from "../theme";
import { pageSlide } from "../ui/frame";

/* ------------------------------------------------------------------ */
/* 06 — Harmonics                                                      */
/* ------------------------------------------------------------------ */

const HARMONIC_COLORS = [theme.colors.butter!, theme.colors.coral!, theme.colors.sage!, theme.colors.sky!, theme.colors.lilac!, theme.colors.paper!];
const HARMONICS = [
  { n: 1, note: "C3", freq: "130.81" },
  { n: 2, note: "C4", freq: "261.63" },
  { n: 3, note: "G4", freq: "392.00" },
  { n: 4, note: "C5", freq: "523.25" },
  { n: 5, note: "E5", freq: "659.26" },
  { n: 6, note: "G5", freq: "783.99" },
];

export function harmonicsSlide() {
  return pageSlide({
    id: "harmonics",
    label: "TEMPER / 05 · HARMONICS",
    page: "06 / 12",
    notes: "泛音：一根弦同时以 1、2、3……倍频率振动，前六个泛音落在 C3 C4 G4 C5 E5 G5。点击后各阶驻波依次出现。",
    children: [
      text({ id: "harm-title", frame: [56, 76, 900, 50], text: "一根弦里的整支乐队", textStyle: theme.textStyles.titleCjk }),
      text({ id: "harm-latin", frame: [56, 128, 900, 28], text: "Harmonics: every overtone is a simple multiple.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      ...HARMONICS.flatMap((harmonic, index) => {
        const cy = 196 + index * 72;
        const color = HARMONIC_COLORS[index]!;
        const animation: AnimationSpec = { effect: "fade", start: index === 0 ? "onClick" : "withPrevious", delay: index * 160, duration: 340 };
        return [
          text({ id: `harm-${harmonic.n}-mult`, frame: [56, cy - 18, 70, 38], text: `×${harmonic.n}`, textStyle: { fontFamily: theme.fonts.display, fontSize: 25, color }, textAlign: "right" }),
          path({
            id: `harm-${harmonic.n}-wave`,
            frame: [140, cy - 40, 680, 80],
            viewBox: { width: 680, height: 80 },
            commands: waveCommands(0, 40, 680, 28, harmonic.n, 120),
            style: { fill: "none", stroke: { color, width: 3, linecap: "round" } },
            animation,
          }),
          line({ id: `harm-${harmonic.n}-axis`, from: [140, cy], to: [820, cy], style: { stroke: { color: theme.colors.lineSoft!, width: 1, dasharray: "2 6" } } }),
        ];
      }),
      text({ id: "harm-caption", frame: [56, 624, 760, 36], text: "前 6 个泛音：八度、纯五度、八度、大三度、纯五度——它们正好拼出一个大三和弦。", textStyle: theme.textStyles.small }),
      text({ id: "harm-copy", frame: [880, 168, 344, 92], text: "拨动一根弦，它不只发出一个音：整条弦会同时以 1、2、3……倍频率振动，叠加出独特的音色。", textStyle: theme.textStyles.body }),
      equation({ id: "harm-formula", frame: [880, 270, 344, 46], latex: "f_n = n \\cdot f_1", fontSize: 24, color: theme.colors.butter!, textAlign: "left" }),
      text({ id: "harm-list-label", frame: [880, 330, 344, 18], text: "THE SERIES / 泛音列（C3 为基音）", textStyle: theme.textStyles.labelCjk }),
      ...HARMONICS.flatMap((harmonic, index) => {
        const y = 360 + index * 44;
        const color = HARMONIC_COLORS[index]!;
        return [
          ellipse({ id: `harm-${harmonic.n}-dot`, frame: [880, y + 10, 10, 10], style: { fill: color, stroke: "none" } }),
          text({ id: `harm-${harmonic.n}-row`, frame: [900, y, 44, 28], text: `${harmonic.n}×`, textStyle: { fontFamily: theme.fonts.label, fontSize: 12, color: theme.colors.muted!, fontWeight: "bold" } }),
          text({ id: `harm-${harmonic.n}-note`, frame: [946, y - 6, 70, 38], text: harmonic.note, textStyle: { fontFamily: theme.fonts.display, fontSize: 26, color: theme.colors.paper! } }),
          text({ id: `harm-${harmonic.n}-freq`, frame: [1024, y + 2, 200, 24], text: `${harmonic.freq} Hz`, textStyle: { base: theme.textStyles.small, fontSize: 13 } }),
          rect({ id: `harm-${harmonic.n}-rule`, frame: [880, y + 34, 344, 1], style: { fill: theme.colors.lineSoft!, stroke: "none" } }),
        ];
      }),
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 07 — Chords                                                         */
/* ------------------------------------------------------------------ */

const BUILDER_ROWS = [
  { key: "major", name: "MAJOR", cjk: "大三和弦", tones: [0, 4, 7], example: "C · E · G", color: theme.colors.butter! },
  { key: "minor", name: "MINOR", cjk: "小三和弦", tones: [0, 3, 7], example: "C · Eb · G", color: theme.colors.sky! },
  { key: "dim", name: "DIM", cjk: "减三和弦", tones: [0, 3, 6], example: "C · Eb · Gb", color: theme.colors.coral! },
  { key: "aug", name: "AUG", cjk: "增三和弦", tones: [0, 4, 8], example: "C · E · G#", color: theme.colors.lilac! },
];

export function chordsSlide() {
  const keyboard = keyboardNodes({
    id: "chord-keys",
    x: 56,
    y: 250,
    whiteWidth: 72,
    whiteHeight: 210,
    blackWidth: 44,
    blackHeight: 128,
    octaves: 1,
    labels: true,
    highlight: [0, 2, 4],
    highlightColor: theme.colors.butter!,
  });
  const centers = [0, 2, 4].map((index) => 56 + index * 72 + 36);
  return pageSlide({
    id: "chords",
    label: "TEMPER / 06 · CHORDS",
    page: "07 / 12",
    notes: "和弦：三和弦就是两个三度叠起来。以 C 大三和弦为例：C–E 是大三度（4 个半音），E–G 是小三度（3 个半音）。",
    children: [
      text({ id: "chord-title", frame: [56, 76, 900, 50], text: "和弦：三个音的配方", textStyle: theme.textStyles.titleCjk }),
      text({ id: "chord-latin", frame: [56, 128, 900, 28], text: "A triad is just two intervals stacked.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      // Interval brackets above the keyboard.
      line({ id: "chord-bracket-1", from: [centers[0]!, 226], to: [centers[1]!, 226], style: { stroke: { color: theme.colors.coral!, width: 2.5 } } }),
      line({ id: "chord-bracket-1-l", from: [centers[0]!, 226], to: [centers[0]!, 240], style: { stroke: { color: theme.colors.coral!, width: 2.5 } } }),
      line({ id: "chord-bracket-1-r", from: [centers[1]!, 226], to: [centers[1]!, 240], style: { stroke: { color: theme.colors.coral!, width: 2.5 } } }),
      text({ id: "chord-bracket-1-label", frame: [centers[0]! - 30, 198, centers[1]! - centers[0]! + 60, 22], text: "大三度 · 4 半音", textStyle: { base: theme.textStyles.labelCjk, color: theme.colors.coral! }, textAlign: "center" }),
      line({ id: "chord-bracket-2", from: [centers[1]!, 196], to: [centers[2]!, 196], style: { stroke: { color: theme.colors.sage!, width: 2.5 } } }),
      line({ id: "chord-bracket-2-l", from: [centers[1]!, 196], to: [centers[1]!, 226], style: { stroke: { color: theme.colors.sage!, width: 2.5 } } }),
      line({ id: "chord-bracket-2-r", from: [centers[2]!, 196], to: [centers[2]!, 240], style: { stroke: { color: theme.colors.sage!, width: 2.5 } } }),
      text({ id: "chord-bracket-2-label", frame: [centers[1]! - 30, 168, centers[2]! - centers[1]! + 60, 22], text: "小三度 · 3 半音", textStyle: { base: theme.textStyles.labelCjk, color: theme.colors.sage! }, textAlign: "center" }),
      ...keyboard.nodes,
      text({ id: "chord-keys-caption", frame: [56, 472, 600, 22], text: "C4 八度：高亮 C · E · G 三个音", textStyle: theme.textStyles.caption }),

      text({ id: "chord-lead", frame: [660, 160, 564, 30], text: "C 大三和弦 = C · E · G", textStyle: theme.textStyles.headingCjk }),
      text({ id: "chord-lead-copy", frame: [660, 194, 564, 48], text: "根音到三音是大三度，三音到五音是小三度——两个三度叠起来，就是一个三和弦。", textStyle: theme.textStyles.small }),
      table({
        id: "chord-table",
        frame: [660, 250, 564, 252],
        columns: [172, 122, 96, 174],
        rowHeights: [36, 36, 36, 36, 36, 36, 36],
        style: {
          header: { fill: theme.colors.butter!, textStyle: { fontFamily: theme.fonts.body, fontSize: 12, color: theme.colors.ink!, fontWeight: "bold", letterSpacing: 1 } },
          body: { fill: theme.colors.surface!, textStyle: { fontFamily: theme.fonts.body, fontSize: 13, color: theme.colors.paper! }, stripeFill: theme.colors.surfaceSoft!, stripeRows: true },
          border: { color: theme.colors.line!, width: 1 },
          padding: { top: 6, right: 10, bottom: 6, left: 12 },
        },
        rows: [
          [cell({ text: "CHORD / 和弦" }), cell({ text: "FORMULA" }), cell({ text: "STEPS" }), cell({ text: "EXAMPLE" })],
          ...CHORDS.map((chord) => [
            cell({ text: `${chord.name} · ${chord.cjk}` }),
            cell({ text: chord.formula }),
            cell({ text: chord.steps }),
            cell({ text: chord.example }),
          ]),
        ],
      }),

      text({ id: "chord-builder-label", frame: [56, 520, 800, 18], text: "CHORD BUILDER / 12 格半音尺上的四种三和弦", textStyle: theme.textStyles.labelCjk }),
      ...BUILDER_ROWS.flatMap((row, index) => {
        const bx = 56 + index * 296;
        const y = 588;
        const nodes: AuthorChild[] = [
          text({ id: `builder-${row.key}-name`, frame: [bx, y - 30, 260, 24], text: `${row.name} · ${row.cjk}`, textStyle: { base: theme.textStyles.labelCjk, color: row.color } }),
          line({ id: `builder-${row.key}-ruler`, from: [bx + 8, y + 14], to: [bx + 8 + 12 * 20, y + 14], style: { stroke: { color: theme.colors.line!, width: 2 } } }),
        ];
        for (let tick = 0; tick <= 12; tick++) {
          nodes.push(line({ id: `builder-${row.key}-tick-${tick}`, from: [bx + 8 + tick * 20, y + 8], to: [bx + 8 + tick * 20, y + 20], style: { stroke: { color: theme.colors.line!, width: 1.5 } } }));
        }
        for (const tone of row.tones) {
          nodes.push(ellipse({ id: `builder-${row.key}-tone-${tone}`, frame: [bx + 8 + tone * 20 - 8, y + 6, 16, 16], style: { fill: tone === 0 ? theme.colors.paper! : row.color, stroke: { color: theme.colors.ground!, width: 2 } } }));
        }
        nodes.push(text({ id: `builder-${row.key}-example`, frame: [bx + 8, y + 30, 260, 22], text: `${row.example} · ${row.tones.join(" / ")}`, textStyle: theme.textStyles.small }));
        return nodes;
      }),
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 08 — The 12-bar blues                                               */
/* ------------------------------------------------------------------ */

const CHORD_STYLE: Record<string, { fill: ColorValue; label: ColorValue; name: string }> = {
  I: { fill: theme.colors.butter!, label: theme.colors.ink!, name: "C" },
  IV: { fill: theme.colors.coral!, label: theme.colors.ink!, name: "F" },
  V: { fill: theme.colors.sage!, label: theme.colors.ink!, name: "G" },
};

export function bluesSlide() {
  const cellW = 86;
  const cellH = 46;
  const gapX = 6;
  const gapY = 4;
  const pitchX = cellW + gapX;
  const pitchY = cellH + gapY;
  const gridX = 91;
  const gridY = 232;
  const gridH = 4 * pitchY - gapY;
  const cells: AuthorChild[] = [];
  BLUES_BARS.forEach((chord, bar) => {
    const style = CHORD_STYLE[chord]!;
    for (let beat = 0; beat < 4; beat++) {
      const x = gridX + bar * pitchX;
      const y = gridY + beat * pitchY;
      cells.push(rect({ id: `blues-cell-${bar}-${beat}`, frame: [x, y, cellW, cellH], style: { fill: beat === 0 ? style.fill : theme.colors.surface!, stroke: "none" } }));
      if (beat > 0) {
        cells.push(rect({ id: `blues-cell-${bar}-${beat}-bar`, frame: [x, y + cellH - 3, cellW, 3], style: { fill: { color: style.fill, opacity: 0.55 }, stroke: "none" } }));
      }
      if (beat === 0) {
        cells.push(text({ id: `blues-chord-${bar}`, frame: [x, y, cellW, cellH], text: style.name, textStyle: { fontFamily: theme.fonts.display, fontSize: 24, color: style.label, fontWeight: "bold" }, textAlign: "center", verticalAnchor: "middle" }));
      }
    }
    cells.push(text({ id: `blues-bar-${bar}`, frame: [gridX + bar * pitchX, gridY - 26, cellW, 20], text: String(bar + 1).padStart(2, "0"), textStyle: { fontFamily: theme.fonts.label, fontSize: 11, color: theme.colors.muted!, letterSpacing: 1.5 }, textAlign: "center" }));
  });
  // motionPath segments are absolute offsets from the start position, so accumulate them bar by bar.
  const segments = Array.from({ length: 11 }, (_, index) => ({ type: "L" as const, x: pitchX * (index + 1), y: 0 }));
  return pageSlide({
    id: "blues",
    label: "TEMPER / 07 · THE TWELVE-BAR BLUES",
    page: "08 / 12",
    notes: "十二小节布鲁斯：I–I–I–I / IV–IV–I–I / V–IV–I–V，共 12 小节、每小节 4 拍。点击后播放头从左向右走完 12 小节。",
    children: [
      text({ id: "blues-title", frame: [56, 76, 900, 50], text: "十二小节布鲁斯", textStyle: theme.textStyles.titleCjk }),
      text({ id: "blues-latin", frame: [56, 128, 900, 28], text: "Twelve bars, three chords, one groove.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      ...cells,
      roundRect({
        id: "blues-playhead",
        frame: [gridX - 8, gridY, 6, gridH],
        style: { fill: theme.colors.paper!, stroke: "none", borderRadius: 3 },
        animation: { effect: "motionPath", path: { type: "custom", segments }, duration: 6000, start: "onClick" },
      }),
      text({ id: "blues-copy", frame: [91, 450, 660, 60], text: "12 小节、3 个和弦：I–I–I–I / IV–IV–I–I / V–IV–I–V。第一拍重音，后三拍轻——这是布鲁斯的呼吸。点击画面，播放头会走完一整轮。", textStyle: theme.textStyles.body }),
      ...([
        ["I", "I = C 主和弦", theme.colors.butter!],
        ["IV", "IV = F 下属和弦", theme.colors.coral!],
        ["V", "V = G 属和弦", theme.colors.sage!],
      ] as const).flatMap(([key, label, color], index) => {
        const x = 91 + index * 214;
        return [
          rect({ id: `blues-legend-${key}-swatch`, frame: [x, 532, 18, 18], style: { fill: color, stroke: "none" } }),
          text({ id: `blues-legend-${key}-label`, frame: [x + 28, 530, 190, 22], text: label, textStyle: { base: theme.textStyles.small, fontSize: 13, color: theme.colors.paper! } }),
        ];
      }),
      text({ id: "blues-legend-note", frame: [91, 566, 620, 40], text: "同一小节里，深色格子是第 1 拍（重音），浅色是第 2–4 拍。", textStyle: theme.textStyles.caption }),
      roundRect({ id: "blues-shuffle-bg", frame: [800, 446, 424, 176], style: { fill: theme.colors.surface!, stroke: { color: theme.colors.line!, width: 1.5 }, borderRadius: 14 } }),
      text({ id: "blues-shuffle-label", frame: [822, 460, 380, 18], text: "SHUFFLE / 摇摆八分音符", textStyle: theme.textStyles.labelCjk }),
      rect({ id: "blues-shuffle-long", frame: [822, 500, 104, 30], style: { fill: theme.colors.butter!, stroke: "none", borderRadius: 4 } }),
      rect({ id: "blues-shuffle-short", frame: [934, 500, 52, 30], style: { fill: theme.colors.coral!, stroke: "none", borderRadius: 4 } }),
      text({ id: "blues-shuffle-long-label", frame: [822, 504, 104, 22], text: "2/3 拍", textStyle: { fontFamily: theme.fonts.body, fontSize: 12, color: theme.colors.ink!, fontWeight: "bold" }, textAlign: "center" }),
      text({ id: "blues-shuffle-short-label", frame: [934, 504, 52, 22], text: "1/3", textStyle: { fontFamily: theme.fonts.label, fontSize: 12, color: theme.colors.ink!, fontWeight: "bold" }, textAlign: "center" }),
      text({ id: "blues-shuffle-triplet", frame: [994, 500, 220, 30], text: "三连音 1 · 2 · 3", textStyle: theme.textStyles.small }),
      text({ id: "blues-shuffle-copy", frame: [822, 546, 380, 84], text: "把两个八分音符弹成三连音里的第 1 个和第 3 个：长—短，2 : 1。这就是布鲁斯“摇摆”的来源。", textStyle: { base: theme.textStyles.small, fontSize: 12.5 } }),
    ],
  });
}
