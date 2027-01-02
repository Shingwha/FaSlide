import { container, rect, roundRect, defineSlide, type Slide, text } from "@faslide/sdk";
import { config } from "../lib/config";
import theme from "../theme";
import { logicalGroup, PixelButton, stagger } from "../ui/frame";

const mosaic = [
  "000000000000",
  "011110001110",
  "010010101010",
  "011010101110",
  "000010100010",
  "111110111110",
  "000000000000",
];

export function coverSlide(): Slide {
  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.background,
    notes: "封面：ALGORITHM ARCADE / 算法街机。所有图形均为原生可编辑 PowerPoint 对象。",
    children: [
      rect({ id: "cover-left-stripe", frame: [0, 0, 18, 720], style: { fill: theme.colors.red, stroke: "none" } }),
      logicalGroup({
        id: "cover-title-group",
        frame: [64, 40, 700, 590],
        animation: stagger(0, 0, 500),
        children: [
      text({ id: "cover-kicker", frame: [72, 48, 720, 26], text: "FA SLIDE PRESENTS / PLAYABLE CODE", textStyle: theme.textStyles.label }),
      text({
        id: "cover-title",
        frame: [72, 122, 720, 210],
        text: "ALGORITHM\nARCADE",
        textStyle: theme.textStyles.display,
        animation: { effect: "fade", duration: 500 },
      }),
      text({ id: "cover-subtitle", frame: [72, 366, 650, 74], text: config.subtitle, textStyle: theme.textStyles.body }),
      container({
        id: "cover-meta",
        frame: [72, 462, 690, 44],
        display: "flex",
        flexDirection: "row",
        gap: 12,
        children: ["5 GAMES", "12 LEVELS", "100% NATIVE"].map((label, index) => roundRect({
          id: `cover-meta-${index}`,
          size: { width: 190, height: 44 },
          style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 2 }, borderRadius: 4 },
          textFrame: {
            padding: 8, text: label, textStyle: theme.textStyles.digital, textAlign: "center", verticalAnchor: "middle" },
        })),
      }),
      ...PixelButton({
        id: "cover-start",
        frame: [72, 546, 264, 72],
        label: "PRESS START",
        fill: "red",
        animation: { effect: "pulse", scale: 1.04, start: "afterPrevious", duration: 900 },
      }),
      text({ id: "cover-coin", frame: [372, 566, 360, 30], text: "INSERT CURIOSITY TO CONTINUE", textStyle: theme.textStyles.code }),
        ],
      }),
      logicalGroup({
        id: "cover-screen-group",
        frame: [768, 126, 440, 286],
        animation: stagger(1, 180, 420),
        children: [
      rect({ id: "cover-screen-frame", frame: [768, 126, 440, 286], style: { fill: theme.colors.ink, stroke: { color: theme.colors.ink, width: 4 } } }),
      ...mosaic.flatMap((row, y) => [...row].map((cell, x) => rect({
        id: `cover-pixel-${x}-${y}`,
        frame: [792 + x * 32, 150 + y * 32, 26, 26],
        style: {
          fill: cell === "0" ? theme.colors.ink : cell === "1" ? theme.colors.red : theme.colors.blue,
          stroke: "none",
        },
        animation: { effect: "fade", duration: 180, delay: 80 + (x + y) * 18 },
      }))),
      text({ id: "cover-screen-label", frame: [792, 374, 384, 22], text: "NATIVE SHAPES / LIVE LOGIC", textStyle: { base: theme.textStyles.code, color: theme.colors.surface } }),
        ],
      }),
      logicalGroup({
        id: "cover-score-group",
        frame: [768, 440, 440, 146],
        animation: stagger(2, 180, 420),
        children: [
      rect({ id: "cover-score-panel", frame: [768, 440, 440, 146], style: { fill: theme.colors.yellow, stroke: { color: theme.colors.ink, width: 3 } } }),
      text({ id: "cover-score-label", frame: [792, 458, 384, 22], text: "HIGH SCORE", textStyle: theme.textStyles.label }),
      text({ id: "cover-score", frame: [792, 486, 250, 66], text: "012800", textStyle: { base: theme.textStyles.metric, color: theme.colors.ink, fontSize: 62 } }),
      text({ id: "cover-player", frame: [1050, 502, 134, 40], text: "PLAYER\n01", textStyle: { base: theme.textStyles.digital, fontSize: 20 }, textAlign: "right" }),
        ],
      }),
      text({ id: "cover-footer", frame: [72, 676, 900, 20], text: "CODE → NATIVE OBJECTS → POWERPOINT", textStyle: theme.textStyles.code }),
    ],
  });
}
