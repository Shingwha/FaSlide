import {
  builtinFontFormat,
  defaultStateColors,
  deriveOnAccent,
  diagnostic,
  findBuiltinFontMeta,
  isStrictHex6,
  type ColorScheme,
  type Diagnostic,
  type FontFaceDef,
  type Insets,
  type PaintDef,
  type ResolvedStroke,
  type ShadowTokenDef,
  type TableBorderDef,
  type Theme,
  type ThemeDataColors,
  type ThemePalette,
  type TypeStyleDef,
} from "@faslide/core";
import type { Theme as PublicTheme } from "@faslide/sdk";
import {
  AUTHOR_BRAND,
  COLOR_REF_HEX,
  DEFAULT_THEME_PARTS,
  REF_BRAND,
  THEME_BRAND,
  THEME_DEFINITION,
} from "@faslide/sdk/theme-defaults";
import { shortHash } from "../hash";

export type ValueMode = "local" | "theme";
export type StyleLocation = { pageId?: string; nodeId?: string };
export type CompleteTypeStyle = TypeStyleDef & {
  tracking: number;
  italic: boolean;
  underline: boolean;
};

export interface TextStylePatch {
  font?: string;
  size?: number;
  lineHeight?: number;
  tracking?: number;
  color?: string;
  italic?: boolean;
  underline?: boolean;
}

export interface NormalizedSurfaceStyle {
  fill?: PaintDef | null;
  stroke?: ResolvedStroke | null;
  shadow?: ShadowTokenDef | null;
  radius?: number;
  padding?: Insets;
}

export interface NormalizedTableStyle {
  headerFill: PaintDef | null;
  headerRoleKey: string;
  bodyFill: PaintDef | null;
  bodyRoleKey: string;
  stripeFill: PaintDef | null;
  stripeRows: boolean;
  border: TableBorderDef | null;
  cellPadding: Insets;
}

export const CHART_ROLE_NAMES = ["title", "label", "axis", "legend"] as const;
export type ChartRoleName = (typeof CHART_ROLE_NAMES)[number];

export interface NormalizedChartStyle {
  fontStack: string;
  palette?: string[];
  roles: Record<ChartRoleName, CompleteTypeStyle>;
  gridColor: string;
  legendColor: string;
}

export interface TextSource {
  kind: "complete";
  def: CompleteTypeStyle;
}
export interface TextPatchSource {
  kind: "patch";
  patch: TextStylePatch;
}

export interface AuthorThemeContext {
  theme: Theme;
  publicTheme: PublicTheme;
  tokenValues: Record<string, string>;
  diag(code: string, message: string, where?: StyleLocation & { details?: Record<string, unknown> }): void;
  resolveColor(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): string | undefined;
  resolveFontStack(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): string | undefined;
  resolveNumber(value: unknown, bucket: "spacing" | "radius" | "strokeWidth", where: string, mode: ValueMode, at?: StyleLocation): number | undefined;
  resolveInsets(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): Insets | undefined;
  normalizeFill(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): PaintDef | null | undefined;
  normalizeStroke(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): ResolvedStroke | null | undefined;
  normalizeShadow(value: unknown, where: string, mode: ValueMode, at?: StyleLocation): ShadowTokenDef | null | undefined;
  resolveTextStyleSource(value: unknown, where: string, at?: StyleLocation): TextSource | TextPatchSource | undefined;
  registerRole(def: TypeStyleDef): string;
  resolveSurfaceStyle(value: unknown, where: string, at?: StyleLocation): NormalizedSurfaceStyle | undefined;
  resolveTableStyle(value: unknown, where: string, at?: StyleLocation): NormalizedTableStyle | undefined;
  resolveChartStyle(value: unknown, where: string, at?: StyleLocation): NormalizedChartStyle | undefined;
}

const IDENTIFIER_RE = /^[A-Za-z][A-Za-z0-9_-]*$/;
const REQUIRED_COLOR_TOKENS = ["background", "surface", "text", "muted", "primary", "onPrimary", "border"] as const;
const REQUIRED_TEXT_STYLES = ["display", "h1", "h2", "h3", "eyebrow", "lead", "body", "small", "caption", "metric", "tableHeader", "tableBody"] as const;
const NEUTRAL_CHART_DATA: ThemeDataColors = {
  categorical: ["#2456d6", "#b4532a", "#1f6b4f", "#5b6d9e", "#8a5d8c", "#3f7e8c"],
  sequential: ["#eef3fa", "#c7d8ea", "#95b8da", "#5b90c4", "#2456d6"],
  diverging: {
    negative: ["#f6e4df", "#e6b5a8", "#cc7760", "#b4532a"],
    neutral: "#f2f2f2",
    positive: ["#dcece5", "#a8d1c1", "#5ea68a", "#1f6b4f"],
  },
};
const THEME_ROOT_KEYS = new Set([
  "name", "colors", "fonts", "spacing", "radii", "strokeWidths", "shadows", "chartPalettes",
  "textStyles", "surfaceStyles", "tableStyles", "chartStyles",
]);
const TEXT_KEYS = ["font", "size", "lineHeight", "tracking", "color", "italic", "underline"] as const;
const SHADOW_KEYS = ["color", "blur", "offsetX", "offsetY", "opacity"] as const;
const SURFACE_KEYS = ["fill", "stroke", "shadow", "radius", "padding"] as const;
const TABLE_STYLE_KEYS = ["header", "body", "border", "cellPadding"] as const;
const CHART_STYLE_KEYS = [
  "palette", "font", "title", "label", "axis", "legend", "titleSize", "labelSize", "axisSize", "legendSize",
  "titleColor", "labelColor", "axisColor", "legendColor", "gridColor",
] as const;
const FILL_COLOR_KEYS = ["color", "opacity"] as const;
const STROKE_KEYS = ["color", "width", "dash", "opacity"] as const;
const INSET_SIDES = ["top", "right", "bottom", "left"] as const;

function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function own(value: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

interface RefInfo {
  kind: unknown;
  name: unknown;
  sameTheme: boolean;
}

function refInfo(value: unknown, publicTheme: PublicTheme): RefInfo | undefined {
  if (!isRecord(value)) return undefined;
  const brand = (value as Record<PropertyKey, unknown>)[REF_BRAND];
  if (brand === undefined) return undefined;
  return {
    kind: value.kind,
    name: value.name,
    sameTheme: brand === publicTheme && value.theme === publicTheme,
  };
}

function reportUnknownKeys(
  ctx: Pick<AuthorThemeContext, "diag">,
  value: Record<string, unknown>,
  allowed: readonly string[] | ReadonlySet<string>,
  where: string,
  at?: StyleLocation,
): string[] {
  const allow = allowed instanceof Set ? allowed : new Set(allowed);
  const bad: string[] = [];
  for (const key of Object.keys(value)) {
    if (allow.has(key)) continue;
    bad.push(key);
    ctx.diag("UNKNOWN_OPTION", `Unknown option "${key}" in ${where}.`, { ...(at ?? {}) });
  }
  return bad;
}

function normalizedHex(value: string): string {
  return value.toLowerCase();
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
  };
}

export function neutralBaseline(): CompleteTypeStyle {
  return { font: "__baseline", size: 18, lineHeight: 1.4, color: "#111827", tracking: 0, italic: false, underline: false };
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
  return result;
}

function registerRoleIn(ctx: AuthorThemeContext, def: TypeStyleDef): string {
  const full = completeRole(def);
  const payload = JSON.stringify({
    font: full.font,
    size: full.size,
    lineHeight: full.lineHeight,
    color: full.color,
    tracking: full.tracking,
    italic: full.italic,
    underline: full.underline,
  });
  const key = `__style_${shortHash(payload)}`;
  ctx.theme.type[key] = { ...full };
  return key;
}

