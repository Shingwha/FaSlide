import { path, type Animated, type BoxInput, type ColorValue, type PathCommand, type ShapeSpec } from "./authoring";
import { tupleCommands, type LibraryIconName } from "./icon-library";
import { ICON_MARK } from "./theme-defaults";

export type { LibraryIconName };

export type IconStroke = ColorValue | { color: ColorValue; width?: number };

export interface IconOptions extends Animated {
  /** Outline catalog name printed by `faslide icons list`. */
  name: LibraryIconName;
  box?: BoxInput;
  /** Plain color/descriptor; omitted uses neutral #111827 at width 2. */
  stroke?: IconStroke;
  opacity?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Build a native editable outline shape from the bundled Lucide catalog. */
export function libraryIcon(options: IconOptions): ShapeSpec {
  const { name, box = [0, 0, 28, 28], stroke: strokeInput, opacity, id, motion, ...rest } = options;
  const commands = tupleCommands(name);
  if (!commands) throw new TypeError(`Unknown library icon: ${String(name)}`);
  let stroke: unknown;
  if (strokeInput === undefined) {
    stroke = { color: "#111827", width: 2 };
  } else if (typeof strokeInput === "string" || (isRecord(strokeInput) && !Object.prototype.hasOwnProperty.call(strokeInput, "color"))) {
    // A bare color or ColorRef handle becomes an icon stroke descriptor of width 2.
    stroke = { color: strokeInput, width: 2 };
  } else if (isRecord(strokeInput)) {
    stroke = { ...strokeInput, width: strokeInput.width === undefined ? 2 : strokeInput.width };
  } else {
    stroke = strokeInput;
  }
  const result = path({
    ...rest,
    ...(id !== undefined ? { id } : {}),
    ...(motion !== undefined ? { motion } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    box,
    viewBox: { width: 24, height: 24 },
    commands: commands as PathCommand[],
    fill: null,
    stroke: stroke as IconStroke,
  });
  Object.defineProperty(result, ICON_MARK, { value: true, enumerable: false });
  return result;
}
