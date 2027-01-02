import {
  text,
  type ColorValue,
  type FrameInput,
  type TextAlign,
  type TextContent,
} from "@faslide/sdk";
import type { DeckTheme } from "../theme";

export interface TypeNodeOptions {
  id?: string;
  name?: string;
  frame: FrameInput;
  text: TextContent;
  fontSize: number;
  color: ColorValue;
  font?: "heading" | "body" | "label";
  textAlign?: TextAlign;
  lineHeight?: number;
  letterSpacing?: number;
}

export function typeNode(theme: DeckTheme, options: TypeNodeOptions) {
  const base =
    options.font === "body"
      ? theme.textStyles.body
      : options.font === "label"
        ? theme.textStyles.label
        : theme.textStyles.h2;

  return text({
    id: options.id,
    name: options.name,
    frame: options.frame,
    text: options.text,
    ...(options.textAlign !== undefined ? { textAlign: options.textAlign } : {}),
    textStyle: {
      base,
      fontSize: options.fontSize,
      lineHeight: options.lineHeight ?? 1.0,
      color: options.color,
      ...(options.letterSpacing !== undefined ? { letterSpacing: options.letterSpacing } : {}),
    },
  });
}
