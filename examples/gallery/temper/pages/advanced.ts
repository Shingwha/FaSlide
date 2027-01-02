import { cell, ellipse, equation, line, path, rect, roundRect, table, text, type AuthorChild, type ColorValue } from "@faslide/sdk";
import { MODES, NOTE_NAMES, keyboardNodes, midiToFreq, signalCommands } from "../lib/music";
import theme from "../theme";
import { pageSlide } from "../ui/frame";

/* ------------------------------------------------------------------ */
/* 09 — Modes                                                          */
/* ------------------------------------------------------------------ */


export function modesSlide() {
  const gridX = 262;
  const colW = 45;
  const rowH = 58;
  const top = 194;
  return pageSlide({
    id: "modes",
    label: "TEMPER / 08 · THE SEVEN MODES",
    page: "09 / 12",
    notes: "七种调式：同样的十二个半音，从不同音级出发得到不同音阶。以 C 为根音，圆点表示音阶内的音，彩色圆点是该调式的特征音。",
    children: [
      text({ id: "modes-title", frame: [56, 76, 900, 50], text: "七种调式，七种心情", textStyle: theme.textStyles.titleCjk }),
      text({ id: "modes-latin", frame: [56, 128, 900, 28], text: "Seven modes, seven colours — same twelve notes, a different centre.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      ...Array.from({ length: 12 }, (_, semitone) => [
        text({ id: `modes-col-${semitone}`, frame: [gridX + semitone * colW, top - 26, colW, 20], text: String(semitone), textStyle: { fontFamily: theme.fonts.label, fontSize: 11.5, color: semitone === 0 ? theme.colors.butter! : theme.colors.muted!, fontWeight: "bold" }, textAlign: "center" }),
      ]),
      ...MODES.flatMap((mode, rowIndex) => {
        const y = top + rowIndex * rowH;
        const nodes: AuthorChild[] = [
          text({ id: `modes-${mode.name}-name`, frame: [56, y + 2, 152, 32], text: mode.name, textStyle: { fontFamily: theme.fonts.display, fontSize: 21, color: theme.colors.paper! } }),
          text({ id: `modes-${mode.name}-cjk`, frame: [214, y + 6, 70, 22], text: mode.cjk, textStyle: { base: theme.textStyles.small, fontSize: 12.5, color: theme.colors.muted! } }),
          text({ id: `modes-${mode.name}-steps`, frame: [56, y + 30, 200, 18], text: mode.steps, textStyle: { fontFamily: theme.fonts.label, fontSize: 10.5, color: theme.colors.muted!, letterSpacing: 1.2 } }),
          rect({ id: `modes-${mode.name}-rule`, frame: [56, y + rowH - 8, 746, 1], style: { fill: theme.colors.lineSoft!, stroke: "none" } }),
        ];
        for (let semitone = 0; semitone < 12; semitone++) {
          const cx = gridX + semitone * colW + colW / 2;
          const cy = y + 26;
          const inScale = mode.offsets.includes(semitone);
          if (!inScale) {
            nodes.push(ellipse({ id: `modes-${mode.name}-off-${semitone}`, frame: [cx - 3, cy - 3, 6, 6], style: { fill: theme.colors.line!, stroke: "none" } }));
          } else if (semitone === 0) {
            nodes.push(ellipse({ id: `modes-${mode.name}-root`, frame: [cx - 14, cy - 14, 28, 28], style: { fill: theme.colors.paper!, stroke: { color: theme.colors.ink!, width: 2 } } }));
            nodes.push(ellipse({ id: `modes-${mode.name}-root-dot`, frame: [cx - 4, cy - 4, 8, 8], style: { fill: theme.colors.ink!, stroke: "none" } }));
          } else if (semitone === mode.characteristic) {
            nodes.push(ellipse({ id: `modes-${mode.name}-char`, frame: [cx - 13, cy - 13, 26, 26], style: { fill: mode.color, stroke: { color: theme.colors.ink!, width: 2 } } }));
          } else {
            nodes.push(ellipse({ id: `modes-${mode.name}-on-${semitone}`, frame: [cx - 11, cy - 11, 22, 22], style: { fill: theme.colors.surfaceSoft!, stroke: { color: theme.colors.line!, width: 1.5 } } }));
          }
        }
        return nodes;
      }),
      text({ id: "modes-copy", frame: [830, 176, 394, 96], text: "同样七个音，从不同的音开始，就得到完全不同的调式。以 C 为根音：Ionian 是大调，Aeolian 是自然小调，其余五种各有各的“怪音”。", textStyle: theme.textStyles.body }),
      ellipse({ id: "modes-legend-root", frame: [830, 296, 24, 24], style: { fill: theme.colors.paper!, stroke: { color: theme.colors.ink!, width: 2 } } }),
      text({ id: "modes-legend-root-label", frame: [864, 298, 340, 22], text: "根音（第 1 级）", textStyle: theme.textStyles.small }),
      ellipse({ id: "modes-legend-char", frame: [830, 332, 24, 24], style: { fill: theme.colors.coral!, stroke: { color: theme.colors.ink!, width: 2 } } }),
      text({ id: "modes-legend-char-label", frame: [864, 334, 340, 22], text: "特征音：决定这个调式的性格", textStyle: theme.textStyles.small }),
      ellipse({ id: "modes-legend-on", frame: [833, 371, 18, 18], style: { fill: theme.colors.surfaceSoft!, stroke: { color: theme.colors.line!, width: 1.5 } } }),
      text({ id: "modes-legend-on-label", frame: [864, 370, 340, 22], text: "音阶内的其他音", textStyle: theme.textStyles.small }),
      ...([
        ["Dorian", "小调 + 大六度（6）：爵士与凯尔特音乐"],
        ["Phrygian", "小调 + 小二级（b2）：弗拉门戈的味道"],
        ["Lydian", "大调 + 增四度（#4）：电影配乐的“闪光”"],
        ["Mixolydian", "大调 + 小七度（b7）：布鲁斯与摇滚"],
        ["Locrian", "小调 + 减五度（b5）：最不稳定的调式"],
      ] as const).flatMap(([name, copy], index) => {
        const y = 418 + index * 44;
        const mode = MODES.find((entry) => entry.name === name)!;
        return [
          ellipse({ id: `modes-note-${name}-dot`, frame: [830, y + 7, 10, 10], style: { fill: mode.color, stroke: "none" } }),
          text({ id: `modes-note-${name}-name`, frame: [848, y, 120, 22], text: name, textStyle: { fontFamily: theme.fonts.label, fontSize: 12, color: theme.colors.paper!, fontWeight: "bold" } }),
          text({ id: `modes-note-${name}-copy`, frame: [960, y, 264, 22], text: copy, textStyle: { base: theme.textStyles.small, fontSize: 12 } }),
        ];
      }),
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 10 — Timbre                                                         */
/* ------------------------------------------------------------------ */

interface TimbreCard {
  key: string;
  index: string;
  name: string;
  cjk: string;
  instruments: string;
  recipe: string;
  color: ColorValue;
  shape: (t: number) => number;
  cycles: number;
  harmonics: readonly number[];
}

const TIMBRES: readonly TimbreCard[] = [
  { key: "sine", index: "01", name: "SINE", cjk: "正弦波", instruments: "长笛 · 口哨 · 纯音", recipe: "只有基音：最干净、最“空”的声音。", color: theme.colors.butter!, shape: (t) => Math.sin(Math.PI * 2 * t), cycles: 2, harmonics: [1, 0, 0, 0, 0, 0, 0, 0] },
  { key: "square", index: "02", name: "SQUARE", cjk: "方波", instruments: "单簧管（近似）· 8-bit 芯片音", recipe: "只有奇次泛音，振幅 1/n：空五度的木管感。", color: theme.colors.coral!, shape: (t) => (Math.sin(Math.PI * 2 * t) >= 0 ? 1 : -1), cycles: 2, harmonics: [1, 0, 1 / 3, 0, 1 / 5, 0, 1 / 7, 0] },
  { key: "saw", index: "03", name: "SAWTOOTH", cjk: "锯齿波", instruments: "弦乐 · 铜管 · 合成主音", recipe: "所有泛音，振幅 1/n：明亮、有穿透力。", color: theme.colors.sky!, shape: (t) => 2 * (t - Math.floor(t + 0.5)), cycles: 2, harmonics: [1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 7, 1 / 8] },
  { key: "triangle", index: "04", name: "TRIANGLE", cjk: "三角波", instruments: "柔和近似 · 低通滤波后的音色", recipe: "只有奇次泛音，振幅 1/n²：比方波圆润得多。", color: theme.colors.lilac!, shape: (t) => 2 * Math.abs(2 * (t - Math.floor(t + 0.5))) - 1, cycles: 2, harmonics: [1, 0, 1 / 9, 0, 1 / 25, 0, 1 / 49, 0] },
];

export function timbreSlide() {
  return pageSlide({
    id: "timbre",
    label: "TEMPER / 09 · TIMBRE",
    page: "10 / 12",
    notes: "音色：波形由泛音配方决定。正弦波只有基音；方波只有奇次泛音（1/n）；锯齿波包含所有泛音（1/n）；三角波只有奇次泛音（1/n²）。",
    children: [
      text({ id: "timbre-title", frame: [56, 76, 900, 50], text: "音色：泛音的配方", textStyle: theme.textStyles.titleCjk }),
      text({ id: "timbre-latin", frame: [56, 128, 900, 28], text: "Timbre is just a recipe of overtones.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      ...TIMBRES.flatMap((card, index) => {
        const x = 56 + (index % 2) * 596;
        const y = 172 + Math.floor(index / 2) * 246;
        const waveX = x + 24;
        const waveY = y + 134;
        const barBase = y + 188;
        return [
          roundRect({ id: `timbre-${card.key}-bg`, frame: [x, y, 572, 230], style: { fill: theme.colors.surface!, stroke: { color: theme.colors.line!, width: 1.5 }, borderRadius: 16 } }),
          text({ id: `timbre-${card.key}-index`, frame: [x + 24, y + 18, 200, 18], text: `WAVEFORM ${card.index}`, textStyle: theme.textStyles.labelMuted }),
          text({ id: `timbre-${card.key}-name`, frame: [x + 24, y + 42, 240, 36], text: `${card.name} · ${card.cjk}`, textStyle: { base: theme.textStyles.headingCjk, fontSize: 22, color: theme.colors.paper! } }),
          rect({ id: `timbre-${card.key}-wave-bg`, frame: [waveX, waveY - 54, 244, 108], style: { fill: theme.colors.ground!, stroke: { color: theme.colors.lineSoft!, width: 1 } } }),
          line({ id: `timbre-${card.key}-axis`, from: [waveX, waveY], to: [waveX + 244, waveY], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
          path({
            id: `timbre-${card.key}-wave`,
            frame: [waveX + 6, waveY - 50, 232, 100],
            viewBox: { width: 232, height: 100 },
            commands: signalCommands(0, 50, 232, 36, card.cycles, card.shape, 200),
            style: { fill: "none", stroke: { color: card.color, width: 2.5, linejoin: "round" } },
          }),
          text({ id: `timbre-${card.key}-instruments`, frame: [x + 290, y + 22, 262, 22], text: card.instruments, textStyle: { base: theme.textStyles.labelCjk, color: card.color } }),
          text({ id: `timbre-${card.key}-recipe`, frame: [x + 290, y + 50, 262, 40], text: card.recipe, textStyle: { base: theme.textStyles.small, fontSize: 12.5 } }),
          ...card.harmonics.flatMap((value, harmonic) => {
            const bx = x + 292 + harmonic * 26;
            const height = Math.max(2, value * 56);
            return [
              rect({ id: `timbre-${card.key}-bar-${harmonic + 1}`, frame: [bx, barBase - height, 16, height], style: { fill: value > 0 ? card.color : theme.colors.lineSoft!, stroke: "none" } }),
              text({ id: `timbre-${card.key}-bar-${harmonic + 1}-label`, frame: [bx - 2, barBase + 4, 20, 16], text: String(harmonic + 1), textStyle: { fontFamily: theme.fonts.label, fontSize: 9.5, color: theme.colors.muted! }, textAlign: "center" }),
            ];
          }),
          text({ id: `timbre-${card.key}-bars-caption`, frame: [x + 290, barBase - 78, 262, 16], text: "HARMONICS 1–8 / 泛音强度", textStyle: { fontFamily: theme.fonts.body, fontSize: 10, color: theme.colors.muted!, letterSpacing: 1.4 } }),
        ];
      }),
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 11 — Tuning                                                        */
/* ------------------------------------------------------------------ */

export function tuningSlide() {
  const rows = Array.from({ length: 13 }, (_, index) => {
    const midi = 60 + index;
    const freq = midiToFreq(midi);
    const ratio = 2 ** (index / 12);
    return [NOTE_NAMES[index % 12]! + (4 + Math.floor(index / 12)), String(midi), freq.toFixed(2), index === 0 ? "1.0000" : ratio.toFixed(4)];
  });
  const fork = { cx: 1030, top: 272 };
  return pageSlide({
    id: "tuning",
    label: "TEMPER / 10 · TUNING",
    page: "11 / 12",
    notes: "调音：A4 = 440 Hz 是 ISO 16 标准；十二平均律下每个音的频率为 440 × 2^((m−69)/12)。",
    children: [
      text({ id: "tuning-title", frame: [56, 76, 900, 50], text: "调音：A4 = 440 Hz", textStyle: theme.textStyles.titleCjk }),
      text({ id: "tuning-latin", frame: [56, 128, 900, 28], text: "One number tunes the world.", textStyle: { base: theme.textStyles.caption, fontSize: 17 } }),
      table({
        id: "tuning-table",
        frame: [56, 172, 640, 486],
        columns: [130, 100, 190, 220],
        rowHeights: [38, ...Array.from({ length: 13 }, () => 34)],
        style: {
          header: { fill: theme.colors.butter!, textStyle: { fontFamily: theme.fonts.body, fontSize: 11.5, color: theme.colors.ink!, fontWeight: "bold", letterSpacing: 1 } },
          body: { fill: theme.colors.surface!, textStyle: { fontFamily: theme.fonts.body, fontSize: 12.5, color: theme.colors.paper! }, stripeFill: theme.colors.surfaceSoft!, stripeRows: true },
          border: { color: theme.colors.line!, width: 1 },
          padding: { top: 5, right: 12, bottom: 5, left: 14 },
        },
        rows: [
          [cell({ text: "NOTE" }), cell({ text: "MIDI" }), cell({ text: "FREQUENCY (Hz)" }), cell({ text: "RATIO TO C4" })],
          ...rows.map(([note, midi, freq, ratio]) => [
            cell({ text: note!, textStyle: { fontFamily: theme.fonts.body, fontSize: 13.5, color: note === "A4" ? theme.colors.butter! : theme.colors.paper!, fontWeight: "bold" } }),
            cell({ text: midi! }),
            cell({ text: `${freq} Hz` }),
            cell({ text: ratio! }),
          ]),
        ],
      }),
      text({ id: "tuning-a4", frame: [740, 166, 484, 88], text: "A4 = 440 Hz", textStyle: { fontFamily: theme.fonts.display, fontSize: 62, color: theme.colors.butter! } }),
      text({ id: "tuning-a4-label", frame: [744, 252, 480, 20], text: "ISO 16 · 1939 年国际会议建议，1955 年成为国际标准", textStyle: { base: theme.textStyles.labelCjk, color: theme.colors.muted! } }),
      // Tuning fork.
      roundRect({ id: "fork-prong-left", frame: [fork.cx - 46, fork.top, 16, 122], style: { fill: "#C6C9CF", stroke: { color: theme.colors.ink!, width: 2 }, borderRadius: 8 } }),
      roundRect({ id: "fork-prong-right", frame: [fork.cx + 30, fork.top, 16, 122], style: { fill: "#C6C9CF", stroke: { color: theme.colors.ink!, width: 2 }, borderRadius: 8 } }),
      roundRect({ id: "fork-base", frame: [fork.cx - 46, fork.top + 104, 92, 26], style: { fill: "#C6C9CF", stroke: { color: theme.colors.ink!, width: 2 }, borderRadius: 13 } }),
      roundRect({ id: "fork-stem", frame: [fork.cx - 11, fork.top + 126, 22, 58], style: { fill: "#C6C9CF", stroke: { color: theme.colors.ink!, width: 2 }, borderRadius: 8 } }),
      ellipse({ id: "fork-ball", frame: [fork.cx - 15, fork.top + 178, 30, 30], style: { fill: "#C6C9CF", stroke: { color: theme.colors.ink!, width: 2 } } }),
      ...[-1, 1].flatMap((side) =>
        [0, 1, 2].map((ring) => {
          const rx = 74 + ring * 22;
          const x = fork.cx + side * rx;
          const r = 26 + ring * 10;
          return path({
            id: `fork-wave-${side}-${ring}`,
            frame: [x - r, fork.top + 44 - r, r * 2, r * 2],
            viewBox: { width: r * 2, height: r * 2 },
            commands: [
              { type: "M", x: r + r * 0.78 * Math.cos(-0.5), y: r + r * 0.78 * Math.sin(-0.5) },
              { type: "Q", cx: r + r * 1.12, cy: r, x: r + r * 0.78 * Math.cos(0.5), y: r + r * 0.78 * Math.sin(0.5) },
            ],
            style: { fill: "none", stroke: { color: theme.colors.butter!, width: 2, opacity: 0.75 - ring * 0.2, linecap: "round" } },
          });
        }),
      ),
      ...([
        ["415 Hz", "巴洛克音高（约）"],
        ["440 Hz", "现代标准 · ISO 16"],
        ["442 Hz", "部分交响乐团"],
      ] as const).flatMap(([value, label], index) => {
        const y = 292 + index * 60;
        return [
          text({ id: `tuning-std-${index}-value`, frame: [744, y - 2, 150, 44], text: value, textStyle: { fontFamily: theme.fonts.display, fontSize: 30, color: theme.colors.paper! } }),
          text({ id: `tuning-std-${index}-label`, frame: [744, y + 40, 190, 20], text: label, textStyle: { base: theme.textStyles.small, fontSize: 11.5 } }),
        ];
      }),
      text({ id: "tuning-copy", frame: [744, 486, 480, 70], text: "巴洛克时期 A4 大约在 415 Hz，十九世纪各城市在 430–450 Hz 之间各自为政。今天 440 Hz 是通用标准，部分乐团则定在 442 Hz。", textStyle: theme.textStyles.small }),
      equation({ id: "tuning-formula", frame: [744, 566, 480, 46], latex: "f = 440 \\times 2^{(m-69)/12}", fontSize: 22, color: theme.colors.butter!, textAlign: "left" }),
      text({ id: "tuning-formula-note", frame: [744, 612, 480, 36], text: "m 为 MIDI 音高编号：A4 = 69，C4 = 60。", textStyle: theme.textStyles.caption }),
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 12 — Finale                                                         */
/* ------------------------------------------------------------------ */

export function finaleSlide() {
  const ring = { cx: 1046, cy: 322, r: 148 };
  const dots = Array.from({ length: 12 }, (_, index) => {
    const angle = ((-90 + index * 30) * Math.PI) / 180;
    return [ring.cx + Math.cos(angle) * ring.r, ring.cy + Math.sin(angle) * ring.r] as const;
  });
  const colors = [theme.colors.butter!, theme.colors.coral!, theme.colors.sage!, theme.colors.sky!, theme.colors.lilac!, theme.colors.paper!];
  return pageSlide({
    id: "finale",
    label: "TEMPER / 11 · EPILOGUE",
    page: "12 / 12",
    notes: "终页：十二个音，够写一辈子。放映时在键盘页、五度圈、泛音页与布鲁斯页点击，可以看到对应的动画。",
    children: [
      text({ id: "temper-finale-kicker", frame: [56, 110, 800, 20], text: "EPILOGUE", textStyle: theme.textStyles.label }),
      text({ id: "temper-finale-quote", frame: [56, 144, 900, 84], text: "十二个音，够写一辈子。", textStyle: { base: theme.textStyles.titleCjk, fontSize: 58 } }),
      text({ id: "temper-finale-en", frame: [56, 236, 900, 60], text: "Twelve notes are enough for a lifetime.", textStyle: { fontFamily: theme.fonts.display, fontSize: 42, color: theme.colors.butter! } }),
      text({
        id: "temper-finale-copy",
        frame: [56, 320, 760, 96],
        text: "TEMPER 是一份关于十二平均律的音乐可视化手册：十二页，从毕达哥拉斯的五度到 A4 = 440 Hz。键盘、五度圈、泛音、和弦与布鲁斯，都变成了可以用眼睛“看”的图形。",
        textStyle: theme.textStyles.body,
      }),
      ...([
        ["12", "半音 / OCTAVE"],
        ["100¢", "每个半音 / SEMITONE"],
        ["1.059463", "半音频率比 2^(1/12)"],
        ["440 Hz", "A4 · ISO 16"],
      ] as const).flatMap(([value, label], index) => {
        const x = 56 + index * 190;
        return [
          rect({ id: `temper-finale-stat-${index}-rule`, frame: [x, 444, 164, 1.5], style: { fill: theme.colors.line!, stroke: "none" } }),
          text({ id: `temper-finale-stat-${index}-value`, frame: [x, 456, 180, 50], text: value, textStyle: { fontFamily: theme.fonts.display, fontSize: 34, color: theme.colors.butter! } }),
          text({ id: `temper-finale-stat-${index}-label`, frame: [x, 504, 184, 20], text: label, textStyle: { base: theme.textStyles.small, fontSize: 11.5 } }),
        ];
      }),
      ...Array.from({ length: 12 }, (_, index) => {
        const next = dots[(index + 1) % 12]!;
        return line({ id: `temper-finale-ring-${index}`, from: dots[index]!, to: next, style: { stroke: { color: theme.colors.line!, width: 1.5 } } });
      }),
      ...dots.flatMap(([x, y], index) => [
        ellipse({ id: `temper-finale-dot-${index}`, frame: [x - 13, y - 13, 26, 26], style: { fill: colors[index % colors.length]!, stroke: { color: theme.colors.ink!, width: 2 } } }),
      ]),
      ellipse({ id: "temper-finale-ring-center", frame: [ring.cx - 62, ring.cy - 62, 124, 124], style: { fill: theme.colors.ground!, stroke: { color: theme.colors.line!, width: 1.5 } } }),
      text({ id: "temper-finale-ring-label", frame: [ring.cx - 50, ring.cy - 38, 100, 64], text: "12", textStyle: { fontFamily: theme.fonts.display, fontSize: 44, color: theme.colors.butter! }, textAlign: "center" }),
      text({ id: "temper-finale-ring-sub", frame: [ring.cx - 50, ring.cy + 18, 100, 18], text: "NOTES", textStyle: { fontFamily: theme.fonts.label, fontSize: 10, color: theme.colors.muted!, letterSpacing: 2 }, textAlign: "center" }),
      text({ id: "temper-finale-colophon", frame: [56, 616, 760, 24], text: "FASLIDE — TEMPER / VOL. 01 · 12 PAGES · 1280 × 720 · A4 = 440 Hz", textStyle: { base: theme.textStyles.labelMuted, fontSize: 10.5 } }),
    ],
  });
}

export { keyboardNodes };
