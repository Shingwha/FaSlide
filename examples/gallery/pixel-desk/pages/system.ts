import { ellipse, rect, defineSlide, type Slide, text, type AnimationSpec, type AuthorChild } from "@faslide/sdk";
import { PixelGrid } from "../lib/pixel";
import theme from "../theme";
import { pageMark } from "../ui/chrome";

const GREEN = "#9BE38F";
const DIM = "#4F8F6B";

function moonRows(): string[] {
  const grid = new PixelGrid(20, 20);
  grid.circle(10, 10, 8.4, "y");
  grid.circle(13, 8.5, 7.2, ".");
  return grid.rows();
}

export function bootSlide(): Slide {
  const blocks = Array.from({ length: 24 }, (_, index) => index);
  const blockAnimation = (index: number): AnimationSpec => ({
    effect: "appear",
    start: index === 0 ? "onClick" : "withPrevious",
    delay: index * 45,
  });

  return defineSlide({
    id: "boot",
    transition: { effect: "fade" },
    background: theme.colors.terminal,
    notes: [
      "Boot sequence. Click to advance each POST line, then fill the progress bar.",
      "Every line and block is editable text or a native rectangle.",
    ].join("\n"),
    children: [
      text({ id: "boot-brand", frame: [48, 36, 420, 24], text: "PIXEL BIOS v1.0", textStyle: { base: theme.textStyles.uiSmall, color: GREEN } }),
      pageMark({ id: "boot-page", index: "02", color: GREEN }),
      rect({ id: "boot-rule", frame: [48, 68, 928, 2], style: { fill: DIM, stroke: "none" } }),

      text({ id: "boot-line-1", frame: [48, 124, 900, 44], text: "Memory test: 640K OK", textStyle: { base: theme.textStyles.terminal, color: GREEN } }),
      text({
        id: "boot-line-2",
        frame: [48, 176, 900, 44],
        text: "Detecting native shapes ............ 128 found",
        textStyle: { base: theme.textStyles.terminal, color: GREEN },
        animation: { effect: "fade", start: "onClick", duration: 180 },
      }),
      text({
        id: "boot-line-3",
        frame: [48, 228, 900, 44],
        text: "Loading pixel fonts ................ OK",
        textStyle: { base: theme.textStyles.terminal, color: GREEN },
        animation: { effect: "fade", start: "onClick", duration: 180 },
      }),
      text({
        id: "boot-line-4",
        frame: [48, 280, 900, 44],
        text: "Mounting C:\\PIXEL_DESK ............ OK",
        textStyle: { base: theme.textStyles.terminal, color: GREEN },
        animation: { effect: "fade", start: "onClick", duration: 180 },
      }),

      rect({ id: "boot-bar-frame", frame: [48, 366, 928, 44], style: { fill: "none", stroke: { color: GREEN, width: 3 } } }),
      ...blocks.map((index) => rect({
        id: `boot-block-${index}`,
        frame: [58 + index * 38, 374, 34, 28],
        style: { fill: index < 18 ? GREEN : index < 22 ? theme.colors.yellow! : theme.colors.coral!, stroke: "none" },
        animation: blockAnimation(index),
      })),
      text({
        id: "boot-line-5",
        frame: [48, 434, 900, 44],
        text: "Starting PIXEL DESK ...",
        textStyle: { base: theme.textStyles.terminal, color: GREEN },
        animation: { effect: "fade", start: "withPrevious", delay: 1100, duration: 220 },
      }),
      text({
        id: "boot-prompt",
        frame: [48, 486, 700, 44],
        text: "Press any key to continue",
        textStyle: { base: theme.textStyles.terminal, color: theme.colors.yellow! },
        animation: { effect: "fade", start: "onClick", duration: 180 },
      }),
      rect({
        id: "boot-caret",
        frame: [356, 496, 14, 24],
        style: { fill: theme.colors.yellow!, stroke: "none" },
        animation: { effect: "appear", start: "withPrevious", delay: 200 },
      }),

      text({ id: "boot-hint", frame: [48, 700, 500, 24], text: "CLICK TO ADVANCE", textStyle: { base: theme.textStyles.uiSmall, color: DIM } }),
      text({ id: "boot-version", frame: [700, 700, 276, 24], text: "NATIVE SHAPES / 0 IMAGES", textStyle: { base: theme.textStyles.uiSmall, color: DIM }, textAlign: "right" }),
    ],
  });
}

