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
import type {
  HexColor,
  Model3DAdvancedSettings,
  ResolvedModel3DStyle,
  ThemeDefinition,
} from "@faslide/sdk";
import { resolveModel3DStyle, type Model3DStyleOptions } from "@faslide/3d-vector";
import { DEFAULT_THEME_PARTS } from "@faslide/sdk/theme-defaults";
import { shortHash } from "../hash";

export type ValueMode = "local" | "theme";
export type StyleLocation = { pageId?: string; nodeId?: string };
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
  borderRadius?: number;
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
  padding: Insets;
}

export const CHART_ROLE_NAMES = ["title", "label", "axis", "legend"] as const;
export type ChartRoleName = (typeof CHART_ROLE_NAMES)[number];

export interface NormalizedChartStyle {
  fontStack: string;
  palette?: string[];
  roles: Record<ChartRoleName, CompleteTypeStyle>;
  gridColor: string;
}

export interface AuthorThemeContext {
  theme: Theme;
  definition: ThemeDefinition;
  textStyles: Map<string, CompleteTypeStyle>;
  shapeStyles: Map<string, NormalizedShapeStyle>;
  tableStyles: Map<string, NormalizedTableStyle>;
  chartStyles: Map<string, NormalizedChartStyle>;
  modelStyles: Map<string, ResolvedModel3DStyle>;
  modelStyleInputs: Map<string, Model3DStyleOptions>;
  diag(code: string, message: string, where?: StyleLocation & { details?: Record<string, unknown> }): void;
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
  resolveModel3DStyle(value: unknown, where: string, at?: StyleLocation, mode?: ValueMode): ResolvedModel3DStyle | undefined;
}

const IDENTIFIER_RE = /^[A-Za-z][A-Za-z0-9_-]*$/;
const THEME_ROOT_KEYS = new Set([
  "kind", "id", "name", "colors", "fonts", "spacing", "radii", "strokeWidths", "shadows",
  "chartPalettes", "textStyles", "shapeStyles", "tableStyles", "chartStyles", "modelStyles",
]);
const TEXT_KEYS = ["base", "fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "color", "textDecoration"] as const;
const SHADOW_KEYS = ["color", "blur", "offsetX", "offsetY", "opacity"] as const;
const SHAPE_KEYS = ["base", "fill", "stroke", "boxShadow", "borderRadius", "padding"] as const;
const TABLE_KEYS = ["base", "header", "body", "border", "padding"] as const;
const CHART_KEYS = ["base", "palette", "fontFamily", "title", "label", "axis", "legend", "grid"] as const;
const MODEL_STYLE_KEYS = ["base", "color", "surface", "edges", "lighting", "shadow", "atmosphere", "palette", "advanced"] as const;
const MODEL_ADVANCED_KEYS = ["material", "lighting", "edges", "shadow", "atmosphere"] as const;
const MODEL_ENUMS = {
  color: ["source", "theme", "mono"],
  surface: ["solid", "clay", "xray"],
  edges: ["none", "feature", "all"],
  lighting: ["flat", "studio", "dramatic"],
  shadow: ["none", "soft", "ground"],
  atmosphere: ["none", "mist"],
} as const;
const INSET_SIDES = ["top", "right", "bottom", "left"] as const;
const NEUTRAL_CHART_DATA: ThemeDataColors = {
  categorical: ["#2456d6", "#b4532a", "#1f6b4f", "#5b6d9e", "#8a5d8c", "#3f7e8c"],
  sequential: ["#eef3fa", "#c7d8ea", "#95b8da", "#5b90c4", "#2456d6"],
  diverging: {
    negative: ["#f6e4df", "#e6b5a8", "#cc7760", "#b4532a"],
    neutral: "#f2f2f2",
    positive: ["#dcece5", "#a8d1c1", "#5ea68a", "#1f6b4f"],
  },
};

function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function own(value: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function reportUnknownKeys(
  ctx: Pick<AuthorThemeContext, "diag">,
  value: Record<string, unknown>,
  allowed: readonly string[] | ReadonlySet<string>,
  where: string,
  at?: StyleLocation,
): void {
  const allow = allowed instanceof Set ? allowed : new Set(allowed);
  for (const key of Object.keys(value)) {
    if (!allow.has(key)) ctx.diag("UNKNOWN_OPTION", `Unknown option "${key}" in ${where}. Supported options: ${[...allow].join(", ")}.`, { ...(at ?? {}) });
  }
}

function normalizedHex(value: string): string {
  return value.toLowerCase();
}

interface RefInfo {
  themeId: string;
  path: string;
  group: string;
  key: string;
}

function refInfo(value: unknown): RefInfo | undefined {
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
    fontWeight: full.fontWeight,
    strike: full.strike,
  });
  const key = `__role_${shortHash(payload)}`;
  ctx.theme.type[key] = full;
  return key;
}

function resolveColorIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): string | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a value from another theme.`, at);
      return undefined;
    }
    if (ref.group !== "colors") {
      if (ref.group === "chartPalettes") {
        const match = /^categorical\.(\d+)$/.exec(ref.key);
        const color = match ? ctx.definition.chartPalettes?.categorical?.[Number(match[1])] : undefined;
        if (typeof color !== "string") {
          ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown chart palette color ${JSON.stringify(ref.key)}.`, at);
          return undefined;
        }
        return normalizedHex(color);
      }
      ctx.diag("VALUE_INVALID", `${where} requires a color reference.`, at);
      return undefined;
    }
    const color = ctx.theme.colors.default!.tokens[ref.key as keyof ThemePalette];
    if (typeof color !== "string") {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme color ${JSON.stringify(ref.key)}.`, at);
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
    ctx.diag(mode === "theme" ? "THEME_UNKNOWN_ROLE" : "VALUE_INVALID", `${where} must be a strict #RRGGBB color or a same-theme color reference.`, at);
    return undefined;
  }
  ctx.diag("VALUE_INVALID", `${where} must be a color value.`, at);
  return undefined;
}

function resolveFontStackIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): string | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a font from another theme.`, at);
      return undefined;
    }
    if (ref.group !== "fonts") {
      ctx.diag("VALUE_INVALID", `${where} requires a font reference.`, at);
      return undefined;
    }
    const stack = ctx.theme.fontStacks[ref.key];
    if (!stack) {
      ctx.diag("THEME_UNKNOWN_FONT", `${where} references unknown theme font ${JSON.stringify(ref.key)}.`, at);
      return undefined;
    }
    return ref.key;
  }
  if (typeof value === "string" && mode === "theme" && ctx.theme.fontStacks[value]) return value;
  ctx.diag(mode === "theme" ? "THEME_UNKNOWN_FONT" : "VALUE_INVALID", `${where} must be a same-theme font reference.`, at);
  return undefined;
}

function resolveNumberIn(ctx: AuthorThemeContext, value: unknown, bucket: "spacing" | "radii" | "strokeWidths", where: string, mode: ValueMode, at?: StyleLocation): number | undefined {
  const store = bucket === "spacing" ? ctx.theme.space : bucket === "radii" ? ctx.theme.radius : ctx.theme.stroke;
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a token from another theme.`, at);
      return undefined;
    }
    if (ref.group !== bucket) {
      ctx.diag("VALUE_INVALID", `${where} requires a ${bucket} reference.`, at);
      return undefined;
    }
    const token = store[ref.key];
    if (typeof token !== "number") {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown theme token ${JSON.stringify(ref.key)}.`, at);
      return undefined;
    }
    return token;
  }
  if (isFiniteNumber(value) && value >= 0) return value;
  if (typeof value === "string" && mode === "theme" && typeof store[value] === "number") return store[value];
  ctx.diag("VALUE_INVALID", `${where} must be a non-negative finite number or a same-theme token.`, at);
  return undefined;
}

function resolveInsetsIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): Insets | undefined {
  if (isFiniteNumber(value) && value >= 0) return { top: value, right: value, bottom: value, left: value };
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id || ref.group !== "spacing") {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme spacing reference.`, at);
      return undefined;
    }
    const token = ctx.theme.space[ref.key];
    if (typeof token !== "number") {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown spacing token ${JSON.stringify(ref.key)}.`, at);
      return undefined;
    }
    return { top: token, right: token, bottom: token, left: token };
  }
  if (typeof value === "string" && mode === "theme" && typeof ctx.theme.space[value] === "number") {
    const token = ctx.theme.space[value];
    return { top: token, right: token, bottom: token, left: token };
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a number, spacing reference, or inset object.`, at);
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

function normalizeFillIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): PaintDef | null | undefined {
  if (value === "none") return null;
  if (value === undefined) return undefined;
  if (typeof value === "string" || refInfo(value)) {
    const color = resolveColorIn(ctx, value, where, mode, at);
    return color ? { kind: "solid", color } : undefined;
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a color, gradient, solid fill, or "none".`, at);
    return undefined;
  }
  if (value.kind === "linearGradient") {
    reportUnknownKeys(ctx, value, ["kind", "angle", "stops"], where, at);
    if (!isFiniteNumber(value.angle) || !Array.isArray(value.stops) || value.stops.length < 2) {
      ctx.diag("VALUE_INVALID", `${where} requires a finite angle and at least two gradient stops.`, at);
      return undefined;
    }
    const stops: Array<{ position: number; color: string; opacity?: number }> = [];
    for (let index = 0; index < value.stops.length; index++) {
      const stop = value.stops[index];
      if (!isRecord(stop)) {
        ctx.diag("VALUE_INVALID", `${where}.stops[${index}] must be an object.`, at);
        return undefined;
      }
      reportUnknownKeys(ctx, stop, ["position", "color", "opacity"], `${where}.stops[${index}]`, at);
      if (!isFiniteNumber(stop.position) || stop.position < 0 || stop.position > 1) {
        ctx.diag("VALUE_INVALID", `${where}.stops[${index}].position must be between 0 and 1.`, at);
        return undefined;
      }
      const color = resolveColorIn(ctx, stop.color, `${where}.stops[${index}].color`, mode, at);
      if (!color) return undefined;
      if (stop.opacity !== undefined && (!isFiniteNumber(stop.opacity) || stop.opacity < 0 || stop.opacity > 1)) {
        ctx.diag("VALUE_INVALID", `${where}.stops[${index}].opacity must be between 0 and 1.`, at);
        return undefined;
      }
      stops.push({ position: stop.position, color, ...(stop.opacity !== undefined ? { opacity: stop.opacity } : {}) });
    }
    return { kind: "linearGradient", angle: value.angle, stops };
  }
  reportUnknownKeys(ctx, value, ["color", "opacity"], where, at);
  const color = resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (!color) return undefined;
  if (value.opacity !== undefined && (!isFiniteNumber(value.opacity) || value.opacity < 0 || value.opacity > 1)) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be between 0 and 1.`, at);
    return undefined;
  }
  return { kind: "solid", color, ...(value.opacity !== undefined ? { opacity: value.opacity } : {}) };
}

function normalizeStrokeIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): ResolvedStroke | null | undefined {
  if (value === "none") return null;
  if (value === undefined) return undefined;
  if (typeof value === "string" || refInfo(value)) {
    const color = resolveColorIn(ctx, value, where, mode, at);
    return color ? { color, width: 1, dash: "solid" } : undefined;
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a color, stroke descriptor, or "none".`, at);
    return undefined;
  }
  reportUnknownKeys(ctx, value, ["color", "width", "dasharray", "opacity", "linecap", "linejoin"], where, at);
  const color = resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (!color) return undefined;
  const width = value.width === undefined ? 1 : resolveNumberIn(ctx, value.width, "strokeWidths", `${where}.width`, mode, at);
  if (width === undefined) return undefined;
  if (value.opacity !== undefined && (!isFiniteNumber(value.opacity) || value.opacity < 0 || value.opacity > 1)) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be between 0 and 1.`, at);
    return undefined;
  }
  if (value.dasharray !== undefined && typeof value.dasharray !== "string") {
    ctx.diag("VALUE_INVALID", `${where}.dasharray must be a string.`, at);
    return undefined;
  }
  return {
    color,
    width,
    dash: value.dasharray ? "dash" : "solid",
    ...(value.opacity !== undefined ? { opacity: value.opacity } : {}),
    ...(value.linecap !== undefined ? { linecap: value.linecap } : {}),
    ...(value.linejoin !== undefined ? { linejoin: value.linejoin } : {}),
  } as ResolvedStroke;
}

