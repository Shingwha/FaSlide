export const OOXML_DASH_PRESETS = [
  "solid",
  "dot",
  "dash",
  "lgDash",
  "dashDot",
  "lgDashDot",
  "lgDashDotDot",
  "sysDot",
  "sysDash",
  "sysDashDot",
  "sysDashDotDot",
] as const;

export type OoxmlDashPreset = typeof OOXML_DASH_PRESETS[number];

const DASH_PRESET_SET: ReadonlySet<string> = new Set(OOXML_DASH_PRESETS);

/** Accept an OOXML preset, "none", or numeric dash/gap lengths such as "8 5". */
export function isValidDasharray(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed === "none" || DASH_PRESET_SET.has(trimmed)) return true;
  const parts = trimmed.split(/[\s,]+/).filter(Boolean);
  return parts.length >= 2
    && parts.length % 2 === 0
    && parts.every((part) => Number.isFinite(Number(part)) && Number(part) >= 0);
}
