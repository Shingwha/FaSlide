import { path, stroke, type IconOptions } from "./index";
import { LIBRARY_ICON_NAMES, tupleCommands } from "./icon-library";

export { LIBRARY_ICON_NAMES };
export type LibraryIconName = string;

/**
 * Extended native vector icon library (built from Lucide path data, ISC, normalized to FaSlide path commands).
 * Every icon is stroke-only custom geometry authored as an editable Shape; no images or icon fonts.
 * Kept in a separate entry so browser apps can load the icon catalogue on demand.
 */
export function libraryIcon(name: LibraryIconName, options: IconOptions = {}): ReturnType<typeof path> {
  const commands = tupleCommands(name);
  if (!commands) throw new Error(`未知扩展图标：${String(name)}`);
  return path({ width: 24, height: 24 }, commands, {
    id: options.id ?? `icon-${name}`,
    name: options.name ?? `lucide:${name}`,
    box: options.box ?? [0, 0, 28, 28],
    fill: null,
    stroke: stroke(options.color ?? "ink.primary", options.strokeWidth ?? 2, { dash: "solid" }),
    ...(options.opacity !== undefined ? { opacity: options.opacity } : {}),
  });
}