function normalizeShadowIn(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): ShadowTokenDef | null | undefined {
  if (value === "none") return null;
  if (value === undefined) return undefined;
  const ref = refInfo(value);
  if (ref || (typeof value === "string" && mode === "theme")) {
    const name = ref ? ref.key : value as string;
    if (ref && (ref.themeId !== ctx.definition.id || ref.group !== "shadows")) {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme shadow reference.`, at);
      return undefined;
    }
    const shadow = ctx.theme.shadows[name];
    if (!shadow) {
      ctx.diag("THEME_UNKNOWN_SHADOW", `${where} references unknown shadow ${JSON.stringify(name)}.`, at);
      return undefined;
    }
    return { ...shadow };
  }
  if (!isRecord(value)) {
    const hint = typeof value === "string" && mode === "local"
      ? ` String shadow tokens are only valid inside Theme(...); use theme.shadows.${value} outside Theme(...).`
      : "";
    ctx.diag("VALUE_INVALID", `${where} must be a shadow descriptor, shadow reference, or "none".${hint}`, at);
    return undefined;
  }
  reportUnknownKeys(ctx, value, SHADOW_KEYS, where, at);
  const color = resolveColorIn(ctx, value.color, `${where}.color`, mode, at);
  if (!color) return undefined;
  if (!isFiniteNumber(value.blur) || value.blur < 0) {
    ctx.diag("VALUE_INVALID", `${where}.blur must be a non-negative finite number.`, at);
    return undefined;
  }
  const offsetX = value.offsetX === undefined ? 0 : value.offsetX;
  const offsetY = value.offsetY === undefined ? 0 : value.offsetY;
  if (!isFiniteNumber(offsetX) || !isFiniteNumber(offsetY)) {
    ctx.diag("VALUE_INVALID", `${where} offsets must be finite numbers.`, at);
    return undefined;
  }
  if (value.opacity !== undefined && (!isFiniteNumber(value.opacity) || value.opacity < 0 || value.opacity > 1)) {
    ctx.diag("VALUE_INVALID", `${where}.opacity must be between 0 and 1.`, at);
    return undefined;
  }
  return { color, blur: value.blur, offsetX, offsetY, ...(value.opacity !== undefined ? { opacity: value.opacity } : {}) };
}

function clonePaint(paint: PaintDef | null | undefined): PaintDef | null | undefined {
  if (paint === undefined || paint === null) return paint;
  return paint.kind === "solid"
    ? { ...paint }
    : { ...paint, stops: paint.stops.map((stop) => ({ ...stop })) };
}

function cloneStroke(stroke: ResolvedStroke | null | undefined): ResolvedStroke | null | undefined {
  return stroke === undefined || stroke === null ? stroke : { ...stroke };
}

function cloneShadow(shadow: ShadowTokenDef | null | undefined): ShadowTokenDef | null | undefined {
  return shadow === undefined || shadow === null ? shadow : { ...shadow };
}

function cloneShapeStyle(style: NormalizedShapeStyle): NormalizedShapeStyle {
  return {
    ...(style.fill !== undefined ? { fill: clonePaint(style.fill) } : {}),
    ...(style.stroke !== undefined ? { stroke: cloneStroke(style.stroke) } : {}),
    ...(style.boxShadow !== undefined ? { boxShadow: cloneShadow(style.boxShadow) } : {}),
    ...(style.borderRadius !== undefined ? { borderRadius: style.borderRadius } : {}),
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
    padding: { ...style.padding },
  };
}

function cloneChartStyle(style: NormalizedChartStyle): NormalizedChartStyle {
  const roles = {} as Record<ChartRoleName, CompleteTypeStyle>;
  for (const role of CHART_ROLE_NAMES) roles[role] = completeRole(style.roles[role]);
  return { fontStack: style.fontStack, ...(style.palette ? { palette: [...style.palette] } : {}), roles, gridColor: style.gridColor };
}

function rolePatch(role: CompleteTypeStyle): TextStylePatch {
  return {
    font: role.font,
    size: role.size,
    lineHeight: role.lineHeight,
    tracking: role.tracking,
    color: role.color,
    italic: role.italic,
    underline: role.underline,
    fontWeight: role.fontWeight,
    strike: role.strike,
  };
}

export function normalizeFontSize(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): number | undefined {
  if (!isFiniteNumber(value) || value <= 0) {
    ctx.diag("VALUE_INVALID", `${where} must be a positive finite number.`, at);
    return undefined;
  }
  return value;
}

export function normalizeLetterSpacing(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): number | undefined {
  if (!isFiniteNumber(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a finite number.`, at);
    return undefined;
  }
  return value;
}

export function normalizeFontWeight(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): number | undefined {
  if (value === "normal") return 400;
  if (value === "bold") return 700;
  if (isFiniteNumber(value) && value >= 100 && value <= 900) return value;
  ctx.diag("VALUE_INVALID", `${where} must be "normal", "bold", or a number from 100 through 900.`, at);
  return undefined;
}

function parseTextPatch(ctx: AuthorThemeContext, input: Record<string, unknown>, where: string, mode: ValueMode, at?: StyleLocation): TextStylePatch {
  reportUnknownKeys(ctx, input, TEXT_KEYS, where, at);
  const patch: TextStylePatch = {};
  if (input.fontFamily !== undefined) {
    const font = resolveFontStackIn(ctx, input.fontFamily, `${where}.fontFamily`, mode, at);
    if (font !== undefined) patch.font = font;
  }
  if (input.fontSize !== undefined) {
    const size = normalizeFontSize(ctx, input.fontSize, `${where}.fontSize`, at);
    if (size !== undefined) patch.size = size;
  }
  if (input.lineHeight !== undefined) {
    if (!isFiniteNumber(input.lineHeight) || input.lineHeight <= 0) ctx.diag("VALUE_INVALID", `${where}.lineHeight must be a positive finite number.`, at);
    else patch.lineHeight = input.lineHeight;
  }
  if (input.letterSpacing !== undefined) {
    const tracking = normalizeLetterSpacing(ctx, input.letterSpacing, `${where}.letterSpacing`, at);
    if (tracking !== undefined) patch.tracking = tracking;
  }
  if (input.color !== undefined) {
    const color = resolveColorIn(ctx, input.color, `${where}.color`, mode, at);
    if (color !== undefined) patch.color = color;
  }
  if (input.fontStyle !== undefined) {
    if (input.fontStyle === "normal") patch.italic = false;
    else if (input.fontStyle === "italic") patch.italic = true;
    else ctx.diag("VALUE_INVALID", `${where}.fontStyle must be "normal" or "italic".`, at);
  }
  if (input.textDecoration !== undefined) {
    if (input.textDecoration === "none") {
      patch.underline = false;
      patch.strike = false;
    } else if (input.textDecoration === "underline") {
      patch.underline = true;
      patch.strike = false;
    } else if (input.textDecoration === "line-through") {
      patch.underline = false;
      patch.strike = true;
    } else {
      ctx.diag("VALUE_INVALID", `${where}.textDecoration must be "none", "underline", or "line-through".`, at);
    }
  }
  if (input.fontWeight !== undefined) {
    const fontWeight = normalizeFontWeight(ctx, input.fontWeight, `${where}.fontWeight`, at);
    if (fontWeight !== undefined) patch.fontWeight = fontWeight;
  }
  return patch;
}

function namedTextPatch(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): TextStylePatch | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a text style from another theme.`, at);
      return undefined;
    }
    if (ref.group !== "textStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a text style reference.`, at);
      return undefined;
    }
    const role = ctx.textStyles.get(ref.key);
    if (!role) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown text style ${JSON.stringify(ref.key)}.`, at);
      return undefined;
    }
    return rolePatch(role);
  }
  if (typeof value === "string" && mode === "theme") {
    const role = ctx.textStyles.get(value);
    if (!role) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown text style ${JSON.stringify(value)}.`, at);
      return undefined;
    }
    return rolePatch(role);
  }
  ctx.diag("VALUE_INVALID", `${where} requires a same-theme text style reference.`, at);
  return undefined;
}

