import { path, type CommonProps, type PathCommand } from "./authoring";
import { LIBRARY_ICON_NAMES, tupleCommands, type LibraryIconName } from "./icon-library";
import { stroke, type ColorValue, type Theme } from "./theme";

export { LIBRARY_ICON_NAMES };
export type { LibraryIconName };

export interface IconOptions extends CommonProps {
  /** Lucide catalog name. */
  name: LibraryIconName;
  box?: [number, number, number, number] | { x: number; y: number; width: number; height: number };
  color?: ColorValue;
  strokeWidth?: number;
  /** Optional theme metadata (unused by rendering; retained on the author value for validation). */
  theme?: Theme;
}

/** Build a native editable outline shape from the bundled Lucide catalog. */
export function libraryIcon(options: IconOptions) {
  const { name, box = [0, 0, 28, 28], color, strokeWidth = 2, opacity, id, motion } = options;
  const commands = tupleCommands(name);
  if (!commands) throw new TypeError(`Unknown library icon: ${String(name)}`);
  return path({
    viewBox: { width: 24, height: 24 },
    commands: commands as PathCommand[],
    box,
    fill: null,
    stroke: stroke(color ?? "#111827", strokeWidth, { dash: "solid" }),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(id ? { id } : {}),
    ...(motion !== undefined ? { motion } : {}),
  });
}