export function bsodSlide(): Slide {
  return defineSlide({
    id: "bsod",
    transition: { effect: "zoom" },
    background: theme.colors.bsod,
    notes: [
      "Blue screen. A playful fictional crash caused by too many native shapes.",
      "Click to reveal each line of the error report.",
    ].join("\n"),
    children: [
      text({ id: "bsod-brand", frame: [64, 48, 420, 32], text: "PIXEL DESK", textStyle: { base: theme.textStyles.ui, color: theme.colors.white! } }),
      pageMark({ id: "bsod-page", index: "10", color: theme.colors.white! }),
      text({ id: "bsod-face", frame: [64, 104, 300, 104], text: ":(", textStyle: { base: theme.textStyles.display, color: theme.colors.white! } }),
      text({
        id: "bsod-line-1",
        frame: [64, 256, 900, 44],
        text: "A fatal exception 0x00 has occurred at 0028:C0011E36.",
        textStyle: { base: theme.textStyles.terminal, fontSize: 24, color: theme.colors.white! },
        animation: { effect: "fade", start: "onClick", duration: 200 },
      }),
      text({
        id: "bsod-line-2",
        frame: [64, 308, 900, 44],
        text: "The current application will be terminated.",
        textStyle: { base: theme.textStyles.terminal, fontSize: 24, color: theme.colors.white! },
        animation: { effect: "fade", start: "onClick", duration: 200 },
      }),
      text({
        id: "bsod-line-3",
        frame: [64, 392, 920, 44],
        text: "* Too many native shapes. Please reduce the node count.",
        textStyle: { base: theme.textStyles.terminal, fontSize: 24, color: theme.colors.white! },
        animation: { effect: "fade", start: "onClick", duration: 200 },
      }),
      text({
        id: "bsod-line-4",
        frame: [64, 444, 920, 44],
        text: "* Press any key to restart your presentation.",
        textStyle: { base: theme.textStyles.terminal, fontSize: 24, color: theme.colors.white! },
        animation: { effect: "fade", start: "onClick", duration: 200 },
      }),
      text({
        id: "bsod-line-5",
        frame: [64, 496, 920, 44],
        text: "* Press CTRL+ALT+DEL to lose unsaved work.",
        textStyle: { base: theme.textStyles.terminal, fontSize: 24, color: theme.colors.white! },
        animation: { effect: "fade", start: "onClick", duration: 200 },
      }),
      text({ id: "bsod-hint", frame: [64, 632, 700, 24], text: "CLICK TO REBOOT", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.yellow! } }),
      rect({ id: "bsod-caret", frame: [228, 628, 14, 24], style: { fill: theme.colors.yellow!, stroke: "none" } }),
      text({ id: "bsod-code", frame: [700, 700, 260, 24], text: "ERROR 0x00 / SHAPES", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.white! }, textAlign: "right" }),
    ],
  });
}

export function shutdownSlide(): Slide {
  const stars = [
    { x: 96, y: 112, size: 6 },
    { x: 208, y: 196, size: 4 },
    { x: 156, y: 320, size: 4 },
    { x: 320, y: 96, size: 4 },
    { x: 512, y: 150, size: 6 },
    { x: 640, y: 88, size: 4 },
    { x: 708, y: 256, size: 4 },
    { x: 884, y: 300, size: 6 },
    { x: 920, y: 120, size: 4 },
    { x: 812, y: 520, size: 4 },
    { x: 128, y: 560, size: 4 },
  ];

  return defineSlide({
    id: "shutdown",
    transition: { effect: "fade" },
    background: "#0A0D0C",
    notes: "Shutdown screen. Text fades in on click; the power glyph pulses.",
    children: [
      ...stars.map((star, index) => rect({
        id: `shutdown-star-${index}`,
        frame: [star.x, star.y, star.size, star.size],
        style: { fill: index % 3 === 0 ? theme.colors.yellow! : theme.colors.greyDark!, stroke: "none" },
      })),
      text({ id: "shutdown-page", frame: [884, 16, 120, 24], text: "11 / 12", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.greyDark! }, textAlign: "right" }),
      ...(() => {
        const moon = moonRows();
        const nodes: AuthorChild[] = [];
        moon.forEach((row, rowIndex) => {
          let column = 0;
          while (column < row.length) {
            const symbol = row[column]!;
            let end = column + 1;
            while (end < row.length && row[end] === symbol) end++;
            if (symbol === "y") {
              nodes.push(rect({
                id: `shutdown-moon-${rowIndex}-${column}`,
                frame: [776 + column * 6, 88 + rowIndex * 6, (end - column) * 6, 6],
                style: { fill: theme.colors.yellow!, stroke: "none" },
              }));
            }
            column = end;
          }
        });
        return nodes;
      })(),
      text({
        id: "shutdown-line-1",
        frame: [64, 290, 896, 64],
        text: "It is now safe to turn off",
        textStyle: { base: theme.textStyles.title, fontSize: 48, color: theme.colors.yellow! },
        textAlign: "center",
        animation: { effect: "fade", start: "onClick", duration: 700 },
      }),
      text({
        id: "shutdown-line-2",
        frame: [64, 360, 896, 64],
        text: "your computer.",
        textStyle: { base: theme.textStyles.title, fontSize: 48, color: theme.colors.yellow! },
        textAlign: "center",
        animation: { effect: "fade", start: "withPrevious", delay: 450, duration: 700 },
      }),
      text({ id: "shutdown-sub", frame: [64, 452, 896, 24], text: "PIXEL DESK HAS SHUT DOWN", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.greyDark! }, textAlign: "center" }),
      ellipse({
        id: "shutdown-power-ring",
        frame: [472, 540, 80, 80],
        style: { fill: "none", stroke: { color: theme.colors.yellow!, width: 8 } },
        animation: { effect: "pulse", scale: 1.08, start: "onClick", duration: 900 },
      }),
      rect({ id: "shutdown-power-bar", frame: [508, 520, 8, 44], style: { fill: theme.colors.yellow!, stroke: "none" } }),
      text({ id: "shutdown-goodnight", frame: [64, 676, 896, 24], text: "GOOD NIGHT · SEE YOU TOMORROW", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.greyDark! }, textAlign: "center" }),
    ],
  });
}