function resolveTextStyleIn(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation, mode: ValueMode = "local"): TextStylePatch | undefined {
  if (value === undefined) return undefined;
  if (refInfo(value) || typeof value === "string") return namedTextPatch(ctx, value, `${where}.base`, mode, at);
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a text style patch or text style reference.`, at);
    return undefined;
  }
  let patch: TextStylePatch = {};
  if (value.base !== undefined) patch = namedTextPatch(ctx, value.base, `${where}.base`, mode, at) ?? {};
  return { ...patch, ...parseTextPatch(ctx, value, where, mode, at) };
}

function parseShapeStyle(ctx: AuthorThemeContext, input: Record<string, unknown>, where: string, mode: ValueMode, at?: StyleLocation): NormalizedShapeStyle {
  reportUnknownKeys(ctx, input, SHAPE_KEYS, where, at);
  const out: NormalizedShapeStyle = {};
  if (input.fill !== undefined) {
    const fill = normalizeFillIn(ctx, input.fill, `${where}.fill`, mode, at);
    if (fill !== undefined) out.fill = fill;
  }
  if (input.stroke !== undefined) {
    const stroke = normalizeStrokeIn(ctx, input.stroke, `${where}.stroke`, mode, at);
    if (stroke !== undefined) out.stroke = stroke;
  }
  if (input.boxShadow !== undefined) {
    const shadow = normalizeShadowIn(ctx, input.boxShadow, `${where}.boxShadow`, mode, at);
    if (shadow !== undefined) out.boxShadow = shadow;
  }
  if (input.borderRadius !== undefined) {
    const radius = resolveNumberIn(ctx, input.borderRadius, "radii", `${where}.borderRadius`, mode, at);
    if (radius !== undefined) out.borderRadius = radius;
  }
  if (input.padding !== undefined) {
    const padding = resolveInsetsIn(ctx, input.padding, `${where}.padding`, mode, at);
    if (padding !== undefined) out.padding = padding;
  }
  return out;
}

function resolveShapeStyleIn(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation, mode: ValueMode = "local"): NormalizedShapeStyle | undefined {
  if (value === undefined) return undefined;
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a shape style from another theme.`, at);
      return undefined;
    }
    if (ref.group !== "shapeStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a shape style reference.`, at);
      return undefined;
    }
    const style = ctx.shapeStyles.get(ref.key);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown shape style ${JSON.stringify(ref.key)}.`, at);
      return undefined;
    }
    return cloneShapeStyle(style);
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a shape style patch or reference.`, at);
    return undefined;
  }
  let out: NormalizedShapeStyle = {};
  if (value.base !== undefined) {
    const base = namedShapeStyle(ctx, value.base, `${where}.base`, mode, at);
    if (base) out = cloneShapeStyle(base);
  }
  return { ...out, ...parseShapeStyle(ctx, value, where, mode, at) };
}

function namedShapeStyle(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): NormalizedShapeStyle | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id || ref.group !== "shapeStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme shape style reference.`, at);
      return undefined;
    }
    const style = ctx.shapeStyles.get(ref.key);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown shape style ${JSON.stringify(ref.key)}.`, at);
      return undefined;
    }
    return cloneShapeStyle(style);
  }
  if (typeof value === "string" && mode === "theme") {
    const style = ctx.shapeStyles.get(value);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown shape style ${JSON.stringify(value)}.`, at);
      return undefined;
    }
    return cloneShapeStyle(style);
  }
  ctx.diag("VALUE_INVALID", `${where} requires a same-theme shape style reference.`, at);
  return undefined;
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
    padding: { top: 10, right: 14, bottom: 10, left: 14 },
  };
}

function tableRole(ctx: AuthorThemeContext, value: unknown, fallback: CompleteTypeStyle, where: string, mode: ValueMode, at?: StyleLocation): CompleteTypeStyle {
  if (value === undefined) return completeRole(fallback);
  const patch = resolveTextStyleIn(ctx, value, where, at, mode);
  return patch ? applyRolePatch(fallback, patch) : completeRole(fallback);
}

function parseTableStyle(ctx: AuthorThemeContext, input: Record<string, unknown>, where: string, mode: ValueMode, at?: StyleLocation): NormalizedTableStyle {
  reportUnknownKeys(ctx, input, TABLE_KEYS, where, at);
  const out = neutralTableStyle();
  if (input.header !== undefined) {
    if (!isRecord(input.header)) ctx.diag("VALUE_INVALID", `${where}.header must be an object.`, at);
    else {
      reportUnknownKeys(ctx, input.header, ["fill", "text"], `${where}.header`, at);
      if (input.header.fill !== undefined) {
        const fill = normalizeFillIn(ctx, input.header.fill, `${where}.header.fill`, mode, at);
        if (fill !== undefined) out.headerFill = fill;
      }
      if (input.header.text !== undefined) {
        const fallback = completeRole(ctx.theme.type[out.headerRoleKey] ?? { ...neutralBaseline(), color: "#ffffff" });
        out.headerRoleKey = ctx.registerRole(tableRole(ctx, input.header.text, fallback, `${where}.header.text`, mode, at));
      }
    }
  }
  if (input.body !== undefined) {
    if (!isRecord(input.body)) ctx.diag("VALUE_INVALID", `${where}.body must be an object.`, at);
    else {
      reportUnknownKeys(ctx, input.body, ["fill", "text", "stripeFill", "stripeRows"], `${where}.body`, at);
      if (input.body.fill !== undefined) {
        const fill = normalizeFillIn(ctx, input.body.fill, `${where}.body.fill`, mode, at);
        if (fill !== undefined) out.bodyFill = fill;
      }
      if (input.body.text !== undefined) {
        const fallback = completeRole(ctx.theme.type[out.bodyRoleKey] ?? neutralBaseline());
        out.bodyRoleKey = ctx.registerRole(tableRole(ctx, input.body.text, fallback, `${where}.body.text`, mode, at));
      }
      if (input.body.stripeFill !== undefined) {
        const fill = normalizeFillIn(ctx, input.body.stripeFill, `${where}.body.stripeFill`, mode, at);
        if (fill !== undefined) out.stripeFill = fill;
      }
      if (input.body.stripeRows !== undefined) {
        if (typeof input.body.stripeRows !== "boolean") ctx.diag("VALUE_INVALID", `${where}.body.stripeRows must be a boolean.`, at);
        else out.stripeRows = input.body.stripeRows;
      }
    }
  }
  if (input.border !== undefined) {
    const border = normalizeStrokeIn(ctx, input.border, `${where}.border`, mode, at);
    if (border !== undefined) out.border = border ? { color: border.color, width: border.width, dash: border.dash, ...(border.opacity !== undefined ? { opacity: border.opacity } : {}) } : null;
  }
  if (input.padding !== undefined) {
    const padding = resolveInsetsIn(ctx, input.padding, `${where}.padding`, mode, at);
    if (padding !== undefined) out.padding = padding;
  }
  return out;
}

