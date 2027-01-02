import { rect, text, type AuthorChild, type ColorValue, type TextStyleLike } from "@faslide/sdk";
import theme from "../theme";

export const W = 1080;
export const H = 1350;
export const MARGIN = 72;
export const CONTENT_W = W - MARGIN * 2;
export const HEADER_Y = 56;
export const FOOTER_Y = 1272;

function microStyle(color?: ColorValue): TextStyleLike {
  return color === undefined ? theme.textStyles.micro! : { base: theme.textStyles.micro!, color };
}

export function sealNode(id: string, x: number, y: number, size: number, char: string): AuthorChild[] {
  return [
    rect({ id: `${id}-bg`, frame: [x, y, size, size], style: { fill: theme.colors.cinnabar!, stroke: "none" } }),
    text({
      id: `${id}-char`,
      frame: [x, y + size * 0.1, size, size * 0.8],
      text: char,
      textStyle: { base: theme.textStyles.seal, fontSize: size * 0.58 },
      textAlign: "center",
      verticalAnchor: "middle",
    }),
  ];
}

export interface ChromeOptions {
  left: string;
  right: string;
  footerLeft: string;
  footerRight: string;
  color?: ColorValue;
}

export function pageChrome(id: string, options: ChromeOptions): AuthorChild[] {
  const textStyle = microStyle(options.color);
  const dim = options.color ? 0.78 : undefined;
  return [
    text({ id: `${id}-head-left`, frame: [MARGIN, HEADER_Y, 620, 24], text: options.left, textStyle, ...(dim !== undefined ? { opacity: dim } : {}) }),
    text({ id: `${id}-head-right`, frame: [W - MARGIN - 360, HEADER_Y, 360, 24], text: options.right, textStyle, textAlign: "right", ...(dim !== undefined ? { opacity: dim } : {}) }),
    text({ id: `${id}-foot-left`, frame: [MARGIN, FOOTER_Y, 620, 24], text: options.footerLeft, textStyle, ...(dim !== undefined ? { opacity: dim } : {}) }),
    text({ id: `${id}-foot-right`, frame: [W - MARGIN - 360, FOOTER_Y, 360, 24], text: options.footerRight, textStyle, textAlign: "right", ...(dim !== undefined ? { opacity: dim } : {}) }),
  ];
}