function resolveColorIn(
  ctx: AuthorThemeContext,
  value: unknown,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): string | undefined {
  if (typeof value === "string") {
    if (isStrictHex6(value)) return normalizedHex(value);
    if (mode === "theme") {
      if (own(ctx.tokenValues, value)) return ctx.tokenValues[value];
      ctx.diag("THEME_INVALID_COLOR", `${where}: unknown theme color token ${JSON.stringify(value)}.`, at);
      return undefined;
    }
    ctx.diag(
      "VALUE_INVALID",
      `${where} must be a #RRGGBB color or a color handle returned by defineTheme(...). Raw token names such as ${JSON.stringify(value)} are valid only inside defineTheme.`,
      at,
    );
    return undefined;
  }
  const ref = refInfo(value, ctx.publicTheme);
  if (ref) {
    if (!ref.sameTheme) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a value created by another theme.`, at);
      return undefined;
    }
    if (ref.kind !== "color") {
      ctx.diag("VALUE_INVALID", `${where} requires a color handle, received a "${String(ref.kind)}" handle.`, at);
      return undefined;
    }
    const embedded = (value as Record<PropertyKey, unknown>)[COLOR_REF_HEX];
    if (embedded !== undefined) {
      if (typeof embedded !== "string" || !isStrictHex6(embedded)) {
        ctx.diag("THEME_INVALID_COLOR", `${where} references an invalid theme chart palette color.`, at);
        return undefined;
      }
      return normalizedHex(embedded);
    }
    if (typeof ref.name === "string" && own(ctx.tokenValues, ref.name)) return ctx.tokenValues[ref.name];
    ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme color ${JSON.stringify(ref.name)}.`, at);
    return undefined;
  }
  ctx.diag(
    mode === "theme" ? "THEME_INVALID_COLOR" : "VALUE_INVALID",
    `${where} must be a #RRGGBB color or a color handle returned by the same defineTheme(...).`,
    at,
  );
  return undefined;
}

function resolveFontStackIn(
  ctx: AuthorThemeContext,
  value: unknown,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): string | undefined {
  if (typeof value === "string") {
    if (mode === "theme" && own(ctx.theme.fontStacks, value)) return value;
    ctx.diag(
      "THEME_UNKNOWN_FONT",
      mode === "theme"
        ? `${where} references unknown theme font role ${JSON.stringify(value)}.`
        : `${where} requires a font handle returned by the same defineTheme(...), such as theme.fonts.body or theme.fonts.heading. Raw font names are valid only inside defineTheme.`,
      at,
    );
    return undefined;
  }
  const ref = refInfo(value, ctx.publicTheme);
  if (ref) {
    if (!ref.sameTheme) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a font created by another theme.`, at);
      return undefined;
    }
    if (ref.kind !== "font") {
      ctx.diag("VALUE_INVALID", `${where} requires a font handle, received a "${String(ref.kind)}" handle.`, at);
      return undefined;
    }
    if (typeof ref.name === "string" && own(ctx.theme.fontStacks, ref.name)) return ref.name;
    ctx.diag("THEME_UNKNOWN_FONT", `${where} references unknown theme font role ${JSON.stringify(ref.name)}.`, at);
    return undefined;
  }
  ctx.diag(
    "THEME_UNKNOWN_FONT",
    `${where} requires a font handle returned by the same defineTheme(...), such as theme.fonts.body. Raw font names are valid only inside defineTheme.`,
    at,
  );
  return undefined;
}

const NUMBER_STORES: Record<"spacing" | "radius" | "strokeWidth", "space" | "radius" | "stroke"> = {
  spacing: "space",
  radius: "radius",
  strokeWidth: "stroke",
};

function resolveNumberIn(
  ctx: AuthorThemeContext,
  value: unknown,
  bucket: "spacing" | "radius" | "strokeWidth",
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): number | undefined {
  const store = ctx.theme[NUMBER_STORES[bucket]];
  if (isFiniteNumber(value)) {
    if (value < 0) {
      ctx.diag("VALUE_INVALID", `${where} must be greater than or equal to 0.`, at);
      return undefined;
    }
    return value;
  }
  if (typeof value === "string") {
    if (mode === "theme" && own(store, value) && isFiniteNumber(store[value])) return store[value];
    if (mode === "theme") ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme ${bucket} token ${JSON.stringify(value)}.`, at);
    else ctx.diag("VALUE_INVALID", `${where} must be a non-negative number or a ${bucket} handle returned by the same defineTheme(...); raw token names are valid only inside defineTheme.`, at);
    return undefined;
  }
  const ref = refInfo(value, ctx.publicTheme);
  if (ref) {
    if (!ref.sameTheme) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a ${bucket} token created by another theme.`, at);
      return undefined;
    }
    if (ref.kind !== bucket) {
      ctx.diag("VALUE_INVALID", `${where} requires a ${bucket} handle, received a "${String(ref.kind)}" handle.`, at);
      return undefined;
    }
    if (typeof ref.name === "string" && own(store, ref.name) && isFiniteNumber(store[ref.name])) return store[ref.name];
    ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme ${bucket} token ${JSON.stringify(ref.name)}.`, at);
    return undefined;
  }
  ctx.diag("VALUE_INVALID", `${where} must be a non-negative finite number or a ${bucket} handle returned by the same defineTheme(...).`, at);
  return undefined;
}

function resolveInsetsIn(
  ctx: AuthorThemeContext,
  value: unknown,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): Insets | undefined {
  if (value === undefined) return undefined;
  if (isRecord(value) && refInfo(value, ctx.publicTheme)) {
    // A handle is accepted where a uniform spacing value is legal; the number resolver validates its kind.
    const n = resolveNumberIn(ctx, value, "spacing", where, mode, at);
    return n === undefined ? undefined : { top: n, right: n, bottom: n, left: n };
  }
  if (typeof value === "number" || typeof value === "string") {
    const n = resolveNumberIn(ctx, value, "spacing", where, mode, at);
    return n === undefined ? undefined : { top: n, right: n, bottom: n, left: n };
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a non-negative number, a spacing handle, or an object with top/right/bottom/left values.`, at);
    return undefined;
  }
  reportUnknownKeys(ctx, value, INSET_SIDES, where, at);
  const inset: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let ok = true;
  for (const side of INSET_SIDES) {
    if (value[side] === undefined) continue;
    const n = resolveNumberIn(ctx, value[side], "spacing", `${where}.${side}`, mode, at);
    if (n === undefined) ok = false;
    else inset[side] = n;
  }
  return ok ? inset : undefined;
}

function normalizeFillIn(
  ctx: AuthorThemeContext,
  value: unknown,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): PaintDef | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "string" || (isRecord(value) && refInfo(value, ctx.publicTheme)?.kind === "color")) {
    const color = resolveColorIn(ctx, value, where, mode, at);
    return color ? { kind: "solid", color } : undefined;
  }
  if (!isRecord(value) || refInfo(value, ctx.publicTheme)) {
    ctx.diag("VALUE_INVALID", `${where} must be a #RRGGBB color, a color handle, a solid fill, a linear gradient, or null.`, at);
    return undefined;
  }
  if (own(value, "kind")) {
    if (value.kind !== "linearGradient") {
      ctx.diag("VALUE_INVALID", `${where}.kind must be "linearGradient" for a gradient fill.`, at);
      return undefined;
    }
    reportUnknownKeys(ctx, value, ["kind", "angle", "stops"], where, at);
    let ok = true;
    if (!isFiniteNumber(value.angle)) {
      ctx.diag("VALUE_INVALID", `${where}.angle must be a finite number.`, at);
      ok = false;
    }
    if (!Array.isArray(value.stops) || value.stops.length < 2) {
      ctx.diag("VALUE_INVALID", `${where}.stops must contain at least two gradient stops.`, at);
      ok = false;
    }
    const stops: Array<{ position: number; color: string; opacity?: number }> = [];
    if (Array.isArray(value.stops)) {
      for (let i = 0; i < value.stops.length; i++) {
        const stop: unknown = value.stops[i];
        const stopWhere = `${where}.stops[${i}]`;
        if (!isRecord(stop)) {
          ctx.diag("VALUE_INVALID", `${stopWhere} must be an object with position, color and optional opacity.`, at);
          ok = false;
          continue;
        }
        reportUnknownKeys(ctx, stop, ["position", "color", "opacity"], stopWhere, at);
        if (!isFiniteNumber(stop.position) || stop.position < 0 || stop.position > 1) {
          ctx.diag("VALUE_INVALID", `${stopWhere}.position must be a finite number between 0 and 1.`, at);
          ok = false;
        }
        const color = resolveColorIn(ctx, stop.color, `${stopWhere}.color`, mode, at);
        if (color === undefined) ok = false;
        let opacity: number | undefined;
        if (stop.opacity !== undefined) {
          opacity = checkedOpacity(ctx, stop.opacity, `${stopWhere}.opacity`, at);
          if (opacity === undefined) ok = false;
        }
        if (color !== undefined && isFiniteNumber(stop.position)) {
          stops.push({ position: stop.position, color, ...(opacity !== undefined ? { opacity } : {}) });
        }
      }
    }
    if (!ok) return undefined;
    return { kind: "linearGradient", angle: value.angle, stops };
  }
  reportUnknownKeys(ctx, value, FILL_COLOR_KEYS, where, at);
  let ok = true;
  if (value.color === undefined) {
    ctx.diag("VALUE_INVALID", `${where}.color is required for a solid fill descriptor.`, at);
    ok = false;
  }
  const color = value.color === undefined ? undefined : resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (color === undefined) ok = false;
  let opacity: number | undefined;
  if (value.opacity !== undefined) {
    opacity = checkedOpacity(ctx, value.opacity, `${where}.opacity`, at);
    if (opacity === undefined) ok = false;
  }
  return ok && color ? { kind: "solid", color, ...(opacity !== undefined ? { opacity } : {}) } : undefined;
}

