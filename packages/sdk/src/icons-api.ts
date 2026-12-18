import { path, type Animated, type Shape } from "./authoring";
import { tupleCommands, type LibraryIconName } from "./icon-library";
import type { BoxInput, PathCommand, SizeInput } from "./primitives";
import type { ColorValue, StrokeValue } from "./theme";

export type { LibraryIconName };

export type IconStroke = ColorValue | { color: ColorValue; width?: number };

export interface IconOptions extends Animated {
  icon: LibraryIconName;
  box?: BoxInput;
  frame?: BoxInput;
  size?: SizeInput;
  style?: { stroke?: IconStroke };
  opacity?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function libraryIcon(options: IconOptions): Shape {
  const { icon, box, frame = box ?? [0, 0, 28, 28], size, style, ...rest } = options;
  const commands = tupleCommands(icon);
  if (!commands) throw new TypeError(`Unknown library icon: ${String(icon)}`);

  const input = style?.stroke;
  const stroke: StrokeValue = input === undefined
    ? { color: "#111827", width: 2 }
    : typeof input === "string" || (isRecord(input) && "$theme" in input)
      ? { color: input as ColorValue, width: 2 }
      : isRecord(input)
        ? { ...input, width: input.width ?? 2 } as StrokeValue
        : input;

  return path({
    ...rest,
    frame,
    ...(size !== undefined ? { size } : {}),
    viewBox: { width: 24, height: 24 },
    commands: commands as PathCommand[],
    style: { ...style, stroke },
  });
}
