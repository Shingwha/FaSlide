import { rect, defineSlide, type Slide, text } from "@faslide/sdk";
import { COLORS, type ColorEntry } from "../data/colors";
import { contrastOn, rgbText, tones } from "../lib/color";
import { CONTENT_W, MARGIN, pageChrome } from "../ui/frame";
import theme, { paletteHex } from "../theme";

const paper = paletteHex.paper;
const ink = paletteHex.ink;
const TONE_W = (CONTENT_W - 4 * 24) / 5;
const TONE_Y = 976;

export function swatchSlide(entry: ColorEntry, index: number): Slide {
  const fg = contrastOn(entry.hex, paper, ink);
  const number = String(index + 1).padStart(2, "0");
  const id = entry.id;
  const micro = { base: theme.textStyles.micro!, color: fg };
  return defineSlide({
    id,
    transition: { effect: "fade" },
    background: entry.hex,
    notes: [
      `${entry.name}（${entry.latin}）— ${entry.note}`,
      `诗句：${entry.quote.source}“${entry.quote.text}”`,
      `参考色值：${entry.hex} · RGB ${rgbText(entry.hex)}；页面下方为浓淡五阶。`,
    ].join("\n"),
    children: [
      ...pageChrome(id, {
        left: "传统色 / CHINESE TRADITIONAL COLORS",
        right: `NO. ${number} / 12`,
        footerLeft: "传统色 · 十二色",
        footerRight: "FASLIDE / 2026",
        color: fg,
      }),
      text({ id: `${id}-name`, frame: [MARGIN - 8, 136, 820, 340], text: entry.name, textStyle: { base: theme.textStyles.name, color: fg } }),
      text({ id: `${id}-latin`, frame: [MARGIN, 486, 700, 40], text: entry.latin, textStyle: { base: theme.textStyles.latin, color: fg } }),
      text({ id: `${id}-values`, frame: [MARGIN, 532, 760, 28], text: `${entry.hex} · RGB ${rgbText(entry.hex)}`, textStyle: { base: theme.textStyles.value, color: fg }, opacity: 0.86 }),
      rect({ id: `${id}-rule`, frame: [MARGIN, 586, CONTENT_W, 2], style: { fill: fg, stroke: "none" }, opacity: 0.3 }),
      text({ id: `${id}-quote`, frame: [MARGIN, 620, CONTENT_W, 80], text: entry.quote.text, textStyle: { base: theme.textStyles.quote, color: fg } }),
      text({ id: `${id}-source`, frame: [MARGIN, 712, 640, 30], text: entry.quote.source, textStyle: { base: theme.textStyles.source, color: fg }, opacity: 0.78 }),
      text({ id: `${id}-note`, frame: [MARGIN, 776, 820, 90], text: entry.note, textStyle: { base: theme.textStyles.note, color: fg }, opacity: 0.9 }),
      text({ id: `${id}-tones-label`, frame: [MARGIN, 926, 400, 24], text: "浓淡 / TONES", textStyle: micro, opacity: 0.78 }),
      ...tones(entry.hex, ink, paper).flatMap((tone, step) => {
        const x = MARGIN + step * (TONE_W + 24);
        return [
          rect({
            id: `${id}-tone-${step}`,
            frame: [x, TONE_Y, TONE_W, 112],
            style: { fill: tone, stroke: { color: fg, width: 1, opacity: 0.35 } },
            animation: { effect: "fade", start: "withPrevious", delay: step * 90, duration: 500 },
          }),
          text({ id: `${id}-tone-hex-${step}`, frame: [x, TONE_Y + 122, TONE_W, 20], text: tone, textStyle: { base: theme.textStyles.micro!, fontSize: 13, color: fg }, opacity: 0.66 }),
        ];
      }),
    ],
  });
}

export function colorSlides(): Slide[] {
  return COLORS.map((entry, index) => swatchSlide(entry, index));
}