function checkedOpacity(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): number | undefined {
  if (!isFiniteNumber(value) || value < 0 || value > 1) {
    ctx.diag("VALUE_INVALID", `${where} must be a finite number between 0 and 1.`, at);
    return undefined;
  }
  return value;
}

function normalizeStrokeIn(
  ctx: AuthorThemeContext,
  value: unknown,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): ResolvedStroke | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "string" || (isRecord(value) && refInfo(value, ctx.publicTheme)?.kind === "color")) {
    const color = resolveColorIn(ctx, value, where, mode, at);
    return color ? { color, width: 1, dash: "solid" } : undefined;
  }
  if (!isRecord(value) || refInfo(value, ctx.publicTheme)) {
    ctx.diag("VALUE_INVALID", `${where} must be a #RRGGBB color, a color handle, a stroke descriptor, or null.`, at);
    return undefined;
  }
  reportUnknownKeys(ctx, value, STROKE_KEYS, where, at);
  let ok = true;
  if (value.color === undefined) {
    ctx.diag("VALUE_INVALID", `${where}.color is required for a stroke descriptor.`, at);
    ok = false;
  }
  const color = value.color === undefined ? undefined : resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (color === undefined) ok = false;
  let width = 1;
  if (value.width !== undefined) {
    const n = resolveNumberIn(ctx, value.width, "strokeWidth", `${where}.width`, mode, at);
    if (n === undefined) ok = false;
    else width = n;
  }
  let dash: "solid" | "dash" | "dot" = "solid";
  if (value.dash !== undefined) {
    if (value.dash !== "solid" && value.dash !== "dash" && value.dash !== "dot") {
      ctx.diag("VALUE_INVALID", `${where}.dash must be "solid", "dash", or "dot".`, at);
      ok = false;
    } else dash = value.dash;
  }
  let opacity: number | undefined;
  if (value.opacity !== undefined) {
    opacity = checkedOpacity(ctx, value.opacity, `${where}.opacity`, at);
    if (opacity === undefined) ok = false;
  }
  return ok && color ? { color, width, dash, ...(opacity !== undefined ? { opacity } : {}) } : undefined;
}

function normalizeShadowIn(
  ctx: AuthorThemeContext,
  value: unknown,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): ShadowTokenDef | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const ref = refInfo(value, ctx.publicTheme);
  if (ref) {
    if (!ref.sameTheme) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a shadow created by another theme.`, at);
      return undefined;
    }
    if (ref.kind !== "shadow") {
      ctx.diag("VALUE_INVALID", `${where} requires a shadow handle, received a "${String(ref.kind)}" handle.`, at);
      return undefined;
    }
    if (typeof ref.name === "string" && own(ctx.theme.shadows, ref.name)) return { ...ctx.theme.shadows[ref.name]! };
    ctx.diag("THEME_UNKNOWN_SHADOW", `${where} references unknown theme shadow ${JSON.stringify(ref.name)}.`, at);
    return undefined;
  }
  if (typeof value === "string") {
    if (mode === "theme") {
      if (own(ctx.theme.shadows, value)) return { ...ctx.theme.shadows[value]! };
      ctx.diag("THEME_UNKNOWN_SHADOW", `${where}: unknown theme shadow token ${JSON.stringify(value)}.`, at);
      return undefined;
    }
    ctx.diag("VALUE_INVALID", `${where} requires a plain shadow descriptor, a shadow handle from the same theme, or null. Bare shadow token names are valid only inside defineTheme.`, at);
    return undefined;
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a shadow descriptor, a shadow handle from the same theme, or null.`, at);
    return undefined;
  }
  reportUnknownKeys(ctx, value, SHADOW_KEYS, where, at);
  let ok = true;
  if (value.color === undefined) {
    ctx.diag("VALUE_INVALID", `${where}.color is required for a shadow descriptor.`, at);
    ok = false;
  }
  const color = value.color === undefined ? undefined : resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (color === undefined) ok = false;
  if (!isFiniteNumber(value.blur) || value.blur < 0) {
    ctx.diag("VALUE_INVALID", `${where}.blur is required and must be a finite number greater than or equal to 0.`, at);
    ok = false;
  }
  let offsetX = 0;
  let offsetY = 0;
  if (value.offsetX !== undefined) {
    if (!isFiniteNumber(value.offsetX)) { ctx.diag("VALUE_INVALID", `${where}.offsetX must be a finite number.`, at); ok = false; }
    else offsetX = value.offsetX;
  }
  if (value.offsetY !== undefined) {
    if (!isFiniteNumber(value.offsetY)) { ctx.diag("VALUE_INVALID", `${where}.offsetY must be a finite number.`, at); ok = false; }
    else offsetY = value.offsetY;
  }
  let opacity: number | undefined;
  if (value.opacity !== undefined) {
    opacity = checkedOpacity(ctx, value.opacity, `${where}.opacity`, at);
    if (opacity === undefined) ok = false;
  }
  return ok && color ? { color, blur: value.blur, offsetX, offsetY, ...(opacity !== undefined ? { opacity } : {}) } : undefined;
}

function resolveTextPatchIn(
  ctx: AuthorThemeContext,
  value: Record<string, unknown>,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): TextStylePatch {
  reportUnknownKeys(ctx, value, TEXT_KEYS, where, at);
  const patch: TextStylePatch = {};
  if (value.font !== undefined) {
    const font = resolveFontStackIn(ctx, value.font, `${where}.font`, mode, at);
    if (font !== undefined) patch.font = font;
  }
  if (value.size !== undefined) {
    if (!isFiniteNumber(value.size) || value.size <= 0) ctx.diag("VALUE_INVALID", `${where}.size must be a finite number greater than 0.`, at);
    else patch.size = value.size;
  }
  if (value.lineHeight !== undefined) {
    if (!isFiniteNumber(value.lineHeight) || value.lineHeight <= 0) ctx.diag("VALUE_INVALID", `${where}.lineHeight must be a finite number greater than 0.`, at);
    else patch.lineHeight = value.lineHeight;
  }
  if (value.tracking !== undefined) {
    if (!isFiniteNumber(value.tracking)) ctx.diag("VALUE_INVALID", `${where}.tracking must be a finite number.`, at);
    else patch.tracking = value.tracking;
  }
  if (value.color !== undefined) {
    const color = resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
    if (color !== undefined) patch.color = color;
  }
  for (const key of ["italic", "underline"] as const) {
    if (value[key] !== undefined) {
      if (typeof value[key] !== "boolean") ctx.diag("VALUE_INVALID", `${where}.${key} must be a boolean.`, at);
      else patch[key] = value[key];
    }
  }
  return patch;
}