function namedTableStyle(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): NormalizedTableStyle | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id || ref.group !== "tableStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme table style reference.`, at);
      return undefined;
    }
    const style = ctx.tableStyles.get(ref.key);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown table style ${JSON.stringify(ref.key)}.`, at);
      return undefined;
    }
    return cloneTableStyle(style);
  }
  if (typeof value === "string" && mode === "theme") {
    const style = ctx.tableStyles.get(value);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown table style ${JSON.stringify(value)}.`, at);
      return undefined;
    }
    return cloneTableStyle(style);
  }
  ctx.diag("VALUE_INVALID", `${where} requires a same-theme table style reference.`, at);
  return undefined;
}

function resolveTableStyleIn(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation, mode: ValueMode = "local"): NormalizedTableStyle | undefined {
  if (value === undefined) return undefined;
  const ref = refInfo(value);
  if (ref) return namedTableStyle(ctx, value, where, mode, at);
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a table style patch or reference.`, at);
    return undefined;
  }
  let out = neutralTableStyle();
  if (value.base !== undefined) out = namedTableStyle(ctx, value.base, `${where}.base`, mode, at) ?? out;
  return parseTableStyle(ctx, value, where, mode, at);
}

function chartBaselineRoles(): Record<ChartRoleName, CompleteTypeStyle> {
  return {
    title: { ...neutralBaseline(), size: 20, color: "#17272b" },
    label: { ...neutralBaseline(), size: 13, color: "#17272b" },
    axis: { ...neutralBaseline(), size: 12, color: "#52606a" },
    legend: { ...neutralBaseline(), size: 13, color: "#17272b" },
  };
}

function namedChartStyle(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): NormalizedChartStyle | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id || ref.group !== "chartStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme chart style reference.`, at);
      return undefined;
    }
    const style = ctx.chartStyles.get(ref.key);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown chart style ${JSON.stringify(ref.key)}.`, at);
      return undefined;
    }
    return cloneChartStyle(style);
  }
  if (typeof value === "string" && mode === "theme") {
    const style = ctx.chartStyles.get(value);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown chart style ${JSON.stringify(value)}.`, at);
      return undefined;
    }
    return cloneChartStyle(style);
  }
  ctx.diag("VALUE_INVALID", `${where} requires a same-theme chart style reference.`, at);
  return undefined;
}

