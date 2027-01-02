import { type DiagnosticLocator, type Insets } from "@faslide/contracts";
import {
  isStrictHex6,
  type GlowDef,
  type PaintDef,
  type ResolvedStroke,
  type ShadowTokenDef,
  type TableBorderDef,
  type Theme,
  type ThemeDataColors,
  type ThemePalette,
  type TypeStyleDef,
} from "@faslide/ir";
import type { ThemeDefinition } from "@faslide/sdk";
import { shortHash } from "../hash";
import { unknownOptionHint } from "./fields";

export type ValueMode = "local" | "theme";
export type StyleLocation = Omit<DiagnosticLocator, "path" | "source">;
export interface DiagnosticInfo {
  received?: unknown;
  expected?: string;
  hint?: string;
  details?: Record<string, unknown>;
}
export type CompleteTypeStyle = TypeStyleDef & { tracking: number; italic: boolean; underline: boolean; fontWeight: number; strike: boolean };

export interface TextStylePatch {
  font?: string;
  size?: number;
  lineHeight?: number;
  tracking?: number;
  color?: string;
  italic?: boolean;
  underline?: boolean;
  fontWeight?: number;
  strike?: boolean;
}

export interface NormalizedShapeStyle {
  fill?: PaintDef | null;
  stroke?: ResolvedStroke | null;
  boxShadow?: ShadowTokenDef | null;
  glow?: GlowDef | null;
  borderRadius?: number;
}

export interface NormalizedTableStyle {
  headerFill: PaintDef | null;
  headerRoleKey: string;
  bodyFill: PaintDef | null;
  bodyRoleKey: string;
  stripeFill: PaintDef | null;
  stripeRows: boolean;
  border: TableBorderDef | null;
  padding: Insets;
}

export const CHART_ROLE_NAMES = ["title", "label", "axis", "legend"] as const;
export type ChartRoleName = (typeof CHART_ROLE_NAMES)[number];

export interface NormalizedChartStyle {
  fontStack: string;
  palette?: string[];
  roles: Record<ChartRoleName, CompleteTypeStyle>;
  gridColor: string;
  gridWidth: number;
  gridDasharray?: string;
  gridVisible: boolean;
  chartArea: NormalizedChartSurface;
  plotArea: NormalizedChartSurface;
  axes: {
    category: NormalizedChartAxis;
    value: NormalizedChartAxis;
  };
  series: NormalizedChartSeries;
  dataLabels: NormalizedChartDataLabels;
}

export interface NormalizedChartSurface {
  fill?: PaintDef | null;
  stroke?: ResolvedStroke | null;
  boxShadow?: ShadowTokenDef | null;
}

interface NormalizedChartAxis {
  visible: boolean;
  line?: ResolvedStroke | null;
  ticks: "none" | "outside" | "inside";
}

interface NormalizedChartSeries {
  fill?: PaintDef | null;
  stroke?: ResolvedStroke | null;
  lineWidth: number;
  dasharray?: string;
  gapWidth: number;
  overlap: number;
  markerSymbol: "circle" | "square" | "diamond" | "triangle" | "none";
  markerSize: number;
}

interface NormalizedChartDataLabels {
  position?: "outEnd" | "inEnd" | "center" | "insideBase" | "t";
  showValue: boolean;
  showCategoryName: boolean;
  showSeriesName: boolean;
  showPercent: boolean;
  showBubbleSize: boolean;
  numberFormat?: "number" | "percent" | "integer";
}

export interface AuthorThemeContext {
  theme: Theme;
  definition: ThemeDefinition;
  textStyles: Map<string, CompleteTypeStyle>;
  shapeStyles: Map<string, NormalizedShapeStyle>;
  tableStyles: Map<string, NormalizedTableStyle>;
  chartStyles: Map<string, NormalizedChartStyle>;
  diag(code: string, message: string, at?: StyleLocation, path?: string, info?: DiagnosticInfo): void;
  resolveColor(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): string | undefined;
  resolveFontStack(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): string | undefined;
  resolveNumber(value: unknown, bucket: "spacing" | "radii" | "strokeWidths", where: string, mode: ValueMode, at?: StyleLocation): number | undefined;
  resolveInsets(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): Insets | undefined;
  normalizeFill(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): PaintDef | null | undefined;
  normalizeStroke(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): ResolvedStroke | null | undefined;
  normalizeShadow(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): ShadowTokenDef | null | undefined;
  resolveTextStyle(value: unknown, where: string, at?: StyleLocation, mode?: ValueMode): TextStylePatch | undefined;
  registerRole(def: TypeStyleDef): string;
  resolveShapeStyle(value: unknown, where: string, at?: StyleLocation, mode?: ValueMode): NormalizedShapeStyle | undefined;
  resolveTableStyle(value: unknown, where: string, at?: StyleLocation, mode?: ValueMode): NormalizedTableStyle | undefined;
  resolveChartStyle(value: unknown, where: string, at?: StyleLocation, mode?: ValueMode): NormalizedChartStyle | undefined;
}