function resolveTextSourceIn(
  ctx: AuthorThemeContext,
  value: unknown,
  where: string,
  at?: StyleLocation,
): TextSource | TextPatchSource | undefined {
  if (value === undefined) return undefined;
  const ref = refInfo(value, ctx.publicTheme);
  if (ref) {
    if (!ref.sameTheme) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a text style created by another theme.`, at);
      return undefined;
    }
    if (ref.kind !== "textStyle") {
      ctx.diag("VALUE_INVALID", `${where} requires a text style handle, received a "${String(ref.kind)}" handle.`, at);
      return undefined;
    }
    if (typeof ref.name !== "string" || !own(ctx.theme.type, ref.name)) {
      ctx.diag("THEME_UNKNOWN_TYPE", `${where} references unknown theme text style ${JSON.stringify(ref.name)}.`, at);
      return undefined;
    }
    return { kind: "complete", def: completeRole(ctx.theme.type[ref.name]!) };
  }
  if (typeof value === "string") {
    ctx.diag("VALUE_INVALID", `${where} requires a plain text style object or a text style handle returned by the same defineTheme(...). Bare role names are valid only inside defineTheme.`, at);
    return undefined;
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a plain text style object or a text style handle from the same theme.`, at);
    return undefined;
  }
  return { kind: "patch", patch: resolveTextPatchIn(ctx, value, where, "local", at) };
}

function themeMaterializationBaseline(ctx: AuthorThemeContext): CompleteTypeStyle {
  return {
    font: own(ctx.theme.fontStacks, "body") ? "body" : "__baseline",
    size: 18,
    lineHeight: 1.4,
    color: ctx.tokenValues.text ?? "#111827",
    tracking: 0,
    italic: false,
    underline: false,
  };
}