function resolveChartStyleIn(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation, mode: ValueMode = "local"): NormalizedChartStyle | undefined {
  if (value === undefined) return undefined;
  const ref = refInfo(value);
  if (ref) return namedChartStyle(ctx, value, where, mode, at);
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a chart style patch or reference.`, at);
    return undefined;
  }
  const out: NormalizedChartStyle = value.base !== undefined
    ? namedChartStyle(ctx, value.base, `${where}.base`, mode, at) ?? { fontStack: "__baseline", roles: chartBaselineRoles(), gridColor: "#d5cdbd" }
    : { fontStack: "__baseline", roles: chartBaselineRoles(), gridColor: "#d5cdbd" };
  if (value.palette !== undefined) {
    if (!Array.isArray(value.palette) || value.palette.length === 0) ctx.diag("VALUE_INVALID", `${where}.palette must be a non-empty color array.`, at);
    else {
      const palette: string[] = [];
      for (let index = 0; index < value.palette.length; index++) {
        const color = resolveColorIn(ctx, value.palette[index], `${where}.palette[${index}]`, mode, at);
        if (color) palette.push(color);
      }
      out.palette = palette;
    }
  }
  if (value.fontFamily !== undefined) {
    const font = resolveFontStackIn(ctx, value.fontFamily, `${where}.fontFamily`, mode, at);
    if (font) {
      out.fontStack = font;
      for (const role of CHART_ROLE_NAMES) out.roles[role].font = font;
    }
  }
  for (const role of CHART_ROLE_NAMES) {
    if (value[role] === undefined) continue;
    const patch = resolveTextStyleIn(ctx, value[role], `${where}.${role}`, at, mode);
    if (patch) out.roles[role] = applyRolePatch(out.roles[role], patch);
  }
  if (value.grid !== undefined) {
    if (!isRecord(value.grid)) ctx.diag("VALUE_INVALID", `${where}.grid must be an object.`, at);
    else {
      reportUnknownKeys(ctx, value.grid, ["color"], `${where}.grid`, at);
      if (value.grid.color !== undefined) {
        const color = resolveColorIn(ctx, value.grid.color, `${where}.grid.color`, mode, at);
        if (color) out.gridColor = color;
      }
    }
  }
  reportUnknownKeys(ctx, value, CHART_KEYS, where, at);
  return out;
}

function cloneModel3DStyle(style: ResolvedModel3DStyle): ResolvedModel3DStyle {
  return JSON.parse(JSON.stringify(style)) as ResolvedModel3DStyle;
}

function mergeDeep(base: unknown, patch: unknown): unknown {
  if (Array.isArray(base) || Array.isArray(patch) || !isRecord(base) || !isRecord(patch)) {
    return patch === undefined ? base : patch;
  }
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    out[key] = key in base ? mergeDeep(base[key], value) : value;
  }
  return out;
}

function mergeModelStyleInputs(base: Model3DStyleOptions, patch: Model3DStyleOptions): Model3DStyleOptions {
  const { base: _base, ...rest } = patch;
  void _base;
  return mergeDeep(base, rest) as Model3DStyleOptions;
}

function parseModelAdvanced(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): Model3DAdvancedSettings {
  if (!isRecord(value)) {
    ctx.diag("MODEL_STYLE_INVALID", `${where} must be an object.`, at);
    return {};
  }
  reportUnknownKeys(ctx, value, MODEL_ADVANCED_KEYS, where, at);
  const out: Record<string, Record<string, unknown>> = {};
  const allowed: Record<string, readonly string[]> = {
    material: ["shadeSteps", "backfaceCull", "opacity"],
    lighting: ["key", "fill", "rim", "ambient", "keyIntensity", "fillIntensity", "rimIntensity", "specular", "shininess"],
    edges: ["color", "width", "opacity", "featureAngle", "hiddenLines", "silhouette", "depthWeight"],
    shadow: ["color", "opacity", "offsetX", "offsetY", "layers", "spread", "ground"],
    atmosphere: ["color", "density"],
  };
  for (const group of MODEL_ADVANCED_KEYS) {
    const rawGroup = value[group];
    if (rawGroup === undefined) continue;
    if (!isRecord(rawGroup)) {
      ctx.diag("MODEL_STYLE_INVALID", `${where}.${group} must be an object.`, at);
      continue;
    }
    reportUnknownKeys(ctx, rawGroup, allowed[group]!, `${where}.${group}`, at);
    const target: Record<string, unknown> = {};
    for (const [key, raw] of Object.entries(rawGroup)) {
      const label = `${where}.${group}.${key}`;
      if (key === "color") {
        const color = resolveColorIn(ctx, raw, label, mode, at);
        if (color) target.color = color;
      } else if (key === "key" || key === "fill" || key === "rim") {
        if (!isRecord(raw)) {
          ctx.diag("MODEL_STYLE_INVALID", `${label} must be a point.`, at);
          continue;
        }
        reportUnknownKeys(ctx, raw, ["x", "y", "z"], label, at);
        if (![raw.x, raw.y, raw.z].every(isFiniteNumber)) ctx.diag("MODEL_STYLE_INVALID", `${label} requires finite x, y, and z.`, at);
        else target[key] = { x: raw.x, y: raw.y, z: raw.z };
      } else if (key === "ground") {
        if (!isRecord(raw)) {
          ctx.diag("MODEL_STYLE_INVALID", `${label} must be an object.`, at);
          continue;
        }
        reportUnknownKeys(ctx, raw, ["enabled", "opacity", "layers", "scale"], label, at);
        const ground: Record<string, unknown> = {};
        for (const [groundKey, groundValue] of Object.entries(raw)) {
          if (groundKey === "enabled") {
            if (typeof groundValue !== "boolean") ctx.diag("MODEL_STYLE_INVALID", `${label}.enabled must be boolean.`, at);
            else ground.enabled = groundValue;
          } else {
            if (!isFiniteNumber(groundValue)) ctx.diag("MODEL_STYLE_INVALID", `${label}.${groundKey} must be finite.`, at);
            else ground[groundKey] = groundValue;
          }
        }
        target.ground = ground;
      } else if (key === "backfaceCull" || key === "hiddenLines" || key === "silhouette") {
        if (typeof raw !== "boolean") ctx.diag("MODEL_STYLE_INVALID", `${label} must be boolean.`, at);
        else target[key] = raw;
      } else if (!isFiniteNumber(raw)) {
        ctx.diag("MODEL_STYLE_INVALID", `${label} must be finite.`, at);
      } else {
        target[key] = raw;
      }
    }
    out[group] = target;
  }
  return out as Model3DAdvancedSettings;
}

function parseModelStylePatch(
  ctx: AuthorThemeContext,
  input: Record<string, unknown>,
  where: string,
  mode: ValueMode,
  at: StyleLocation | undefined,
  allowAdvanced: boolean,
): Model3DStyleOptions {
  const allowed = allowAdvanced ? MODEL_STYLE_KEYS : MODEL_STYLE_KEYS.filter((key) => key !== "advanced");
  reportUnknownKeys(ctx, input, allowed, where, at);
  const out: Model3DStyleOptions = {};
  if (input.base !== undefined) out.base = input.base as Model3DStyleOptions["base"];
  for (const key of Object.keys(MODEL_ENUMS) as Array<keyof typeof MODEL_ENUMS>) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value !== "string" || !(MODEL_ENUMS[key] as readonly string[]).includes(value)) {
      ctx.diag("MODEL_STYLE_INVALID", `${where}.${key} must be one of ${MODEL_ENUMS[key].join(", ")}.`, at);
    } else {
      (out as Record<string, unknown>)[key] = value;
    }
  }
  if (input.palette !== undefined) {
    if (!Array.isArray(input.palette) || input.palette.length === 0) {
      ctx.diag("MODEL_STYLE_INVALID", `${where}.palette must be a non-empty color array.`, at);
    } else {
      const palette: HexColor[] = [];
      let valid = true;
      input.palette.forEach((color, index) => {
        const resolved = resolveColorIn(ctx, color, `${where}.palette[${index}]`, mode, at);
        if (resolved) palette.push(resolved as HexColor);
        else valid = false;
      });
      if (valid) out.palette = palette;
    }
  }
  if (input.advanced !== undefined && allowAdvanced) out.advanced = parseModelAdvanced(ctx, input.advanced, `${where}.advanced`, mode, at);
  return out;
}

function modelStyleRefName(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): string | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a model style from another theme.`, at);
      return undefined;
    }
    if (ref.group !== "modelStyles") {
      ctx.diag("MODEL_STYLE_INVALID", `${where} requires a model style reference.`, at);
      return undefined;
    }
    return ref.key;
  }
  if (typeof value === "string") return value;
  ctx.diag("MODEL_STYLE_INVALID", `${where} requires a same-theme model style reference.`, at);
  return undefined;
}

function namedModelStyleInput(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): Model3DStyleOptions | undefined {
  const name = modelStyleRefName(ctx, value, where, at);
  if (!name) return undefined;
  const style = ctx.modelStyleInputs.get(name);
  if (!style) {
    ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown model style ${JSON.stringify(name)}.`, at);
    return undefined;
  }
  return JSON.parse(JSON.stringify(style)) as Model3DStyleOptions;
}

function resolveModel3DStyleIn(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation, mode: ValueMode = "local"): ResolvedModel3DStyle | undefined {
  if (value === undefined) return cloneModel3DStyle(ctx.modelStyles.get("plain") ?? resolveModel3DStyle());
  const ref = refInfo(value);
  if (ref) {
    const name = modelStyleRefName(ctx, value, where, at);
    const style = name ? ctx.modelStyles.get(name) : undefined;
    if (!style) {
      if (name) ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown model style ${JSON.stringify(name)}.`, at);
      return undefined;
    }
    return cloneModel3DStyle(style);
  }
  if (!isRecord(value)) {
    ctx.diag("MODEL_STYLE_INVALID", `${where} must be a model style patch or reference.`, at);
    return undefined;
  }
  const patch = parseModelStylePatch(ctx, value, where, mode, at, false);
  let merged: Model3DStyleOptions = {};
  if (value.base !== undefined) merged = namedModelStyleInput(ctx, value.base, `${where}.base`, at) ?? {};
  merged = mergeModelStyleInputs(merged, patch);
  try {
    return resolveModel3DStyle(merged);
  } catch (error) {
    ctx.diag("MODEL_STYLE_INVALID", `${where} is invalid: ${error instanceof Error ? error.message : String(error)}`, at);
    return undefined;
  }
}