export const IDENTIFIER_RE = /^[A-Za-z][A-Za-z0-9_-]*$/;
export const THEME_ROOT_KEYS = new Set([
  "kind", "id", "name", "colors", "fonts", "spacing", "radii", "strokeWidths", "shadows",
  "chartPalettes", "textStyles", "shapeStyles", "tableStyles", "chartStyles",
]);
export const TEXT_KEYS = ["base", "fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "color", "textDecoration"] as const;
export const SHADOW_KEYS = ["color", "blur", "offsetX", "offsetY", "opacity"] as const;
export const SHAPE_KEYS = ["base", "fill", "stroke", "boxShadow", "glow", "borderRadius"] as const;
export const TABLE_KEYS = ["base", "header", "body", "border", "padding"] as const;
export const CHART_KEYS = ["base", "palette", "fontFamily", "title", "label", "axis", "legend", "chartArea", "plotArea", "grid", "axes", "series", "dataLabels"] as const;
const INSET_SIDES = ["top", "right", "bottom", "left"] as const;
export const NEUTRAL_CHART_DATA: ThemeDataColors = {
  categorical: ["#2456d6", "#b4532a", "#1f6b4f", "#5b6d9e", "#8a5d8c", "#3f7e8c"],
  sequential: ["#eef3fa", "#c7d8ea", "#95b8da", "#5b90c4", "#2456d6"],
  diverging: {
    negative: ["#f6e4df", "#e6b5a8", "#cc7760", "#b4532a"],
    neutral: "#f2f2f2",
    positive: ["#dcece5", "#a8d1c1", "#5ea68a", "#1f6b4f"],
  },
};

export function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function own(value: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function reportUnknownKeys(
  ctx: Pick<AuthorThemeContext, "diag">,
  value: Record<string, unknown>,
  allowed: readonly string[] | ReadonlySet<string>,
  where: string,
  at?: StyleLocation,
): void {
  const allow = allowed instanceof Set ? allowed : new Set(allowed);
  for (const key of Object.keys(value)) {
    if (!allow.has(key)) {
      const hint = unknownOptionHint(key);
      ctx.diag("UNKNOWN_OPTION", `Unknown option "${key}" in ${where}. Supported options: ${[...allow].join(", ")}.`, at ?? {}, where, hint ? { hint } : undefined);
    }
  }
}

export function normalizedHex(value: string): string {
  return value.toLowerCase();
}

interface RefInfo {
  themeId: string;
  path: string;
  group: string;
  key: string;
}

export function refInfo(value: unknown): RefInfo | undefined {
  if (!isRecord(value) || typeof value.$theme !== "string" || typeof value.$path !== "string") return undefined;
  const [group, ...rest] = value.$path.split(".");
  if (!group || rest.length === 0) return undefined;
  return { themeId: value.$theme, path: value.$path, group, key: rest.join(".") };
}

export function completeRole(def: TypeStyleDef): CompleteTypeStyle {
  return {
    font: def.font,
    size: def.size,
    lineHeight: def.lineHeight,
    color: def.color,
    tracking: def.tracking ?? 0,
    italic: def.italic ?? false,
    underline: def.underline ?? false,
    fontWeight: def.fontWeight ?? 400,
    strike: def.strike ?? false,
  };
}

export function neutralBaseline(): CompleteTypeStyle {
  return { font: "__baseline", size: 18, lineHeight: 1.4, color: "#111827", tracking: 0, italic: false, underline: false, fontWeight: 400, strike: false };
}

export function applyRolePatch(base: TypeStyleDef, patch: TextStylePatch): CompleteTypeStyle {
  const result = completeRole(base);
  if (patch.font !== undefined) result.font = patch.font;
  if (patch.size !== undefined) result.size = patch.size;
  if (patch.lineHeight !== undefined) result.lineHeight = patch.lineHeight;
  if (patch.tracking !== undefined) result.tracking = patch.tracking;
  if (patch.color !== undefined) result.color = patch.color;
  if (patch.italic !== undefined) result.italic = patch.italic;
  if (patch.underline !== undefined) result.underline = patch.underline;
  if (patch.fontWeight !== undefined) result.fontWeight = patch.fontWeight;
  if (patch.strike !== undefined) result.strike = patch.strike;
  return result;
}

export function registerRoleIn(ctx: AuthorThemeContext, def: TypeStyleDef): string {
  const full = completeRole(def);
  const payload = JSON.stringify({
    font: full.font,
    size: full.size,
    lineHeight: full.lineHeight,
    color: full.color,
    tracking: full.tracking,
    italic: full.italic,
    underline: full.underline,
    fontWeight: full.fontWeight,
    strike: full.strike,
  });
  const key = `__role_${shortHash(payload)}`;
  ctx.theme.type[key] = full;
  return key;
}

export function resolveColorIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): string | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a value from another theme.`, at, where, { received: value, expected: `a color reference from theme ${JSON.stringify(ctx.definition.id)}`, hint: "Use theme.colors.* from the current theme; theme references cannot cross theme ids." });
      return undefined;
    }
    if (ref.group !== "colors") {
      ctx.diag("VALUE_INVALID", `${where} requires a color reference.`, at, where, { received: value, expected: "a ColorRef from theme.colors" });
      return undefined;
    }
    const color = ctx.theme.colors.default!.tokens[ref.key as keyof ThemePalette];
    if (typeof color !== "string") {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme color ${JSON.stringify(ref.key)}.`, at, where, { received: value, expected: "a color token defined in theme.colors" });
      return undefined;
    }
    return normalizedHex(color);
  }
  if (typeof value === "string") {
    if (isStrictHex6(value)) return normalizedHex(value);
    if (mode === "theme" && own(ctx.theme.colors.default!.tokens, value)) {
      const token = ctx.theme.colors.default!.tokens[value as keyof ThemePalette];
      if (typeof token === "string") return normalizedHex(token);
    }
    const available = [...new Set([...Object.keys(ctx.theme.colors.default!.tokens), ...Object.keys(ctx.definition.colors ?? {})])];
    ctx.diag(
      mode === "theme" ? "THEME_UNKNOWN_ROLE" : "VALUE_INVALID",
      mode === "theme"
        ? `${where} must be a #RRGGBB color or a color token defined in theme.colors. Found ${JSON.stringify(value)}.`
        : `${where} must be a strict #RRGGBB color or a theme.colors reference. Found ${JSON.stringify(value)}.`,
      at,
      where,
      mode === "theme"
        ? { received: value, expected: "#RRGGBB or a token in theme.colors", hint: `Known color tokens: ${available.join(", ")}.` }
        : { received: value, expected: "#RRGGBB or theme.colors.*", hint: mode === "local" ? "Bare token names are valid only inside defineTheme(...); outside use theme.colors.<token> or a hex literal." : undefined },
    );
    return undefined;
  }
  const hint = value === undefined
    ? "Received undefined. Check the variable or theme token path; a missing theme color is usually undefined."
    : undefined;
  ctx.diag("VALUE_INVALID", `${where} must be a color value; received ${String(value)}.`, at, where, { received: value, expected: "#RRGGBB or theme.colors.*", hint });
  return undefined;
}

