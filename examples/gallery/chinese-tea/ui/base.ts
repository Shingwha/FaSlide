import {
  rect,
  text,
  roundRect,
  type AuthorChild,
  type ColorValue,
} from "@faslide/sdk";
import { theme } from "../theme";

export const PAGE_W = 1280;
export const PAGE_H = 720;
export const TOTAL_PAGES = 12;
export const M = 72;
export const pad2 = (n: number) => String(n).padStart(2, "0");

interface FooterOptions {
  dark?: boolean;
  x?: number;
  width?: number;
  total?: number;
}

/** 统一的页脚：细分隔线、刊物式页名与 Oranienbaum 页码。 */
export function footer(page: number, options: FooterOptions = {}): AuthorChild {
  const { dark = false, x = M, width = 1136, total = TOTAL_PAGES } = options;
  return [
    rect({
      frame: [x, 668, width, 1],
      style: { fill: { color: dark ? theme.colors.onDark! : theme.colors.ink!, opacity: dark ? 0.2 : 0.12 } },
    }),
    text({
      frame: [x, 679, Math.max(180, width - 140), 18],
      text: "一盏中国茶  /  A CUP OF CHINESE TEA",
      textStyle: {
        base: theme.textStyles.footer,
        color: dark ? theme.colors.onDarkMuted : theme.colors.muted,
      },
    }),
    text({
      frame: [x + width - 140, 675, 140, 24],
      text: `${pad2(page)} / ${pad2(total)}`,
      textAlign: "right",
      textStyle: {
        base: theme.textStyles.folio,
        color: dark ? theme.colors.goldLight : theme.colors.muted,
      },
    }),
  ];
}

interface EyebrowOptions {
  x?: number;
  y?: number;
  color?: ColorValue;
  line?: boolean;
  width?: number;
}

/** 细金线 + 小号大写的中英文眉标。 */
export function eyebrow(label: string, options: EyebrowOptions = {}): AuthorChild {
  const { x = M, y = 48, color = theme.colors.gold, line = true, width = 700 } = options;
  return [
    line
      ? rect({
          frame: [x, y + 8, 26, 1.5],
          style: { fill: color },
        })
      : null,
    text({
      frame: [line ? x + 38 : x, y, width, 22],
      text: label,
      textStyle: { base: theme.textStyles.eyebrow, color },
    }),
  ];
}

/** 朱砂小印。 */
export function seal(char: string, x: number, y: number, size = 44, fontSize = 24): AuthorChild {
  return roundRect({
    frame: [x, y, size, size],
    style: {
      fill: theme.colors.seal,
      borderRadius: 3,
      boxShadow: { color: "#000000", blur: 18, offsetY: 6, opacity: 0.18 },
    },
    textFrame: {
      text: char,
      padding: 0,
      textStyle: {
        fontFamily: theme.fonts.heading,
        fontSize,
        fontWeight: "bold",
        lineHeight: 1.0,
        color: "#FFF8EC",
      },
      textAlign: "center",
      verticalAnchor: "middle",
    },
  });
}
