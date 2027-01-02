import { line, path, rect, roundRect, text, type AnimationSpec, type AuthorChild, type ColorValue, type PathCommand } from "@faslide/sdk";
import theme from "../theme";

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
export const FIFTHS = ["C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#", "F"] as const;
export const RELATIVE_MINORS = ["Am", "Em", "Bm", "F#m", "C#m", "G#m", "D#m", "A#m", "Fm", "Cm", "Gm", "Dm"] as const;
export const WHITE_NAMES = ["C", "D", "E", "F", "G", "A", "B"] as const;
export const BLACK_AFTER_WHITE = [0, 1, 3, 4, 5] as const;

export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function cents(ratio: number): number {
  return 1200 * Math.log2(ratio);
}

export function etRatio(semitones: number): number {
  return 2 ** (semitones / 12);
}

export interface Interval {
  semitones: number;
  name: string;
  short: string;
  ratio: string;
  value: number;
}

export const INTERVALS: readonly Interval[] = [
  { semitones: 0, name: "纯一度", short: "P1", ratio: "1/1", value: 1 },
  { semitones: 1, name: "小二度", short: "m2", ratio: "16/15", value: 16 / 15 },
  { semitones: 2, name: "大二度", short: "M2", ratio: "9/8", value: 9 / 8 },
  { semitones: 3, name: "小三度", short: "m3", ratio: "6/5", value: 6 / 5 },
  { semitones: 4, name: "大三度", short: "M3", ratio: "5/4", value: 5 / 4 },
  { semitones: 5, name: "纯四度", short: "P4", ratio: "4/3", value: 4 / 3 },
  { semitones: 6, name: "三全音", short: "TT", ratio: "45/32", value: 45 / 32 },
  { semitones: 7, name: "纯五度", short: "P5", ratio: "3/2", value: 3 / 2 },
  { semitones: 8, name: "小六度", short: "m6", ratio: "8/5", value: 8 / 5 },
  { semitones: 9, name: "大六度", short: "M6", ratio: "5/3", value: 5 / 3 },
  { semitones: 10, name: "小七度", short: "m7", ratio: "9/5", value: 9 / 5 },
  { semitones: 11, name: "大七度", short: "M7", ratio: "15/8", value: 15 / 8 },
  { semitones: 12, name: "纯八度", short: "P8", ratio: "2/1", value: 2 },
];

export interface ModeInfo {
  name: string;
  cjk: string;
  steps: string;
  offsets: readonly number[];
  characteristic: number;
  color: ColorValue;
}

export const MODES: readonly ModeInfo[] = [
  { name: "Ionian", cjk: "伊奥尼亚", steps: "W-W-H-W-W-W-H", offsets: [0, 2, 4, 5, 7, 9, 11], characteristic: 11, color: theme.colors.butter! },
  { name: "Dorian", cjk: "多利亚", steps: "W-H-W-W-W-H-W", offsets: [0, 2, 3, 5, 7, 9, 10], characteristic: 9, color: theme.colors.sky! },
  { name: "Phrygian", cjk: "弗里吉亚", steps: "H-W-W-W-H-W-W", offsets: [0, 1, 3, 5, 7, 8, 10], characteristic: 1, color: theme.colors.coral! },
  { name: "Lydian", cjk: "利底亚", steps: "W-W-W-H-W-W-H", offsets: [0, 2, 4, 6, 7, 9, 11], characteristic: 6, color: theme.colors.lilac! },
  { name: "Mixolydian", cjk: "混合利底亚", steps: "W-W-H-W-W-H-W", offsets: [0, 2, 4, 5, 7, 9, 10], characteristic: 10, color: theme.colors.sage! },
  { name: "Aeolian", cjk: "爱奥利亚", steps: "W-H-W-W-H-W-W", offsets: [0, 2, 3, 5, 7, 8, 10], characteristic: 8, color: theme.colors.sky! },
  { name: "Locrian", cjk: "洛克里亚", steps: "H-W-W-H-W-W-W", offsets: [0, 1, 3, 5, 6, 8, 10], characteristic: 6, color: theme.colors.coral! },
];

export const CHORDS = [
  { name: "MAJOR", cjk: "大三和弦", formula: "1 · 3 · 5", steps: "4 + 3", example: "C E G", tones: [0, 4, 7], color: theme.colors.butter! },
  { name: "MINOR", cjk: "小三和弦", formula: "1 · b3 · 5", steps: "3 + 4", example: "C Eb G", tones: [0, 3, 7], color: theme.colors.sky! },
  { name: "DIMINISHED", cjk: "减三和弦", formula: "1 · b3 · b5", steps: "3 + 3", example: "C Eb Gb", tones: [0, 3, 6], color: theme.colors.coral! },
  { name: "AUGMENTED", cjk: "增三和弦", formula: "1 · 3 · #5", steps: "4 + 4", example: "C E G#", tones: [0, 4, 8], color: theme.colors.lilac! },
  { name: "SUS2", cjk: "挂二和弦", formula: "1 · 2 · 5", steps: "2 + 5", example: "C D G", tones: [0, 2, 7], color: theme.colors.sage! },
  { name: "SUS4", cjk: "挂四和弦", formula: "1 · 4 · 5", steps: "5 + 2", example: "C F G", tones: [0, 5, 7], color: theme.colors.sage! },
];