export function resolveFontStackIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): string | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a font from another theme.`, at, where);
      return undefined;
    }
    if (ref.group !== "fonts") {
      ctx.diag("VALUE_INVALID", `${where} requires a font reference.`, at, where);
      return undefined;
    }
    const stack = ctx.theme.fontStacks[ref.key];
    if (!stack) {
      ctx.diag("THEME_UNKNOWN_FONT", `${where} references unknown theme font ${JSON.stringify(ref.key)}.`, at, where);
      return undefined;
    }
    return ref.key;
  }
  if (typeof value === "string" && mode === "theme" && ctx.theme.fontStacks[value]) return value;
  ctx.diag(mode === "theme" ? "THEME_UNKNOWN_FONT" : "VALUE_INVALID", `${where} must be a same-theme font reference.`, at, where);
  return undefined;
}

export function resolveNumberIn(ctx: AuthorThemeContext, value: unknown, bucket: "spacing" | "radii" | "strokeWidths", where: string, mode: ValueMode, at?: StyleLocation): number | undefined {
  const store = bucket === "spacing" ? ctx.theme.space : bucket === "radii" ? ctx.theme.radius : ctx.theme.stroke;
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a token from another theme.`, at, where);
      return undefined;
    }
    if (ref.group !== bucket) {
      ctx.diag("VALUE_INVALID", `${where} requires a ${bucket} reference.`, at, where);
      return undefined;
    }
    const token = store[ref.key];
    if (typeof token !== "number") {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme token ${JSON.stringify(ref.key)}.`, at, where);
      return undefined;
    }
    return token;
  }
  if (isFiniteNumber(value) && value >= 0) return value;
  if (typeof value === "string" && mode === "theme" && typeof store[value] === "number") return store[value];
  ctx.diag("VALUE_INVALID", `${where} must be a non-negative finite number or a same-theme token.`, at, where);
  return undefined;
}

export function resolveInsetsIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): Insets | undefined {
  if (isFiniteNumber(value) && value >= 0) return { top: value, right: value, bottom: value, left: value };
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id || ref.group !== "spacing") {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme spacing reference.`, at, where);
      return undefined;
    }
    const token = ctx.theme.space[ref.key];
    if (typeof token !== "number") {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown spacing token ${JSON.stringify(ref.key)}.`, at, where);
      return undefined;
    }
    return { top: token, right: token, bottom: token, left: token };
  }
  if (typeof value === "string" && mode === "theme" && typeof ctx.theme.space[value] === "number") {
    const token = ctx.theme.space[value];
    return { top: token, right: token, bottom: token, left: token };
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a number, spacing reference, or inset object.`, at, where);
    return undefined;
  }
  reportUnknownKeys(ctx, value, INSET_SIDES, where, at);
  const out: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const side of INSET_SIDES) {
    if (value[side] === undefined) continue;
    const resolved = resolveNumberIn(ctx, value[side], "spacing", `${where}.${side}`, mode, at);
    if (resolved !== undefined) out[side] = resolved;
  }
  return out;
}
