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

function basenameOf(file: string): string {
  return file.replace(/\\/g, "/").split("/").pop() ?? "";
}

/** Resolve a theme font reference (family, registry key, file basename with optional path, alias or builtin:<file>) to metadata. */
export function findBuiltinFontMeta(ref: string): BuiltinFontMeta | undefined {
  if (typeof ref !== "string") return undefined;
  let candidate = ref.trim();
  if (!candidate) return undefined;
  if (candidate.startsWith("builtin:")) candidate = candidate.slice("builtin:".length).trim();
  const fileCandidate = basenameOf(candidate).toLowerCase();
  const matches = (entry: BuiltinFontMeta, fold: boolean): boolean => {
    const value = fold ? candidate.toLowerCase() : candidate;
    const family = fold ? entry.family.toLowerCase() : entry.family;
    const key = fold ? entry.key.toLowerCase() : entry.key;
    const file = fold ? entry.file.toLowerCase() : entry.file;
    const aliases = entry.aliases ?? [];
    return family === value || key === value || file === value || file === fileCandidate || aliases.some((alias) => (fold ? alias.toLowerCase() : alias) === value);
  };
  for (const fold of [false, true]) {
    const hit = BUILTIN_FONT_METADATA.find((entry) => matches(entry, fold));
    if (hit) return hit;
  }
  return undefined;
}

export function builtinFontFormat(entry: BuiltinFontMeta): "ttf" | "otf" {
  return /\.otf$/i.test(entry.file) ? "otf" : "ttf";
}