function materializeModelStyles(ctx: AuthorThemeContext, raw: Record<string, unknown>): void {
  if (raw.modelStyles !== undefined && !isRecord(raw.modelStyles)) ctx.diag("MODEL_STYLE_INVALID", "theme.modelStyles must be an object.");
  const config: Record<string, unknown> = {
    ...DEFAULT_THEME_PARTS.modelStyles,
    ...(isRecord(raw.modelStyles) ? raw.modelStyles : {}),
  };
  const resolveNamed = (name: string, stack: string[]): Model3DStyleOptions => {
    const cached = ctx.modelStyleInputs.get(name);
    if (cached) return JSON.parse(JSON.stringify(cached)) as Model3DStyleOptions;
    if (stack.includes(name)) {
      ctx.diag("MODEL_STYLE_INVALID", `theme.modelStyles.${name} contains a cyclic base reference.`);
      return {};
    }
    const value = config[name];
    if (!isRecord(value)) {
      ctx.diag("MODEL_STYLE_INVALID", `theme.modelStyles.${name} must be an object.`);
      return {};
    }
    const patch = parseModelStylePatch(ctx, value, `theme.modelStyles.${name}`, "theme", undefined, true);
    let merged: Model3DStyleOptions = {};
    if (value.base !== undefined) {
      const baseName = modelStyleRefName(ctx, value.base, `theme.modelStyles.${name}.base`);
      if (baseName) {
        if (!(baseName in config)) ctx.diag("THEME_UNKNOWN_ROLE", `theme.modelStyles.${name} references unknown model style ${JSON.stringify(baseName)}.`);
        else merged = resolveNamed(baseName, [...stack, name]);
      }
    }
    merged = mergeModelStyleInputs(merged, patch);
    ctx.modelStyleInputs.set(name, JSON.parse(JSON.stringify(merged)) as Model3DStyleOptions);
    return merged;
  };
  for (const name of Object.keys(config)) {
    if (!IDENTIFIER_RE.test(name)) {
      ctx.diag("MODEL_STYLE_INVALID", `theme.modelStyles.${name} is not a valid style name.`);
      continue;
    }
    const input = resolveNamed(name, []);
    try {
      ctx.modelStyles.set(name, resolveModel3DStyle(input));
    } catch (error) {
      ctx.diag("MODEL_STYLE_INVALID", `theme.modelStyles.${name} is invalid: ${error instanceof Error ? error.message : String(error)}`);
      ctx.modelStyles.set(name, resolveModel3DStyle());
    }
  }
}

function themeMaterializationBaseline(ctx: AuthorThemeContext): CompleteTypeStyle {
  return {
    font: ctx.theme.fontStacks.body ? "body" : "__baseline",
    size: 18,
    lineHeight: 1.4,
    color: ctx.theme.colors.default!.tokens.text,
    tracking: 0,
    italic: false,
    underline: false,
    fontWeight: 400,
    strike: false,
  };
}

