/**
 * Built-in library metadata derived from assets/fonts/registry.json. Core resolves registered
 * font references against this table; font bytes load lazily from the local cache or the
 * library download sources.
 */
import registry from "../../../../assets/fonts/registry.json" with { type: "json" };

export interface BuiltinFontMeta {
  /** Registry key (may be localized, e.g. "思源宋体"). */
  key: string;
  /** Registered embeddable family name. */
  family: string;
  /** Font file basename; also the builtin:<file> source suffix. */
  file: string;
  weight: number;
  italic: boolean;
  aliases?: readonly string[];
}

const BUILTIN_FONT_METADATA: readonly BuiltinFontMeta[] = registry.fonts.map((entry) => ({
  key: entry.key,
  family: entry.family,
  file: entry.file,
  weight: entry.weight,
  italic: entry.italic,
  ...(entry.aliases ? { aliases: entry.aliases } : {}),
}));

export const DEFAULT_THEME_FONT_FAMILY = "MiSans";
export const THEME_FONT_ROLES = ["heading", "body", "emphasis", "mono"] as const;
export type ThemeFontRole = (typeof THEME_FONT_ROLES)[number];

/** Resolve a library font by its exact registered family name. */
export function findBuiltinFontMeta(ref: string): BuiltinFontMeta | undefined {
  if (typeof ref !== "string" || ref.length === 0) return undefined;
  return BUILTIN_FONT_METADATA.find((entry) => entry.family === ref);
}

export function builtinFontFormat(entry: BuiltinFontMeta): "ttf" | "otf" {
  return /\.otf$/i.test(entry.file) ? "otf" : "ttf";
}