export const BLUES_BARS: readonly ("I" | "IV" | "V")[] = ["I", "I", "I", "I", "IV", "IV", "I", "I", "V", "IV", "I", "V"];

/** Sine-like standing wave polyline across [x, x + width]. */
export function waveCommands(x: number, y: number, width: number, amplitude: number, halfWaves: number, steps = 96, phase = 0): PathCommand[] {
  const out: PathCommand[] = [];
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    const px = x + width * t;
    const py = y + amplitude * Math.sin(Math.PI * halfWaves * t + phase);
    out.push(index === 0 ? { type: "M", x: px, y: py } : { type: "L", x: px, y: py });
  }
  return out;
}

/** Harmonic waveform of a periodic signal over `cycles` periods. */
export function signalCommands(x: number, y: number, width: number, amplitude: number, cycles: number, shape: (t: number) => number, steps = 180): PathCommand[] {
  const out: PathCommand[] = [];
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    const px = x + width * t;
    const py = y - amplitude * shape(t * cycles);
    out.push(index === 0 ? { type: "M", x: px, y: py } : { type: "L", x: px, y: py });
  }
  return out;
}

export interface KeyboardOptions {
  id: string;
  x: number;
  y: number;
  whiteWidth: number;
  whiteHeight: number;
  blackWidth: number;
  blackHeight: number;
  octaves: number;
  highlight?: readonly number[];
  highlightColor?: ColorValue;
  labels?: boolean;
  labelColor?: ColorValue;
  animation?: (whiteIndex: number) => AnimationSpec | undefined;
}

/** Native piano keyboard starting at C. Returns nodes and the white-key x positions. */
export function keyboardNodes(options: KeyboardOptions): { nodes: AuthorChild[]; whiteX: (index: number) => number } {
  const { id, x, y, whiteWidth, whiteHeight, blackWidth, blackHeight, octaves } = options;
  const whiteCount = octaves * 7 + 1;
  const nodes: AuthorChild[] = [];
  const highlight = new Set(options.highlight ?? []);
  for (let index = 0; index < whiteCount; index++) {
    const fill = highlight.has(index) ? options.highlightColor ?? theme.colors.butter! : theme.colors.paper!;
    const animation = options.animation?.(index);
    nodes.push(roundRect({
      id: `${id}-white-${index}`,
      frame: [x + index * whiteWidth + 1, y, whiteWidth - 2, whiteHeight],
      style: { fill, stroke: { color: theme.colors.ink!, width: 1.5 }, borderRadius: 4 },
      ...(animation ? { animation } : {}),
    }));
  }
  for (let octave = 0; octave < octaves; octave++) {
    for (const offset of BLACK_AFTER_WHITE) {
      const center = x + (octave * 7 + offset + 1) * whiteWidth;
      nodes.push(roundRect({
        id: `${id}-black-${octave}-${offset}`,
        frame: [center - blackWidth / 2, y, blackWidth, blackHeight],
        style: { fill: theme.colors.ink!, stroke: { color: "#000000", width: 1 }, borderRadius: 3 },
      }));
      nodes.push(rect({ id: `${id}-black-shine-${octave}-${offset}`, frame: [center - blackWidth / 2 + 3, y + 4, blackWidth - 6, 2], style: { fill: { color: "#FFFFFF", opacity: 0.16 }, stroke: "none" } }));
    }
  }
  if (options.labels) {
    for (let octave = 0; octave < octaves; octave++) {
      for (let w = 0; w < 7; w++) {
        const index = octave * 7 + w;
        nodes.push(text({
          id: `${id}-label-${index}`,
          frame: [x + index * whiteWidth, y + whiteHeight - 32, whiteWidth, 26],
          text: WHITE_NAMES[w]!,
          textStyle: { fontFamily: theme.fonts.label, fontSize: Math.max(11, whiteWidth * 0.24), color: options.labelColor ?? theme.colors.mutedInk!, fontWeight: "bold" },
          textAlign: "center",
        }));
      }
    }
    nodes.push(text({
      id: `${id}-label-last`,
      frame: [x + (whiteCount - 1) * whiteWidth, y + whiteHeight - 32, whiteWidth, 26],
      text: "C",
      textStyle: { fontFamily: theme.fonts.label, fontSize: Math.max(11, whiteWidth * 0.24), color: options.labelColor ?? theme.colors.mutedInk!, fontWeight: "bold" },
      textAlign: "center",
    }));
  }
  return { nodes, whiteX: (index: number) => x + index * whiteWidth };
}

export function circleCommands(cx: number, cy: number, r: number, steps = 48): PathCommand[] {
  const out: PathCommand[] = [];
  for (let index = 0; index <= steps; index++) {
    const a = (index / steps) * Math.PI * 2;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    out.push(index === 0 ? { type: "M", x, y } : { type: "L", x, y });
  }
  out.push({ type: "Z" });
  return out;
}

export { line, path };