export function materializeTheme(definition: ThemeDefinition, bag: Diagnostic[]): AuthorThemeContext {
  const diag: AuthorThemeContext["diag"] = (code, message, where = {}) => {
    bag.push(diagnostic("error", code, message, where));
  };
  if (!isRecord(definition) || definition.kind !== "theme") diag("THEME_INVALID", "Presentation.theme must be a theme definition.");
  const raw = (isRecord(definition) ? definition : {}) as Record<string, unknown>;
  const themeId = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : "default";
  const themeName = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Deck theme";
  reportUnknownKeys({ diag }, raw, THEME_ROOT_KEYS, "theme");

  const tokenValues: Record<string, string> = { ...DEFAULT_THEME_PARTS.colors };
  if (raw.colors !== undefined) {
    if (!isRecord(raw.colors)) diag("THEME_INVALID_COLOR", "theme.colors must be an object of #RRGGBB values.");
    else {
      for (const [key, value] of Object.entries(raw.colors)) {
        if (!IDENTIFIER_RE.test(key)) {
          diag("THEME_INVALID_COLOR", `theme.colors.${key} is not a valid token name.`);
          continue;
        }
        if (!isStrictHex6(value)) {
          diag("THEME_INVALID_COLOR", `theme.colors.${key} must be a strict #RRGGBB color.`);
          continue;
        }
        tokenValues[key] = normalizedHex(value);
      }
    }
  }
  const background = tokenValues.background!;
  const primary = tokenValues.primary!;
  const states = defaultStateColors(background);
  const tokens: ThemePalette = {
    ...tokenValues,
    background,
    surface: tokenValues.surface!,
    text: tokenValues.text!,
    muted: tokenValues.muted!,
    primary,
    onPrimary: tokenValues.onPrimary!,
    accent: tokenValues.accent ?? primary,
    onAccent: tokenValues.onAccent ?? deriveOnAccent(tokenValues.accent ?? primary),
    border: tokenValues.border!,
    positive: tokenValues.positive ?? states.positive,
    warning: tokenValues.warning ?? states.warning,
    danger: tokenValues.danger ?? states.danger,
    info: tokenValues.info ?? states.info,
  };
  for (const [key, value] of Object.entries(tokens)) tokenValues[key] = value;
  const scheme: ColorScheme = { tokens, data: NEUTRAL_CHART_DATA };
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
    shadows: Object.fromEntries(Object.entries(DEFAULT_THEME_PARTS.shadows).map(([name, value]) => [name, { ...value }])),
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

  const fontConfig: Record<string, unknown> = {
    ...DEFAULT_THEME_PARTS.fonts,
    ...(isRecord(raw.fonts) ? raw.fonts : {}),
  };
  if (raw.fonts !== undefined && !isRecord(raw.fonts)) diag("VALUE_INVALID", "theme.fonts must be an object of font definitions.");
  const fontFaces: Record<string, FontFaceDef> = {};
  const fontStacks: Theme["fontStacks"] = Object.create(null) as Theme["fontStacks"];
  for (const [name, value] of Object.entries(fontConfig)) {
    if (!IDENTIFIER_RE.test(name)) {
      diag("THEME_UNKNOWN_FONT", `Font role ${JSON.stringify(name)} is not a valid token name.`);
      continue;
    }
    if (typeof value === "string") {
      const meta = findBuiltinFontMeta(value);
      if (!meta) {
        diag("THEME_UNKNOWN_FONT", `theme.fonts.${name} references unknown library font ${JSON.stringify(value)}.`);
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
      }
    } else {
      diag("THEME_UNKNOWN_FONT", `theme.fonts.${name} must be an exact library family name or { file } descriptor.`);
    }
  }
  const baselineMeta = findBuiltinFontMeta("MiSans")!;
  const baselineId = `lib.${baselineMeta.file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
  fontFaces[baselineId] ??= { id: baselineId, family: baselineMeta.family, weight: baselineMeta.weight, style: baselineMeta.italic ? "italic" : "normal", format: builtinFontFormat(baselineMeta), source: `builtin:${baselineMeta.file}`, embed: true };
  fontStacks.__baseline = { latin: baselineId, cjk: baselineId };
  theme.fontFaces = fontFaces;
  theme.fontStacks = fontStacks;

  for (const [rawKey, storeKey] of [["spacing", "space"], ["radii", "radius"], ["strokeWidths", "stroke"]] as const) {
    const bucket = raw[rawKey];
    if (bucket === undefined) continue;
    if (!isRecord(bucket)) {
      diag("VALUE_INVALID", `theme.${rawKey} must be an object of non-negative finite numbers.`);
      continue;
    }
    for (const [key, value] of Object.entries(bucket)) {
      if (!IDENTIFIER_RE.test(key)) {
        diag("VALUE_INVALID", `theme.${rawKey}.${key} is not a valid token name.`);
        continue;
      }
      if (!isFiniteNumber(value) || value < 0) {
        diag("VALUE_INVALID", `theme.${rawKey}.${key} must be a non-negative finite number.`);
        continue;
      }
      theme[storeKey][key] = value;
    }
  }

  theme.type.__baseline = neutralBaseline();
  theme.type.__tableHeaderBaseline = { ...neutralBaseline(), color: "#ffffff" };

  const ctx: AuthorThemeContext = {
    theme,
    definition: { ...(definition as ThemeDefinition), id: themeId } as ThemeDefinition,
    textStyles: new Map(),
    shapeStyles: new Map(),
    tableStyles: new Map(),
    chartStyles: new Map(),
    modelStyles: new Map(),
    modelStyleInputs: new Map(),
    diag,
    resolveColor: (value, where, mode, at) => resolveColorIn(ctx, value, where, mode, at),
    resolveFontStack: (value, where, mode, at) => resolveFontStackIn(ctx, value, where, mode, at),
    resolveNumber: (value, bucket, where, mode, at) => resolveNumberIn(ctx, value, bucket, where, mode, at),
    resolveInsets: (value, where, mode, at) => resolveInsetsIn(ctx, value, where, mode, at),
    normalizeFill: (value, where, mode, at) => normalizeFillIn(ctx, value, where, mode, at),
    normalizeStroke: (value, where, mode, at) => normalizeStrokeIn(ctx, value, where, mode, at),
    normalizeShadow: (value, where, mode, at) => normalizeShadowIn(ctx, value, where, mode, at),
    resolveTextStyle: (value, where, at, mode) => resolveTextStyleIn(ctx, value, where, at, mode),
    registerRole: (def) => registerRoleIn(ctx, def),
    resolveShapeStyle: (value, where, at, mode) => resolveShapeStyleIn(ctx, value, where, at, mode),
    resolveTableStyle: (value, where, at, mode) => resolveTableStyleIn(ctx, value, where, at, mode),
    resolveChartStyle: (value, where, at, mode) => resolveChartStyleIn(ctx, value, where, at, mode),
    resolveModel3DStyle: (value, where, at, mode) => resolveModel3DStyleIn(ctx, value, where, at, mode),
  };

  if (raw.shadows !== undefined) {
    if (!isRecord(raw.shadows)) diag("VALUE_INVALID", "theme.shadows must be an object of shadow definitions.");
    else {
      for (const [name, value] of Object.entries(raw.shadows)) {
        if (!IDENTIFIER_RE.test(name)) {
          diag("VALUE_INVALID", `theme.shadows.${name} is not a valid token name.`);
          continue;
        }
        const shadow = normalizeShadowIn(ctx, value, `theme.shadows.${name}`, "theme");
        if (shadow) theme.shadows[name] = shadow;
      }
    }
  }

  const textConfig: Record<string, unknown> = { ...DEFAULT_THEME_PARTS.textStyles, ...(isRecord(raw.textStyles) ? raw.textStyles : {}) };
  if (raw.textStyles !== undefined && !isRecord(raw.textStyles)) diag("VALUE_INVALID", "theme.textStyles must be an object of text styles.");
  for (const [name, value] of Object.entries(textConfig)) {
    if (!IDENTIFIER_RE.test(name)) {
      diag("THEME_INVALID", `theme.textStyles.${name} is not a valid role name.`);
      continue;
    }
    const patch = resolveTextStyleIn(ctx, value, `theme.textStyles.${name}`, undefined, "theme") ?? {};
    const role = applyRolePatch(themeMaterializationBaseline(ctx), patch);
    theme.type[name] = role;
    ctx.textStyles.set(name, role);
  }

  const shapeConfig: Record<string, unknown> = { ...DEFAULT_THEME_PARTS.shapeStyles, ...(isRecord(raw.shapeStyles) ? raw.shapeStyles : {}) };
  if (raw.shapeStyles !== undefined && !isRecord(raw.shapeStyles)) diag("VALUE_INVALID", "theme.shapeStyles must be an object of shape styles.");
  for (const [name, value] of Object.entries(shapeConfig)) {
    if (!IDENTIFIER_RE.test(name)) {
      diag("THEME_INVALID", `theme.shapeStyles.${name} is not a valid style name.`);
      continue;
    }
    const style = resolveShapeStyleIn(ctx, value, `theme.shapeStyles.${name}`, undefined, "theme") ?? {};
    ctx.shapeStyles.set(name, style);
  }

  const tableConfig: Record<string, unknown> = { ...DEFAULT_THEME_PARTS.tableStyles, ...(isRecord(raw.tableStyles) ? raw.tableStyles : {}) };
  if (raw.tableStyles !== undefined && !isRecord(raw.tableStyles)) diag("VALUE_INVALID", "theme.tableStyles must be an object of table styles.");
  for (const [name, value] of Object.entries(tableConfig)) {
    if (!IDENTIFIER_RE.test(name)) {
      diag("THEME_INVALID", `theme.tableStyles.${name} is not a valid style name.`);
      continue;
    }
    ctx.tableStyles.set(name, resolveTableStyleIn(ctx, value, `theme.tableStyles.${name}`, undefined, "theme") ?? neutralTableStyle());
  }

  const chartConfig: Record<string, unknown> = { ...DEFAULT_THEME_PARTS.chartStyles, ...(isRecord(raw.chartStyles) ? raw.chartStyles : {}) };
  if (raw.chartStyles !== undefined && !isRecord(raw.chartStyles)) diag("VALUE_INVALID", "theme.chartStyles must be an object of chart styles.");
  for (const [name, value] of Object.entries(chartConfig)) {
    if (!IDENTIFIER_RE.test(name)) {
      diag("THEME_INVALID", `theme.chartStyles.${name} is not a valid style name.`);
      continue;
    }
    ctx.chartStyles.set(name, resolveChartStyleIn(ctx, value, `theme.chartStyles.${name}`, undefined, "theme") ?? { fontStack: "__baseline", roles: chartBaselineRoles(), gridColor: "#d5cdbd" });
  }

  materializeModelStyles(ctx, raw);
  return ctx;
}