/** Materializes a complete theme role. Plain inline theme roles never act as local patches. */
function materializeThemeRole(
  ctx: AuthorThemeContext,
  input: unknown,
  where: string,
): { key: string; def: CompleteTypeStyle } | undefined {
  const ref = refInfo(input, ctx.publicTheme);
  if (ref) {
    if (!ref.sameTheme) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a text style created by another theme.`);
      return undefined;
    }
    if (ref.kind !== "textStyle") {
      ctx.diag("VALUE_INVALID", `${where} requires a text style role.`);
      return undefined;
    }
    if (typeof ref.name !== "string" || !own(ctx.theme.type, ref.name)) {
      ctx.diag("THEME_UNKNOWN_TYPE", `${where} references unknown theme text style ${JSON.stringify(ref.name)}.`);
      return undefined;
    }
    return { key: ref.name, def: completeRole(ctx.theme.type[ref.name]!) };
  }
  if (typeof input === "string") {
    if (own(ctx.theme.type, input)) return { key: input, def: completeRole(ctx.theme.type[input]!) };
    ctx.diag("THEME_UNKNOWN_TYPE", `${where} references unknown theme text style ${JSON.stringify(input)}.`);
    return undefined;
  }
  if (!isRecord(input)) {
    ctx.diag("THEME_INVALID", `${where} must be a theme text style role name, a text style handle, or a plain theme text style object.`);
    return undefined;
  }
  const patch = resolveTextPatchIn(ctx, input, where, "theme");
  const def = applyRolePatch(themeMaterializationBaseline(ctx), patch);
  return { key: registerRoleIn(ctx, def), def };
}

function clonePaint(paint: PaintDef | null | undefined): PaintDef | null | undefined {
  if (paint === undefined || paint === null) return paint;
  if (paint.kind === "solid") return { ...paint };
  return { ...paint, stops: paint.stops.map((stop) => ({ ...stop })) };
}

function cloneStroke(stroke: ResolvedStroke | null | undefined): ResolvedStroke | null | undefined {
  return stroke === undefined || stroke === null ? stroke : { ...stroke };
}

function cloneShadow(shadow: ShadowTokenDef | null | undefined): ShadowTokenDef | null | undefined {
  return shadow === undefined || shadow === null ? shadow : { ...shadow };
}

function cloneSurface(style: NormalizedSurfaceStyle): NormalizedSurfaceStyle {
  return {
    ...(style.fill !== undefined ? { fill: clonePaint(style.fill) } : {}),
    ...(style.stroke !== undefined ? { stroke: cloneStroke(style.stroke) } : {}),
    ...(style.shadow !== undefined ? { shadow: cloneShadow(style.shadow) } : {}),
    ...(style.radius !== undefined ? { radius: style.radius } : {}),
    ...(style.padding !== undefined ? { padding: { ...style.padding } } : {}),
  };
}

function cloneTableStyle(style: NormalizedTableStyle): NormalizedTableStyle {
  return {
    headerFill: clonePaint(style.headerFill) ?? null,
    headerRoleKey: style.headerRoleKey,
    bodyFill: clonePaint(style.bodyFill) ?? null,
    bodyRoleKey: style.bodyRoleKey,
    stripeFill: clonePaint(style.stripeFill) ?? null,
    stripeRows: style.stripeRows,
    border: style.border ? { ...style.border } : null,
    cellPadding: { ...style.cellPadding },
  };
}

function cloneChartStyle(style: NormalizedChartStyle): NormalizedChartStyle {
  const roles = {} as Record<ChartRoleName, CompleteTypeStyle>;
  for (const role of CHART_ROLE_NAMES) roles[role] = { ...style.roles[role] };
  return {
    fontStack: style.fontStack,
    ...(style.palette ? { palette: [...style.palette] } : {}),
    roles,
    gridColor: style.gridColor,
    legendColor: style.legendColor,
  };
}

function parseSurfaceFields(
  ctx: AuthorThemeContext,
  input: Record<string, unknown>,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): NormalizedSurfaceStyle {
  reportUnknownKeys(ctx, input, SURFACE_KEYS, where, at);
  const out: NormalizedSurfaceStyle = {};
  if (input.fill !== undefined) {
    const fill = ctx.normalizeFill(input.fill, `${where}.fill`, mode, at);
    if (fill !== undefined) out.fill = fill;
  }
  if (input.stroke !== undefined) {
    const stroke = ctx.normalizeStroke(input.stroke, `${where}.stroke`, mode, at);
    if (stroke !== undefined) out.stroke = stroke;
  }
  if (input.shadow !== undefined) {
    const shadow = ctx.normalizeShadow(input.shadow, `${where}.shadow`, mode, at);
    if (shadow !== undefined) out.shadow = shadow;
  }
  if (input.radius !== undefined) {
    const radius = resolveNumberIn(ctx, input.radius, "radius", `${where}.radius`, mode, at);
    if (radius !== undefined) out.radius = radius;
  }
  if (input.padding !== undefined) {
    const padding = resolveInsetsIn(ctx, input.padding, `${where}.padding`, mode, at);
    if (padding !== undefined) out.padding = padding;
  }
  return out;
}

function parseTablePadding(
  ctx: AuthorThemeContext,
  input: unknown,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): { horizontal?: number; vertical?: number } | undefined {
  if (input === undefined) return undefined;
  if (isRecord(input) && refInfo(input, ctx.publicTheme)) {
    const n = resolveNumberIn(ctx, input, "spacing", where, mode, at);
    return n === undefined ? undefined : { horizontal: n, vertical: n };
  }
  if (typeof input === "number" || typeof input === "string") {
    const n = resolveNumberIn(ctx, input, "spacing", where, mode, at);
    return n === undefined ? undefined : { horizontal: n, vertical: n };
  }
  if (!isRecord(input)) {
    ctx.diag("VALUE_INVALID", `${where} must be a spacing value or an object with horizontal and vertical spacing.`, at);
    return undefined;
  }
  reportUnknownKeys(ctx, input, ["horizontal", "vertical"], where, at);
  const out: { horizontal?: number; vertical?: number } = {};
  if (input.horizontal !== undefined) {
    const n = resolveNumberIn(ctx, input.horizontal, "spacing", `${where}.horizontal`, mode, at);
    if (n !== undefined) out.horizontal = n;
  }
  if (input.vertical !== undefined) {
    const n = resolveNumberIn(ctx, input.vertical, "spacing", `${where}.vertical`, mode, at);
    if (n !== undefined) out.vertical = n;
  }
  return out;
}

export function neutralTableStyle(): NormalizedTableStyle {
  return {
    headerFill: { kind: "solid", color: "#2456d6" },
    headerRoleKey: "__tableHeaderBaseline",
    bodyFill: { kind: "solid", color: "#ffffff" },
    bodyRoleKey: "__baseline",
    stripeFill: { kind: "solid", color: "#f6f7f9" },
    stripeRows: false,
    border: { color: "#d5cdbd", width: 1, dash: "solid" },
    cellPadding: { top: 10, right: 14, bottom: 10, left: 14 },
  };
}

function normalizeTableStyleInput(
  ctx: AuthorThemeContext,
  input: Record<string, unknown>,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): NormalizedTableStyle {
  reportUnknownKeys(ctx, input, TABLE_STYLE_KEYS, where, at);
  const out = neutralTableStyle();
  if (input.header !== undefined) {
    if (!isRecord(input.header)) ctx.diag("VALUE_INVALID", `${where}.header must be an object with optional fill and text.`, at);
    else {
      const header = input.header;
      reportUnknownKeys(ctx, header, ["fill", "text"], `${where}.header`, at);
      if (header.fill !== undefined) {
        const fill = ctx.normalizeFill(header.fill, `${where}.header.fill`, mode, at);
        if (fill !== undefined) out.headerFill = fill;
      }
      if (header.text !== undefined) {
        if (mode === "theme") {
          const role = materializeThemeRole(ctx, header.text, `${where}.header.text`);
          if (role) out.headerRoleKey = role.key;
        } else {
          const source = ctx.resolveTextStyleSource(header.text, `${where}.header.text`, at);
          if (source) {
            const def = source.kind === "complete" ? completeRole(source.def) : applyRolePatch(ctx.theme.type[out.headerRoleKey]!, source.patch);
            out.headerRoleKey = registerRoleIn(ctx, def);
          }
        }
      }
    }
  }
  if (input.body !== undefined) {
    if (!isRecord(input.body)) ctx.diag("VALUE_INVALID", `${where}.body must be an object with fill, text, stripeFill, and stripeRows options.`, at);
    else {
      const body = input.body;
      reportUnknownKeys(ctx, body, ["fill", "text", "stripeFill", "stripeRows"], `${where}.body`, at);
      if (body.fill !== undefined) {
        const fill = ctx.normalizeFill(body.fill, `${where}.body.fill`, mode, at);
        if (fill !== undefined) out.bodyFill = fill;
      }
      if (body.text !== undefined) {
        if (mode === "theme") {
          const role = materializeThemeRole(ctx, body.text, `${where}.body.text`);
          if (role) out.bodyRoleKey = role.key;
        } else {
          const source = ctx.resolveTextStyleSource(body.text, `${where}.body.text`, at);
          if (source) {
            const def = source.kind === "complete" ? completeRole(source.def) : applyRolePatch(ctx.theme.type[out.bodyRoleKey]!, source.patch);
            out.bodyRoleKey = registerRoleIn(ctx, def);
          }
        }
      }
      if (body.stripeFill !== undefined) {
        const fill = ctx.normalizeFill(body.stripeFill, `${where}.body.stripeFill`, mode, at);
        if (fill !== undefined) out.stripeFill = fill;
      }
      if (body.stripeRows !== undefined) {
        if (typeof body.stripeRows !== "boolean") ctx.diag("VALUE_INVALID", `${where}.body.stripeRows must be a boolean.`, at);
        else out.stripeRows = body.stripeRows;
      }
    }
  }
  if (input.border !== undefined) {
    const stroke = ctx.normalizeStroke(input.border, `${where}.border`, mode, at);
    if (stroke !== undefined) out.border = stroke;
  }
  if (input.cellPadding !== undefined) {
    const padding = parseTablePadding(ctx, input.cellPadding, `${where}.cellPadding`, mode, at);
    if (padding) {
      if (padding.horizontal !== undefined) {
        out.cellPadding.left = padding.horizontal;
        out.cellPadding.right = padding.horizontal;
      }
      if (padding.vertical !== undefined) {
        out.cellPadding.top = padding.vertical;
        out.cellPadding.bottom = padding.vertical;
      }
    }
  }
  return out;
}

function chartBaselineRoles(): Record<ChartRoleName, CompleteTypeStyle> {
  return {
    title: { font: "__baseline", size: 20, lineHeight: 1.2, color: "#17272b", tracking: 0, italic: false, underline: false },
    label: { font: "__baseline", size: 13, lineHeight: 1.4, color: "#17272b", tracking: 0, italic: false, underline: false },
    axis: { font: "__baseline", size: 12, lineHeight: 1.4, color: "#52606a", tracking: 0, italic: false, underline: false },
    legend: { font: "__baseline", size: 13, lineHeight: 1.4, color: "#17272b", tracking: 0, italic: false, underline: false },
  };
}

function normalizeChartStyleInput(
  ctx: AuthorThemeContext,
  input: Record<string, unknown>,
  where: string,
  mode: ValueMode,
  at?: StyleLocation,
): NormalizedChartStyle {
  reportUnknownKeys(ctx, input, CHART_STYLE_KEYS, where, at);
  const roles = chartBaselineRoles();
  let fontStack: string | undefined;
  if (input.font !== undefined) {
    const resolved = resolveFontStackIn(ctx, input.font, `${where}.font`, mode, at);
    if (resolved !== undefined) {
      fontStack = resolved;
      for (const role of CHART_ROLE_NAMES) roles[role].font = resolved;
    }
  }
  let palette: string[] | undefined;
  if (input.palette !== undefined) {
    if (!Array.isArray(input.palette) || input.palette.length === 0) {
      ctx.diag("VALUE_INVALID", `${where}.palette must be a non-empty array of colors.`, at);
    } else {
      const colors: string[] = [];
      let ok = true;
      for (let i = 0; i < input.palette.length; i++) {
        const c = resolveColorIn(ctx, input.palette[i], `${where}.palette[${i}]`, mode, at);
        if (c === undefined) ok = false;
        else colors.push(c);
      }
      if (ok) palette = colors;
    }
  }
  for (const role of CHART_ROLE_NAMES) {
    const raw = input[role];
    if (raw === undefined) continue;
    if (mode === "theme") {
      const resolved = materializeThemeRole(ctx, raw, `${where}.${role}`);
      if (resolved) roles[role] = completeRole(resolved.def);
    } else {
      const source = ctx.resolveTextStyleSource(raw, `${where}.${role}`, at);
      if (source) roles[role] = source.kind === "complete" ? completeRole(source.def) : applyRolePatch(roles[role], source.patch);
    }
  }
  for (const role of CHART_ROLE_NAMES) {
    const sizeKey = `${role}Size`;
    if (input[sizeKey] !== undefined) {
      if (!isFiniteNumber(input[sizeKey]) || input[sizeKey] <= 0) ctx.diag("VALUE_INVALID", `${where}.${sizeKey} must be a finite number greater than 0.`, at);
      else roles[role].size = input[sizeKey];
    }
    const colorKey = `${role}Color`;
    if (input[colorKey] !== undefined) {
      const c = resolveColorIn(ctx, input[colorKey], `${where}.${colorKey}`, mode, at);
      if (c !== undefined) roles[role].color = c;
    }
  }
  let gridColor = "#d5cdbd";
  if (input.gridColor !== undefined) {
    const c = resolveColorIn(ctx, input.gridColor, `${where}.gridColor`, mode, at);
    if (c !== undefined) gridColor = c;
  }
  return {
    fontStack: fontStack ?? roles.title.font,
    ...(palette ? { palette } : {}),
    roles,
    gridColor,
    legendColor: roles.legend.color,
  };
}

function defaultShadowTable(): Record<string, ShadowTokenDef> {
  const out: Record<string, ShadowTokenDef> = Object.create(null);
  for (const [name, def] of Object.entries(DEFAULT_THEME_PARTS.shadows)) out[name] = { ...def };
  return out;
}

export function materializeTheme(publicTheme: PublicTheme, bag: Diagnostic[]): AuthorThemeContext {
  const rawValue = (publicTheme as unknown as Record<PropertyKey, unknown>)[THEME_DEFINITION];
  const raw: Record<string, unknown> = isRecord(rawValue) ? rawValue : {};
  const themeName = isRecord(rawValue) && typeof rawValue.name === "string" && rawValue.name.trim() ? rawValue.name.trim() : "Deck theme";
  const diag: AuthorThemeContext["diag"] = (code, message, where = {}) => {
    bag.push(diagnostic("error", code, message, where));
  };
  if (!isRecord(rawValue)) {
    diag("THEME_INVALID", "defineDeck(...) requires a theme returned by defineTheme(...).");
  }
  reportUnknownKeys({ diag }, raw, THEME_ROOT_KEYS, "theme");
  if (raw.name !== undefined && (typeof raw.name !== "string" || raw.name.trim().length === 0)) {
    diag("THEME_INVALID", "theme.name must be a non-empty string when provided.");
  }

  const tokenValues: Record<string, string> = Object.create(null);
  if (!isRecord(raw.colors)) {
    diag("THEME_INVALID_COLOR", "theme.colors must be an object of #RRGGBB color values.");
  } else {
    for (const [key, value] of Object.entries(raw.colors)) {
      if (!IDENTIFIER_RE.test(key)) {
        diag("THEME_INVALID_COLOR", `theme.colors.${key} is not a valid token name.`);
        continue;
      }
      if (!isStrictHex6(value)) {
        diag("THEME_INVALID_COLOR", `theme.colors.${key} must be a strict #RRGGBB color, received ${JSON.stringify(value)}.`);
        continue;
      }
      tokenValues[key] = normalizedHex(value);
    }
  }
  for (const key of REQUIRED_COLOR_TOKENS) {
    if (!own(tokenValues, key)) diag("THEME_INVALID_COLOR", `theme.colors.${key} is required and must be a strict #RRGGBB color.`);
  }
  const background = tokenValues.background ?? DEFAULT_THEME_PARTS.colors.background;
  const primary = tokenValues.primary ?? DEFAULT_THEME_PARTS.colors.primary;
  const accent = tokenValues.accent ?? primary;
  const states = defaultStateColors(background);
  const tokens: ThemePalette = {
    background,
    surface: tokenValues.surface ?? DEFAULT_THEME_PARTS.colors.surface,
    text: tokenValues.text ?? DEFAULT_THEME_PARTS.colors.text,
    muted: tokenValues.muted ?? DEFAULT_THEME_PARTS.colors.muted,
    primary,
    onPrimary: tokenValues.onPrimary ?? DEFAULT_THEME_PARTS.colors.onPrimary,
    accent,
    onAccent: tokenValues.onAccent ?? deriveOnAccent(accent),
    border: tokenValues.border ?? DEFAULT_THEME_PARTS.colors.border,
    positive: tokenValues.positive ?? states.positive,
    warning: tokenValues.warning ?? states.warning,
    danger: tokenValues.danger ?? states.danger,
    info: tokenValues.info ?? states.info,
  };
  for (const [key, value] of Object.entries(tokens)) tokenValues[key] = value;
  const scheme: ColorScheme = { tokens, data: NEUTRAL_CHART_DATA };

  if (raw.chartPalettes !== undefined) {
    if (!isRecord(raw.chartPalettes)) diag("THEME_INVALID_COLOR", "theme.chartPalettes must be an object with an optional categorical color array.");
    else {
      reportUnknownKeys({ diag }, raw.chartPalettes, ["categorical"], "theme.chartPalettes");
      if (raw.chartPalettes.categorical !== undefined) {
        const list = raw.chartPalettes.categorical;
        if (!Array.isArray(list) || list.length === 0) diag("THEME_INVALID_COLOR", "theme.chartPalettes.categorical must be a non-empty array of #RRGGBB colors.");
        else for (let i = 0; i < list.length; i++) {
          if (typeof list[i] !== "string" || !isStrictHex6(list[i])) diag("THEME_INVALID_COLOR", `theme.chartPalettes.categorical[${i}] must be a strict #RRGGBB color.`);
        }
      }
    }
  }

  const theme: Theme = {
    name: themeName,
    colors: { default: scheme },
    defaultScheme: "default",
    fontFaces: {},
    fontStacks: {},
    type: Object.create(null) as Record<string, TypeStyleDef>,
    marks: Object.create(null) as Theme["marks"],
    space: { ...DEFAULT_THEME_PARTS.spacing },
    radius: { ...DEFAULT_THEME_PARTS.radii },
    stroke: { ...DEFAULT_THEME_PARTS.strokeWidths },
    shadows: defaultShadowTable(),
    data: {
      chart: {
        fontStack: "__baseline",
        titleFontStack: "__baseline",
        labelFontStack: "__baseline",
        axisFontStack: "__baseline",
        legendFontStack: "__baseline",
        titleSize: 20,
        labelSize: 13,
        axisSize: 12,
        legendSize: 13,
        titleColor: "#17272b",
        labelColor: "#17272b",
        axisColor: "#52606a",
        legendColor: "#17272b",
        gridColor: "#d5cdbd",
      },
      table: {
        headerBackground: "#2456d6",
        headerColor: "#ffffff",
        cellBackground: "#ffffff",
        stripeBackground: "#f6f7f9",
        borderColor: "#d5cdbd",
        borderWidth: 1,
        paddingX: 14,
        paddingY: 10,
        bodyRole: "__baseline",
        headerRole: "__tableHeaderBaseline",
      },
    },
  };

  /* Fonts */
  if (raw.fonts !== undefined && !isRecord(raw.fonts)) diag("VALUE_INVALID", "theme.fonts must be an object of font definitions.");
  const fontConfig: Record<string, unknown> = {
    ...DEFAULT_THEME_PARTS.fonts,
    ...(isRecord(raw.fonts) ? raw.fonts : {}),
  };
  const fontFaces: Record<string, FontFaceDef> = {};
  const fontStacks: Theme["fontStacks"] = Object.create(null) as Theme["fontStacks"];
  for (const [name, value] of Object.entries(fontConfig)) {
    if (!IDENTIFIER_RE.test(name)) {
      diag("THEME_UNKNOWN_FONT", `Font role ${JSON.stringify(name)} is not a valid token name. Use ASCII letters, digits, "_" or "-", starting with a letter.`);
      continue;
    }
    if (typeof value === "string") {
      const meta = findBuiltinFontMeta(value);
      if (!meta) {
        diag("THEME_UNKNOWN_FONT", `theme.fonts.${name} references unknown library font ${JSON.stringify(value)}. Use an exact family name from "faslide fonts list", or { file: "assets/fonts/name.ttf" } for a project-local font.`);
        continue;
      }
      const id = `lib.${meta.file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
      fontFaces[id] ??= { id, family: meta.family, weight: meta.weight, style: meta.italic ? "italic" : "normal", format: builtinFontFormat(meta), source: `builtin:${meta.file}`, embed: true };
      fontStacks[name] = { latin: id, cjk: id };
    } else if (isRecord(value)) {
      const extra = Object.keys(value).filter((key) => key !== "file");
      if (extra.length) reportUnknownKeys({ diag }, value, ["file"], `theme.fonts.${name}`);
      const file = typeof value.file === "string" ? value.file.trim() : "";
      const lower = file.toLowerCase();
      if (extra.length === 0 && file && (lower.endsWith(".ttf") || lower.endsWith(".otf"))) {
        if (file.startsWith("/") || /^[A-Za-z]:[\\/]/.test(file) || file.split(/[\\/]/).includes("..")) {
          diag("ASSET_UNSUPPORTED", `theme.fonts.${name}.file must be a relative path inside the project.`);
          continue;
        }
        const id = `custom.${name}.${file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
        fontFaces[id] ??= { id, family: file.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, ""), weight: 400, style: "normal", format: lower.endsWith(".otf") ? "otf" : "ttf", source: file, embed: true };
        fontStacks[name] = { latin: id, cjk: id };
      } else if (extra.length === 0) {
        diag("THEME_UNKNOWN_FONT", `theme.fonts.${name}.file must be a non-empty relative .ttf or .otf path.`);
      } else {
        diag("THEME_UNKNOWN_FONT", `theme.fonts.${name} must be an exact library family name from "faslide fonts list" or { file: "assets/fonts/name.ttf" } with only the file field for a project-local font.`);
      }
    } else {
      diag("THEME_UNKNOWN_FONT", `theme.fonts.${name} must be an exact library family name from "faslide fonts list" or { file: "assets/fonts/name.ttf" } for a project-local font.`);
    }
  }
  if (Object.keys(fontStacks).length === 0) {
    for (const [name, value] of Object.entries(DEFAULT_THEME_PARTS.fonts)) {
      const meta = findBuiltinFontMeta(value);
      if (!meta) continue;
      const id = `lib.${meta.file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
      fontFaces[id] ??= { id, family: meta.family, weight: meta.weight, style: meta.italic ? "italic" : "normal", format: builtinFontFormat(meta), source: `builtin:${meta.file}`, embed: true };
      fontStacks[name] = { latin: id, cjk: id };
    }
  }
  const baselineMeta = findBuiltinFontMeta("MiSans")!;
  const baselineId = `lib.${baselineMeta.file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
  fontFaces[baselineId] ??= {
    id: baselineId,
    family: baselineMeta.family,
    weight: baselineMeta.weight,
    style: baselineMeta.italic ? "italic" : "normal",
    format: builtinFontFormat(baselineMeta),
    source: `builtin:${baselineMeta.file}`,
    embed: true,
  };
  fontStacks.__baseline = { latin: baselineId, cjk: baselineId };
  theme.fontFaces = fontFaces;
  theme.fontStacks = fontStacks;

  /* Scalar tokens */
  const scalarTokens: Array<["spacing" | "radii" | "strokeWidths", "space" | "radius" | "stroke"]> = [
    ["spacing", "space"],
    ["radii", "radius"],
    ["strokeWidths", "stroke"],
  ];
  for (const [rawKey, storeKey] of scalarTokens) {
    const rawBucket = raw[rawKey];
    if (rawBucket === undefined) continue;
    if (!isRecord(rawBucket)) {
      diag("VALUE_INVALID", `theme.${rawKey} must be an object of non-negative finite numbers.`);
      continue;
    }
    for (const [key, value] of Object.entries(rawBucket)) {
      if (!IDENTIFIER_RE.test(key)) {
        diag("VALUE_INVALID", `theme.${rawKey}.${key} is not a valid token name.`);
        continue;
      }
      if (!isFiniteNumber(value) || value < 0) {
        diag("VALUE_INVALID", `theme.${rawKey}.${key} must be a finite number greater than or equal to 0.`);
        continue;
      }
      theme[storeKey][key] = value;
    }
  }

  /* Fixed neutral roles and baseline data */
  theme.type.__baseline = neutralBaseline();
  theme.type.__tableHeaderBaseline = { ...neutralBaseline(), color: "#ffffff" };
  theme.marks = Object.create(null) as Theme["marks"];

  /* Raw shadow tokens are materialized after colors but before styles. */
  if (raw.shadows !== undefined) {
    if (!isRecord(raw.shadows)) diag("VALUE_INVALID", "theme.shadows must be an object of shadow token definitions.");
    else {
      for (const [name, def] of Object.entries(raw.shadows)) {
        if (!IDENTIFIER_RE.test(name)) {
          diag("VALUE_INVALID", `theme.shadows.${name} is not a valid token name.`);
          continue;
        }
        if (!isRecord(def)) {
          diag("VALUE_INVALID", `theme.shadows.${name} must be a plain shadow descriptor.`);
          continue;
        }
        const normalized = normalizeShadowIn(tempContext(publicTheme, theme, tokenValues, diag), def, `theme.shadows.${name}`, "theme");
        if (normalized) theme.shadows[name] = normalized;
      }
    }
  }

  let ctx: AuthorThemeContext;
  const surfaceStyles = new Map<string, NormalizedSurfaceStyle>();
  const tableStyles = new Map<string, NormalizedTableStyle>();
  const chartStyles = new Map<string, NormalizedChartStyle>();
  ctx = {
    theme,
    publicTheme,
    tokenValues,
    diag,
    resolveColor: (value, where, mode, at) => resolveColorIn(ctx, value, where, mode, at),
    resolveFontStack: (value, where, mode, at) => resolveFontStackIn(ctx, value, where, mode, at),
    resolveNumber: (value, bucket, where, mode, at) => resolveNumberIn(ctx, value, bucket, where, mode, at),
    resolveInsets: (value, where, mode, at) => resolveInsetsIn(ctx, value, where, mode, at),
    normalizeFill: (value, where, mode, at) => normalizeFillIn(ctx, value, where, mode, at),
    normalizeStroke: (value, where, mode, at) => normalizeStrokeIn(ctx, value, where, mode, at),
    normalizeShadow: (value, where, mode, at) => normalizeShadowIn(ctx, value, where, mode, at),
    resolveTextStyleSource: (value, where, at) => resolveTextSourceIn(ctx, value, where, at),
    registerRole: (def) => registerRoleIn(ctx, def),
    resolveSurfaceStyle(value, where, at) {
      if (value === undefined) return undefined;
      const ref = refInfo(value, publicTheme);
      if (ref) {
        if (!ref.sameTheme) { diag("THEME_REFERENCE_FOREIGN", `${where} references a surface style created by another theme.`, at); return undefined; }
        if (ref.kind !== "surfaceStyle") { diag("VALUE_INVALID", `${where} requires a surface style handle.`, at); return undefined; }
        if (typeof ref.name !== "string" || !surfaceStyles.has(ref.name)) { diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme surface style ${JSON.stringify(ref.name)}.`, at); return undefined; }
        return cloneSurface(surfaceStyles.get(ref.name)!);
      }
      if (!isRecord(value)) { diag("VALUE_INVALID", `${where} must be a plain surface style or a surface style handle from the same theme.`, at); return undefined; }
      return parseSurfaceFields(ctx, value, where, "local", at);
    },
    resolveTableStyle(value, where, at) {
      if (value === undefined) return undefined;
      const ref = refInfo(value, publicTheme);
      if (ref) {
        if (!ref.sameTheme) { diag("THEME_REFERENCE_FOREIGN", `${where} references a table style created by another theme.`, at); return undefined; }
        if (ref.kind !== "tableStyle") { diag("VALUE_INVALID", `${where} requires a table style handle.`, at); return undefined; }
        if (typeof ref.name !== "string" || !tableStyles.has(ref.name)) { diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme table style ${JSON.stringify(ref.name)}.`, at); return undefined; }
        return cloneTableStyle(tableStyles.get(ref.name)!);
      }
      if (!isRecord(value)) { diag("VALUE_INVALID", `${where} must be a plain table style or a table style handle from the same theme.`, at); return undefined; }
      return normalizeTableStyleInput(ctx, value, where, "local", at);
    },
    resolveChartStyle(value, where, at) {
      if (value === undefined) return undefined;
      const ref = refInfo(value, publicTheme);
      if (ref) {
        if (!ref.sameTheme) { diag("THEME_REFERENCE_FOREIGN", `${where} references a chart style created by another theme.`, at); return undefined; }
        if (ref.kind !== "chartStyle") { diag("VALUE_INVALID", `${where} requires a chart style handle.`, at); return undefined; }
        if (typeof ref.name !== "string" || !chartStyles.has(ref.name)) { diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme chart style ${JSON.stringify(ref.name)}.`, at); return undefined; }
        return cloneChartStyle(chartStyles.get(ref.name)!);
      }
      if (!isRecord(value)) { diag("VALUE_INVALID", `${where} must be a plain chart style or a chart style handle from the same theme.`, at); return undefined; }
      return normalizeChartStyleInput(ctx, value, where, "local", at);
    },
  };

  /* Text roles: defaults + configured entries replace by name. */
  if (raw.textStyles !== undefined && !isRecord(raw.textStyles)) diag("VALUE_INVALID", "theme.textStyles must be an object of text style definitions.");
  const textConfig: Record<string, unknown> = {
    ...DEFAULT_THEME_PARTS.textStyles,
    ...(isRecord(raw.textStyles) ? raw.textStyles : {}),
  };
  for (const [name, input] of Object.entries(textConfig)) {
    if (!IDENTIFIER_RE.test(name)) { diag("THEME_INVALID", `theme.textStyles.${name} is not a valid role name.`); continue; }
    if (!isRecord(input)) {
      diag("THEME_INVALID", `theme.textStyles.${name} must be a plain theme text style object.`);
      theme.type[name] = { ...themeMaterializationBaseline(ctx) };
      continue;
    }
    const patch = resolveTextPatchIn(ctx, input, `theme.textStyles.${name}`, "theme");
    theme.type[name] = applyRolePatch(themeMaterializationBaseline(ctx), patch);
  }
  for (const required of REQUIRED_TEXT_STYLES) {
    if (!own(theme.type, required)) theme.type[required] = { ...themeMaterializationBaseline(ctx) };
  }

  /* Surface styles */
  if (raw.surfaceStyles !== undefined && !isRecord(raw.surfaceStyles)) diag("VALUE_INVALID", "theme.surfaceStyles must be an object of surface style definitions.");
  const surfaceConfig: Record<string, unknown> = {
    ...DEFAULT_THEME_PARTS.surfaceStyles,
    ...(isRecord(raw.surfaceStyles) ? raw.surfaceStyles : {}),
  };
  if (!own(surfaceConfig, "plain")) surfaceConfig.plain = {};
  for (const [name, input] of Object.entries(surfaceConfig)) {
    if (!IDENTIFIER_RE.test(name)) { diag("THEME_INVALID", `theme.surfaceStyles.${name} is not a valid style name.`); continue; }
    if (!isRecord(input)) { diag("THEME_INVALID", `theme.surfaceStyles.${name} must be a plain theme surface style object.`); continue; }
    surfaceStyles.set(name, parseSurfaceFields(ctx, input, `theme.surfaceStyles.${name}`, "theme"));
  }
  surfaceStyles.set("plain", surfaceStyles.get("plain") ?? {});

  /* Table styles */
  if (raw.tableStyles !== undefined && !isRecord(raw.tableStyles)) diag("VALUE_INVALID", "theme.tableStyles must be an object of table style definitions.");
  const tableConfig: Record<string, unknown> = {
    ...DEFAULT_THEME_PARTS.tableStyles,
    ...(isRecord(raw.tableStyles) ? raw.tableStyles : {}),
  };
  for (const [name, input] of Object.entries(tableConfig)) {
    if (!IDENTIFIER_RE.test(name)) { diag("THEME_INVALID", `theme.tableStyles.${name} is not a valid style name.`); continue; }
    if (!isRecord(input)) { diag("THEME_INVALID", `theme.tableStyles.${name} must be a plain theme table style object.`); tableStyles.set(name, neutralTableStyle()); continue; }
    tableStyles.set(name, normalizeTableStyleInput(ctx, input, `theme.tableStyles.${name}`, "theme"));
  }

  /* Chart styles */
  if (raw.chartStyles !== undefined && !isRecord(raw.chartStyles)) diag("VALUE_INVALID", "theme.chartStyles must be an object of chart style definitions.");
  const chartConfig: Record<string, unknown> = {
    ...DEFAULT_THEME_PARTS.chartStyles,
    ...(isRecord(raw.chartStyles) ? raw.chartStyles : {}),
  };
  for (const [name, input] of Object.entries(chartConfig)) {
    if (!IDENTIFIER_RE.test(name)) { diag("THEME_INVALID", `theme.chartStyles.${name} is not a valid style name.`); continue; }
    if (!isRecord(input)) { diag("THEME_INVALID", `theme.chartStyles.${name} must be a plain theme chart style object.`); chartStyles.set(name, normalizeChartStyleInput(ctx, {}, `theme.chartStyles.${name}`, "theme")); continue; }
    chartStyles.set(name, normalizeChartStyleInput(ctx, input, `theme.chartStyles.${name}`, "theme"));
  }

  return ctx;
}

/** A minimal context used only for validating raw shadow token definitions before the full context exists. */
function tempContext(
  publicTheme: PublicTheme,
  theme: Theme,
  tokenValues: Record<string, string>,
  diag: AuthorThemeContext["diag"],
): AuthorThemeContext {
  const bag: Diagnostic[] = [];
  const wrapper: AuthorThemeContext = {
    theme,
    publicTheme,
    tokenValues,
    diag: (code, message, where = {}) => {
      if (code === "THEME_REFERENCE_FOREIGN" || code === "VALUE_INVALID" || code === "UNKNOWN_OPTION" || code === "THEME_INVALID_COLOR" || code === "THEME_UNKNOWN_SHADOW") {
        diag(code, message, where);
      } else bag.push(diagnostic("error", code, message, where));
    },
    resolveColor: (value, where, mode, at) => resolveColorIn(wrapper, value, where, mode, at),
    resolveFontStack: (value, where, mode, at) => resolveFontStackIn(wrapper, value, where, mode, at),
    resolveNumber: (value, bucket, where, mode, at) => resolveNumberIn(wrapper, value, bucket, where, mode, at),
    resolveInsets: () => undefined,
    normalizeFill: () => undefined,
    normalizeStroke: () => undefined,
    normalizeShadow: (value, where, mode, at) => normalizeShadowIn(wrapper, value, where, mode, at),
    resolveTextStyleSource: () => undefined,
    registerRole: () => "",
    resolveSurfaceStyle: () => undefined,
    resolveTableStyle: () => undefined,
    resolveChartStyle: () => undefined,
  };
  return wrapper;
}

export function isThemeHandle(value: unknown): value is PublicTheme {
  return isRecord(value)
    && (value as Record<PropertyKey, unknown>)[THEME_BRAND] === true
    && (value as Record<PropertyKey, unknown>)[AUTHOR_BRAND] === "theme"
    && own(value as Record<PropertyKey, unknown>, THEME_DEFINITION);
}

/** Validate only the explicitly provided local typography fields; never inject neutral defaults. */
export function parseLocalTextPatch(
  ctx: AuthorThemeContext,
  value: Record<string, unknown>,
  where: string,
  at?: StyleLocation,
): TextStylePatch {
  return resolveTextPatchIn(ctx, value, where, "local", at);
}
