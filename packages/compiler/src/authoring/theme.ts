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
  type Theme,
  type ThemeDataColors,
  type ThemePalette,
  type TypeStyleDef,
} from "@faslide/core";
import type { ShadowSpec, StrokeValue, TextStyle, TextStyleRef, Theme as PublicTheme } from "@faslide/sdk";
import { COLOR_REF_HEX, DEFAULT_THEME_PARTS, THEME_DEFINITION } from "@faslide/sdk/theme-defaults";
import { shortHash } from "../hash";

const STYLE_TAG = "__type";
const COLOR_NAME_RE = /^[A-Za-z][A-Za-z0-9_-]*$/;
const REQUIRED_COLOR_TOKENS = ["background", "surface", "text", "muted", "primary", "onPrimary", "border"] as const;
/** Unthemed charts use neutral palettes; author-specific colors come from referenced chart styles. */
const NEUTRAL_CHART_DATA: ThemeDataColors = {
  categorical: ["#2456d6", "#b4532a", "#1f6b4f", "#5b6d9e", "#8a5d8c", "#3f7e8c"],
  sequential: ["#eef3fa", "#c7d8ea", "#95b8da", "#5b90c4", "#2456d6"],
  diverging: {
    negative: ["#f6e4df", "#e6b5a8", "#cc7760", "#b4532a"],
    neutral: "#f2f2f2",
    positive: ["#dcece5", "#a8d1c1", "#5ea68a", "#1f6b4f"],
  },
};

type StyleLocation = { pageId?: string; nodeId?: string };
type NormalizedSurfaceStyle = {
  fill?: PaintDef | null;
  stroke?: ResolvedStroke | null;
  shadow?: ShadowTokenDef | null;
  radius?: number;
  padding?: Insets;
};
type NormalizedTableStyle = {
  headerFill?: PaintDef | null;
  bodyFill?: PaintDef | null;
  stripeFill?: PaintDef | null;
  headerStyleKey?: string;
  bodyStyleKey?: string;
  headerColor?: string;
  bodyColor?: string;
  borderColor?: string;
  borderWidth?: number;
  paddingX?: number;
  paddingY?: number;
  stripeRows?: boolean;
};
type NormalizedChartStyle = {
  categorical?: string[];
  sequential?: string[];
  diverging?: string[];
  font?: string;
  titleStyleKey?: string;
  labelStyleKey?: string;
  axisStyleKey?: string;
  legendStyleKey?: string;
  titleSize?: number;
  labelSize?: number;
  axisSize?: number;
  legendSize?: number;
  titleColor?: string;
  labelColor?: string;
  axisColor?: string;
  legendColor?: string;
  gridColor?: string;
};

export interface AuthorThemeContext {
  theme: Theme;
  publicTheme: PublicTheme;
  tokenValues: Record<string, string>;
  diag(code: string, message: string, where?: StyleLocation & { details?: Record<string, unknown> }): void;
  resolveColor(value: unknown, where: string, at?: StyleLocation): string | undefined;
  resolveFontName(value: unknown, where: string, at?: StyleLocation): string | undefined;
  resolveThemeFontName(value: unknown, where: string, at?: StyleLocation): string | undefined;
  resolveNumber(value: unknown, bucket: "spacing" | "radius" | "strokeWidth", where: string, at?: StyleLocation): number | undefined;
  resolveInsets(value: unknown, where: string, at?: StyleLocation): Insets | undefined;
  resolveShadow(value: unknown, where: string, at?: StyleLocation): ShadowTokenDef | null | undefined;
  resolveStroke(value: unknown, where: string, at?: StyleLocation): ResolvedStroke | null | undefined;
  resolveSurfaceStyle(value: unknown, where: string, at?: StyleLocation): NormalizedSurfaceStyle | undefined;
  resolveTableStyle(value: unknown, where: string, at?: StyleLocation): NormalizedTableStyle | undefined;
  resolveChartStyle(value: unknown, where: string, at?: StyleLocation): NormalizedChartStyle | undefined;
  normalizePaint(value: unknown, where: string, at?: StyleLocation): PaintDef | null | undefined;
  registerTextStyle(value: TextStyle | TextStyleRef | string, overrides: Record<string, unknown> | undefined, where: string, at?: StyleLocation): string | undefined;
}

function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function fontFaceId(prefix: string, raw: string): string {
  return `${prefix}.${raw.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

function themeRoleName(fontStacks: Theme["fontStacks"], fontFaces: Record<string, FontFaceDef>, value: unknown): string | undefined {
  if (typeof value !== "string" || !Object.prototype.hasOwnProperty.call(fontStacks, value)) return undefined;
  const stack = fontStacks[value];
  return stack && fontFaces[stack.latin] ? value : undefined;
}

export function materializeTheme(publicTheme: PublicTheme, bag: Diagnostic[]): AuthorThemeContext {
  const raw = (((publicTheme as unknown as Record<symbol, unknown>)[THEME_DEFINITION] as Record<string, any> | undefined) ?? { colors: {} });
  const themeName = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Deck theme";
  const rawColors = isRecord(raw.colors) ? raw.colors : {};
  const tokenValues: Record<string, string> = {};
  const diag: AuthorThemeContext["diag"] = (code, message, where = {}) => {
    bag.push(diagnostic("error", code, message, where));
  };

  // Validate author-facing colors, including arbitrary custom keys.
  for (const [key, value] of Object.entries(rawColors)) {
    if (!COLOR_NAME_RE.test(key)) {
      diag("THEME_INVALID_COLOR", `colors.${key} 不是合法的 token 名称`);
      continue;
    }
    if (!isStrictHex6(value)) {
      diag("THEME_INVALID_COLOR", `colors.${key} 必须是严格的 #RRGGBB 六位十六进制颜色，收到 ${JSON.stringify(value)}`);
      continue;
    }
    tokenValues[key] = String(value).toLowerCase();
  }
  const palettes = isRecord(raw.chartPalettes) ? raw.chartPalettes : {};
  for (const kind of ["categorical", "sequential", "diverging"] as const) {
    const list = palettes[kind];
    if (list === undefined) continue;
    if (!Array.isArray(list) || list.length === 0) {
      diag("THEME_INVALID_COLOR", `chartPalettes.${kind} 必须是非空颜色数组`);
      continue;
    }
    for (let i = 0; i < list.length; i++) {
      if (!isStrictHex6(list[i])) diag("THEME_INVALID_COLOR", `chartPalettes.${kind}[${i}] 必须是 #RRGGBB`);
    }
  }

  // Fill neutral defaults, derive accent/state colors, and expose bare token names to theme styles.
  for (const key of REQUIRED_COLOR_TOKENS) {
    if (!tokenValues[key]) diag("THEME_INVALID_COLOR", `colors.${key} is required (expected #RRGGBB)`);
  }
  const colorDefaults = DEFAULT_THEME_PARTS.colors;
  const background = tokenValues.background ?? colorDefaults.background;
  const primary = tokenValues.primary ?? colorDefaults.primary;
  const accent = tokenValues.accent ?? primary;
  const states = defaultStateColors(background);
  const tokens: ThemePalette = {
    background,
    surface: tokenValues.surface ?? colorDefaults.surface,
    text: tokenValues.text ?? colorDefaults.text,
    muted: tokenValues.muted ?? colorDefaults.muted,
    primary,
    onPrimary: tokenValues.onPrimary ?? colorDefaults.onPrimary,
    accent,
    onAccent: tokenValues.onAccent ?? deriveOnAccent(accent),
    border: tokenValues.border ?? colorDefaults.border,
    positive: tokenValues.positive ?? states.positive,
    warning: tokenValues.warning ?? states.warning,
    danger: tokenValues.danger ?? states.danger,
    info: tokenValues.info ?? states.info,
  };
  Object.assign(tokenValues, tokens);
  const scheme: ColorScheme = { tokens, data: NEUTRAL_CHART_DATA };
  const theme: Theme = {
    name: themeName,
    colors: { default: scheme },
    defaultScheme: "default",
    fontFaces: {},
    fontStacks: {},
    type: {},
    marks: {},
    space: {},
    radius: {},
    stroke: {},
    shadows: {},
    data: {
      chart: { fontStack: "__baseline", titleSize: 20, labelSize: 13, axisSize: 12, legendSize: 13, titleColor: "#17272b", labelColor: "#17272b", axisColor: "#52606a", gridColor: "#d5cdbd" },
      table: { headerBackground: "#2456d6", headerColor: "#ffffff", cellBackground: "#ffffff", stripeBackground: "#f6f7f9", borderColor: "#d5cdbd", borderWidth: 1, paddingX: 14, paddingY: 10, bodyRole: "__baseline", headerRole: "__tableHeaderBaseline" },
    },
  };

  // Fonts: defaults plus theme overrides/custom names.
  const fontConfig: Record<string, unknown> = { ...DEFAULT_THEME_PARTS.fonts, ...(isRecord(raw.fonts) ? raw.fonts : {}) };
  const fontFaces: Record<string, FontFaceDef> = {};
  const fontStacks: Theme["fontStacks"] = {};
  const fontEntries = Object.entries(fontConfig);
  for (const [name, value] of fontEntries) {
    if (!COLOR_NAME_RE.test(name)) {
      diag("THEME_UNKNOWN_FONT", `Font role "${name}" is not a valid token name. Use ASCII letters, digits, "_" or "-", starting with a letter.`);
      continue;
    }
    if (typeof value === "string") {
      const meta = findBuiltinFontMeta(value);
      if (!meta) {
        diag(
          "THEME_UNKNOWN_FONT",
          `fonts.${name} references unknown library font ${JSON.stringify(value)}. Use an exact family name from "faslide fonts list", or provide { file: "assets/fonts/name.ttf" } for a project-local font.`,
        );
        continue;
      }
      const id = fontFaceId("lib", meta.file);
      fontFaces[id] ??= { id, family: meta.family, weight: meta.weight, style: meta.italic ? "italic" : "normal", format: builtinFontFormat(meta), source: `builtin:${meta.file}`, embed: true };
      fontStacks[name] = { latin: id, cjk: id };
    } else if (isRecord(value) && typeof value.file === "string" && value.file.trim() && Object.keys(value).every((key) => key === "file")) {
      const file = value.file.trim();
      const lower = file.toLowerCase();
      if (!lower.endsWith(".ttf") && !lower.endsWith(".otf")) {
        diag("THEME_UNKNOWN_FONT", `fonts.${name}.file must be a .ttf or .otf font file.`);
        continue;
      }
      if (file.startsWith("/") || /^[A-Za-z]:[\\/]/.test(file) || file.split(/[\\/]/).includes("..")) {
        diag("ASSET_UNSUPPORTED", `fonts.${name}.file must be a relative path inside the project.`);
        continue;
      }
      const id = fontFaceId(`custom.${name}`, file);
      fontFaces[id] ??= {
        id, family: file.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, ""),
        weight: 400, style: "normal", format: lower.endsWith(".otf") ? "otf" : "ttf", source: file, embed: true,
      };
      fontStacks[name] = { latin: id, cjk: id };
    } else {
      diag(
        "THEME_UNKNOWN_FONT",
        `fonts.${name} must be an exact library family name from "faslide fonts list" or { file: "assets/fonts/name.ttf" } for a project-local font.`,
      );
    }
  }
  if (Object.keys(fontStacks).length === 0) {
    for (const [name, value] of Object.entries(DEFAULT_THEME_PARTS.fonts)) {
      const meta = findBuiltinFontMeta(value);
      if (!meta) continue;
      const id = fontFaceId("lib", meta.file);
      fontFaces[id] ??= { id, family: meta.family, weight: meta.weight, style: meta.italic ? "italic" : "normal", format: builtinFontFormat(meta), source: `builtin:${meta.file}`, embed: true };
      fontStacks[name] = { latin: id, cjk: id };
    }
  }
  theme.fontFaces = fontFaces;
  theme.fontStacks = fontStacks;
  // Fixed neutral baseline used when authors/components do not reference a theme style.
  const baselineMeta = findBuiltinFontMeta("MiSans")!;
  const baselineFace = fontFaceId("lib", baselineMeta.file);
  theme.fontFaces[baselineFace] ??= {
    id: baselineFace, family: baselineMeta.family, weight: baselineMeta.weight,
    style: baselineMeta.italic ? "italic" : "normal", format: builtinFontFormat(baselineMeta),
    source: `builtin:${baselineMeta.file}`, embed: true,
  };
  theme.fontStacks.__baseline = { latin: baselineFace, cjk: baselineFace };

  // Simple numeric/shadow foundation tokens.
  theme.space = { ...DEFAULT_THEME_PARTS.spacing, ...(isRecord(raw.spacing) ? raw.spacing : {}) };
  theme.radius = { ...DEFAULT_THEME_PARTS.radii, ...(isRecord(raw.radii) ? raw.radii : {}) };
  theme.stroke = { ...DEFAULT_THEME_PARTS.strokeWidths, ...(isRecord(raw.strokeWidths) ? raw.strokeWidths : {}) };
  theme.shadows = { ...DEFAULT_THEME_PARTS.shadows };
  for (const [name, def] of Object.entries({ ...(isRecord(raw.shadows) ? raw.shadows : {}) })) {
    if (!isRecord(def) || typeof def.blur !== "number" || !Number.isFinite(def.blur)) {
      diag("THEME_INVALID", `shadows.${name} 需要有限 blur`);
      continue;
    }
    const color = typeof def.color === "string" && isStrictHex6(def.color) ? def.color.toLowerCase() : undefined;
    if (!color) {
      diag("THEME_INVALID_COLOR", `shadows.${name}.color 必须是 #RRGGBB`);
      continue;
    }
    theme.shadows[name] = { color, blur: def.blur, offsetX: Number.isFinite(def.offsetX) ? def.offsetX : 0, offsetY: Number.isFinite(def.offsetY) ? def.offsetY : 0, ...(def.opacity !== undefined ? { opacity: def.opacity } : {}) };
  }

  const surfaceStyles = new Map<string, NormalizedSurfaceStyle>();
  const tableStyles = new Map<string, NormalizedTableStyle>();
  const chartStyles = new Map<string, NormalizedChartStyle>();
  const ctx: AuthorThemeContext = {
    theme,
    publicTheme,
    tokenValues,
    diag,
    normalizePaint,
    resolveColor(value, where, at = {}) {
      if (typeof value === "string") {
        if (!isStrictHex6(value)) {
          // Theme definitions and defaults may refer to token keys by bare name.
          if (tokenValues[value]) return tokenValues[value];
          diag("THEME_INVALID_COLOR", `${where} 必须是 #RRGGBB 或主题颜色引用，收到 ${JSON.stringify(value)}`, at);
          return undefined;
        }
        return value.toLowerCase();
      }
      if (isRecord(value) && value.kind === "color") {
        if (value.theme !== publicTheme) {
          diag("THEME_REFERENCE_FOREIGN", `${where} 引用了其他主题的颜色`, at);
          return undefined;
        }
        const embedded = (value as Record<symbol, unknown>)[COLOR_REF_HEX];
        if (typeof embedded === "string") {
          if (!isStrictHex6(embedded)) { diag("THEME_INVALID_COLOR", `${where} 的主题色板值不是 #RRGGBB`, at); return undefined; }
          return embedded.toLowerCase();
        }
        if (typeof value.name === "string" && tokenValues[value.name]) return tokenValues[value.name];
        diag("THEME_UNKNOWN_ROLE", `${where} 引用了主题中不存在的颜色 ${String(value.name)}`, at);
        return undefined;
      }
      diag("THEME_INVALID_COLOR", `${where} 必须是 #RRGGBB 或主题颜色引用`, at);
      return undefined;
    },
    resolveFontName(value, where, at = {}) {
      if (isRecord(value) && value.kind === "font") {
        if (value.theme !== publicTheme) { diag("THEME_REFERENCE_FOREIGN", `${where} 引用了其他主题的字体`, at); return undefined; }
        if (Object.prototype.hasOwnProperty.call(fontStacks, value.name) && fontFaces[fontStacks[value.name]!.latin]) return value.name;
      }
      diag(
        "THEME_UNKNOWN_FONT",
        `${where} must reference a font role returned by the same theme, such as theme.fonts.body. Font names written as raw strings are not accepted outside defineTheme.`,
        at,
      );
      return undefined;
    },
    resolveThemeFontName(value, where, at = {}) {
      const role = themeRoleName(fontStacks, fontFaces, value);
      if (role) return role;
      return ctx.resolveFontName(value, where, at);
    },
    resolveNumber(value, bucket, where, at = {}) {
      if (typeof value === "number") {
        if (!Number.isFinite(value)) { diag("THEME_INVALID", `${where} 必须是有限数字`, at); return undefined; }
        return value;
      }
      if (typeof value === "string") {
        const store = bucket === "radius" ? theme.radius : bucket === "strokeWidth" ? theme.stroke : theme.space;
        if (typeof store[value] === "number" && Number.isFinite(store[value])) return store[value];
      }
      const kind = bucket === "radius" ? "radius" : bucket === "strokeWidth" ? "strokeWidth" : "spacing";
      if (isRecord(value) && value.kind === kind && value.theme === publicTheme && typeof value.name === "string") {
        const store = bucket === "radius" ? theme.radius : bucket === "strokeWidth" ? theme.stroke : theme.space;
        const resolved = store[value.name];
        if (typeof resolved === "number" && Number.isFinite(resolved)) return resolved;
        diag("THEME_UNKNOWN_ROLE", `${where} 引用了不存在的 ${bucket} token ${value.name}`, at);
        return undefined;
      }
      if (isRecord(value) && value.theme && value.theme !== publicTheme) {
        diag("THEME_REFERENCE_FOREIGN", `${where} 引用了其他主题的 ${bucket} token`, at);
        return undefined;
      }
      diag("THEME_INVALID", `${where} 必须是数字或主题 ${bucket} 引用`, at);
      return undefined;
    },
    resolveInsets(value, where, at = {}) {
      if (value === undefined) return undefined;
      if (typeof value === "number" || (isRecord(value) && value.kind === "spacing")) {
        const n = ctx.resolveNumber(value, "spacing", where, at);
        return n === undefined ? undefined : { top: n, right: n, bottom: n, left: n };
      }
      if (isRecord(value) && "all" in value && value.all) {
        const n = ctx.resolveNumber(value.all, "spacing", `${where}.all`, at);
        return n === undefined ? undefined : { top: n, right: n, bottom: n, left: n };
      }
      if (isRecord(value)) {
        const out = { top: 0, right: 0, bottom: 0, left: 0 };
        for (const side of ["top", "right", "bottom", "left"] as const) {
          if (value[side] === undefined) continue;
          const n = ctx.resolveNumber(value[side], "spacing", `${where}.${side}`, at);
          if (n === undefined) return undefined;
          out[side] = n;
        }
        return out;
      }
      diag("THEME_INVALID", `${where} 不是合法内边距`, at);
      return undefined;
    },
    resolveShadow(value, where, at = {}) {
      if (value === undefined) return undefined;
      if (value === null) return null;
      if (typeof value === "string") {
        const found = theme.shadows[value];
        if (found) return { ...found };
        diag("THEME_UNKNOWN_SHADOW", `${where} 引用了未知阴影 ${value}`, at);
        return undefined;
      }
      if (isRecord(value) && value.kind === "shadow" && value.theme === publicTheme) {
        const found = theme.shadows[value.name];
        if (found) return { ...found };
        diag("THEME_UNKNOWN_SHADOW", `${where} 引用了未知阴影 ${String(value.name)}`, at);
        return undefined;
      }
      if (isRecord(value) && value[STYLE_TAG] === "shadow") {
        const color = ctx.resolveColor((value as ShadowSpec).color, `${where}.color`, at);
        if (!color) return undefined;
        return { color, blur: Number((value as ShadowSpec).blur), offsetX: Number((value as ShadowSpec).offsetX ?? 0), offsetY: Number((value as ShadowSpec).offsetY ?? 0), ...((value as ShadowSpec).opacity !== undefined ? { opacity: (value as ShadowSpec).opacity } : {}) };
      }
      if (isRecord(value) && value.theme && value.theme !== publicTheme) {
        diag("THEME_REFERENCE_FOREIGN", `${where} 引用了其他主题的阴影`, at);
        return undefined;
      }
      diag("THEME_UNKNOWN_SHADOW", `${where} 不是合法阴影`, at);
      return undefined;
    },
    resolveStroke(value, where, at = {}) {
      if (value === undefined) return undefined;
      if (value === null) return null;
      if (typeof value === "string") {
        const color = ctx.resolveColor(value, `${where}.color`, at);
        return color ? { color, width: 1, dash: "solid" } : undefined;
      }
      if (!isRecord(value) || (value[STYLE_TAG] !== "stroke" && (value[STYLE_TAG] !== undefined || value.kind !== undefined))) {
        diag("THEME_INVALID", `${where} 需要使用 stroke(...) 或 null`, at);
        return undefined;
      }
      // Theme/local surface styles also accept the public plain descriptor `{ color?, width?, dash? }`.
      const s = value as Partial<StrokeValue>;
      const color = ctx.resolveColor(s.color ?? "border", `${where}.color`, at);
      if (!color) return undefined;
      const width = ctx.resolveNumber(s.width ?? 1, "strokeWidth", `${where}.width`, at);
      if (width === undefined || width < 0) { if (width !== undefined) diag("THEME_INVALID", `${where}.width 不能为负`, at); return undefined; }
      return { color, width, dash: s.dash ?? "solid", ...(s.opacity !== undefined ? { opacity: s.opacity } : {}), ...(s.startArrow && s.startArrow !== "none" ? { startArrow: s.startArrow } : {}), ...(s.endArrow && s.endArrow !== "none" ? { endArrow: s.endArrow } : {}) };
    },
    resolveSurfaceStyle(value, where, at = {}) {
      if (!isRecord(value)) { diag("THEME_INVALID", `${where} 不是表面样式`, at); return undefined; }
      if (value.kind === "surfaceStyle") {
        if (value.theme !== publicTheme) { diag("THEME_REFERENCE_FOREIGN", `${where} 引用了其他主题的样式`, at); return undefined; }
        const found = surfaceStyles.get(value.name);
        if (!found) { diag("THEME_UNKNOWN_ROLE", `${where} 引用了不存在的表面样式 ${value.name}`, at); return undefined; }
        return { ...found };
      }
      if (value[STYLE_TAG] !== "surfaceStyle") { diag("THEME_INVALID", `${where} 不是表面样式`, at); return undefined; }
      const def: NormalizedSurfaceStyle = {};
      if (value.fill !== undefined) { const fill = normalizePaint(value.fill, `${where}.fill`, at); if (fill !== undefined) def.fill = fill; }
      if (value.stroke !== undefined) { const s = ctx.resolveStroke(value.stroke, `${where}.stroke`, at); if (s !== undefined) def.stroke = s; }
      if (value.shadow !== undefined) { const sh = ctx.resolveShadow(value.shadow, `${where}.shadow`, at); if (sh !== undefined) def.shadow = sh; }
      if (value.radius !== undefined) { const r = ctx.resolveNumber(value.radius, "radius", `${where}.radius`, at); if (r !== undefined) def.radius = Math.max(0, r); }
      if (value.padding !== undefined) { const p = ctx.resolveInsets(value.padding, `${where}.padding`, at); if (p) def.padding = p; }
      return def;
    },
    resolveTableStyle(value, where, at = {}) {
      if (!isRecord(value)) { diag("THEME_INVALID", `${where} 不是表格样式`, at); return undefined; }
      if (value.kind === "tableStyle") {
        if (value.theme !== publicTheme) { diag("THEME_REFERENCE_FOREIGN", `${where} 引用了其他主题的表格样式`, at); return undefined; }
        const found = tableStyles.get(value.name);
        if (!found) { diag("THEME_UNKNOWN_ROLE", `${where} 引用了不存在的表格样式 ${value.name}`, at); return undefined; }
        return { ...found };
      }
      const rawStyle = { ...value };
      delete rawStyle[STYLE_TAG];
      return normalizeTableStyle(ctx, rawStyle, where);
    },
    resolveChartStyle(value, where, at = {}) {
      if (!isRecord(value)) { diag("THEME_INVALID", `${where} 不是图表样式`, at); return undefined; }
      if (value.kind === "chartStyle") {
        if (value.theme !== publicTheme) { diag("THEME_REFERENCE_FOREIGN", `${where} 引用了其他主题的图表样式`, at); return undefined; }
        const found = chartStyles.get(value.name);
        if (!found) { diag("THEME_UNKNOWN_ROLE", `${where} 引用了不存在的图表样式 ${value.name}`, at); return undefined; }
        return { ...found };
      }
      if (value[STYLE_TAG] !== "chartStyle") { diag("THEME_INVALID", `${where} 不是图表样式`, at); return undefined; }
      // Local chart styles carry public values (hex/ColorRef palette entries, color handles, text-style
      // handles). Materialize them through the same normalizer as theme.chartStyles so callers never
      // see raw handles in the resolved chart palette or typography.
      const rawStyle = { ...value };
      delete rawStyle[STYLE_TAG];
      return normalizeChartStyle(ctx, rawStyle, where);
    },
    registerTextStyle(value, overrides, where, at = {}) {
      // Returns an internal type key; spans use registerTextMark below when no role is needed.
      return registerTextStyleInternal(ctx, value, overrides, where, at);
    },
  };

  function normalizePaint(value: unknown, where: string, at?: StyleLocation): PaintDef | null | undefined {
    if (value === null || typeof value === "string" || (isRecord(value) && value.kind === "color")) {
      if (value === null) return null;
      const color = ctx.resolveColor(value, where, at);
      return color ? { kind: "solid", color } : undefined;
    }
    if (isRecord(value) && value[STYLE_TAG] === "solid") {
      const color = ctx.resolveColor(value.color, `${where}.color`, at);
      return color ? { kind: "solid", color, ...(typeof value.opacity === "number" ? { opacity: value.opacity } : {}) } : undefined;
    }
    if (isRecord(value) && value[STYLE_TAG] === "linearGradient") {
      if (!Array.isArray(value.stops) || value.stops.length < 2) { diag("THEME_INVALID", `${where} 渐变至少需要两个色标`, at); return undefined; }
      const stops: Array<{ position: number; color: string; opacity?: number }> = [];
      for (let i = 0; i < value.stops.length; i++) {
        const stop: unknown = value.stops[i];
        if (!isRecord(stop)) { diag("THEME_INVALID", `${where}.stops[${i}] 必须是色标对象`, at); return undefined; }
        const color = ctx.resolveColor(stop.color, `${where}.stops[${i}].color`, at);
        if (!color) return undefined;
        if (typeof stop.position !== "number" || !Number.isFinite(stop.position) || stop.position < 0 || stop.position > 1) { diag("THEME_INVALID", `${where}.stops[${i}].position 必须在 0–1`, at); return undefined; }
        stops.push({ position: stop.position, color, ...(typeof stop.opacity === "number" ? { opacity: stop.opacity } : {}) });
      }
      return { kind: "linearGradient", angle: Number(value.angle), stops };
    }
    if (isRecord(value) && value[STYLE_TAG] === undefined && value.kind === undefined && ("color" in value || "opacity" in value)) {
      // SurfaceStyleInput.fill permits a plain `{ color?, opacity? }` solid descriptor.
      const color = ctx.resolveColor(value.color ?? "surface", `${where}.color`, at);
      return color ? { kind: "solid", color, ...(typeof value.opacity === "number" ? { opacity: value.opacity } : {}) } : undefined;
    }
    diag("THEME_INVALID", `${where} 不是合法填充`, at);
    return undefined;
  }

  // Materialize default + configured text styles.
  const defaultTextStyles: Record<string, unknown> = { ...DEFAULT_THEME_PARTS.textStyles };
  const styleConfig: Record<string, unknown> = { ...defaultTextStyles, ...(isRecord(raw.textStyles) ? raw.textStyles : {}) };
  theme.type = {};
  theme.type.__baseline = { font: "__baseline", size: 18, color: "#111827", lineHeight: 1.4 };
  theme.marks = {};
  for (const [name, input] of Object.entries(styleConfig)) {
    if (!isRecord(input)) { diag("THEME_INVALID", `textStyles.${name} 必须是对象`); continue; }
    const type = normalizeTypeStyle(ctx, input, `textStyles.${name}`);
    if (type) theme.type[name] = type;
  }
  for (const required of ["display", "h1", "h2", "h3", "eyebrow", "lead", "body", "small", "caption", "metric", "tableHeader", "tableBody"]) {
    if (!theme.type[required]) {
      const input = defaultTextStyles[required];
      const type = input ? normalizeTypeStyle(ctx, input, `textStyles.${required}`) : normalizeTypeStyle(ctx, {}, `textStyles.${required}`);
      if (type) theme.type[required] = type;
    }
  }

  // Materialize surface styles into a lookup registry.
  const surfaceConfig: Record<string, unknown> = { ...DEFAULT_THEME_PARTS.surfaceStyles, ...(isRecord(raw.surfaceStyles) ? raw.surfaceStyles : {}) };
  surfaceStyles.set("plain", {});
  for (const [name, input] of Object.entries(surfaceConfig)) {
    if (!isRecord(input)) { diag("THEME_INVALID", `surfaceStyles.${name} 必须是对象`); continue; }
    const def: NormalizedSurfaceStyle = {};
    if (input.fill !== undefined) { const p = normalizePaint(input.fill, `surfaceStyles.${name}.fill`); if (p !== undefined) def.fill = p; }
    if (input.stroke !== undefined) { const s = ctx.resolveStroke(input.stroke, `surfaceStyles.${name}.stroke`); if (s !== undefined) def.stroke = s; }
    if (input.shadow !== undefined) { const s = ctx.resolveShadow(input.shadow, `surfaceStyles.${name}.shadow`); if (s !== undefined) def.shadow = s; }
    if (input.radius !== undefined) { const r = ctx.resolveNumber(input.radius, "radius", `surfaceStyles.${name}.radius`); if (r !== undefined) def.radius = Math.max(0, r); }
    if (input.padding !== undefined) { const p = ctx.resolveInsets(input.padding, `surfaceStyles.${name}.padding`); if (p) def.padding = p; }
    surfaceStyles.set(name, def);
  }

  // Materialize table styles.
  const tableConfig: Record<string, unknown> = { ...DEFAULT_THEME_PARTS.tableStyles, ...(isRecord(raw.tableStyles) ? raw.tableStyles : {}) };
  for (const [name, input] of Object.entries(tableConfig)) {
    if (!isRecord(input)) { diag("THEME_INVALID", `tableStyles.${name} 必须是对象`); continue; }
    const def = normalizeTableStyle(ctx, input, `tableStyles.${name}`);
    if (def) tableStyles.set(name, def);
  }
  // Fixed neutral baseline for unstyled tables. Author table styles only apply when explicitly referenced.
  // Neutral table headers pair the default blue header fill with light text instead of inheriting
  // the deck author's textStyles.tableHeader/tableBody tokens.
  theme.type.__tableHeaderBaseline = { ...theme.type.__baseline, color: theme.data.table.headerColor };

  // Materialize chart styles.
  const chartConfig: Record<string, unknown> = { ...DEFAULT_THEME_PARTS.chartStyles, ...(isRecord(raw.chartStyles) ? raw.chartStyles : {}) };
  for (const [name, input] of Object.entries(chartConfig)) {
    if (!isRecord(input)) { diag("THEME_INVALID", `chartStyles.${name} 必须是对象`); continue; }
    const def = normalizeChartStyle(ctx, input, `chartStyles.${name}`);
    if (def) chartStyles.set(name, def);
  }
  // Fixed neutral baseline for unstyled charts. Explicit theme.chartStyles.* values are resolved per node.
  return ctx;
}

function normalizeTypeStyle(ctx: AuthorThemeContext, input: Record<string, any>, where: string): TypeStyleDef | undefined {
  const fontName = ctx.resolveThemeFontName(input.font ?? "body", `${where}.font`);
  if (!fontName) return undefined;
  const size = typeof input.size === "number" && Number.isFinite(input.size) && input.size > 0 ? input.size : 18;
  const lineHeight = typeof input.lineHeight === "number" && Number.isFinite(input.lineHeight) && input.lineHeight > 0 ? input.lineHeight : 1.4;
  const color = ctx.resolveColor(input.color ?? ctx.publicTheme.colors.text, `${where}.color`);
  if (!color) return undefined;
  return {
    font: fontName, size, color, lineHeight,
    ...(typeof input.tracking === "number" && Number.isFinite(input.tracking) ? { tracking: input.tracking } : {}),
    ...(input.italic === true ? { italic: true } : {}),
    ...(input.underline === true ? { underline: true } : {}),
  };
}

function registerTextStyleInternal(ctx: AuthorThemeContext, value: any, overrides: Record<string, any> | undefined, where: string, at: { pageId?: string; nodeId?: string } = {}): string | undefined {
  let base: Record<string, any> = {};
  if (typeof value === "string") {
    const key = value.replace(/^\$/, "");
    const stored = ctx.theme.type[key];
    if (!stored) { ctx.diag("THEME_UNKNOWN_TYPE", `${where} 引用了未知文字样式 ${value}`, at); return undefined; }
    base = { font: { kind: "font", name: stored.font, theme: ctx.publicTheme }, size: stored.size, color: stored.color, lineHeight: stored.lineHeight, tracking: stored.tracking, italic: stored.italic, underline: stored.underline };
  } else if (isRecord(value) && value.kind === "textStyle" && value.theme === ctx.publicTheme) {
    const ref = value as TextStyleRef;
    if (!ctx.theme.type[ref.name]) { ctx.diag("THEME_UNKNOWN_TYPE", `${where} 引用了不存在的文字样式 ${ref.name}`, at); return undefined; }
    return ref.name as string;
  } else if (isRecord(value) && value[STYLE_TAG] === "textStyle") {
    base = { ...value };
    delete base[STYLE_TAG];
  } else if (value instanceof Object) {
    ctx.diag("THEME_INVALID", `${where} 不是文字样式`, at);
    return undefined;
  }
  const merged = { ...base, ...(overrides ?? {}) };
  delete merged.style;
  const font = ctx.resolveFontName(merged.font ?? ctx.publicTheme.fonts.body, `${where}.font`, at);
  if (!font) return undefined;
  const size = merged.size === undefined ? 18 : merged.size;
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) { ctx.diag("THEME_INVALID", `${where}.size 必须为正数`, at); return undefined; }
  const lineHeight = merged.lineHeight === undefined ? 1.4 : merged.lineHeight;
  if (typeof lineHeight !== "number" || !Number.isFinite(lineHeight) || lineHeight <= 0) { ctx.diag("THEME_INVALID", `${where}.lineHeight 必须为正数`, at); return undefined; }
  let color = merged.color;
  if (color === undefined) color = ctx.publicTheme.colors.text;
  const resolvedColor = ctx.resolveColor(color, `${where}.color`, at);
  if (!resolvedColor) return undefined;
  const tracking = typeof merged.tracking === "number" && Number.isFinite(merged.tracking) ? merged.tracking : undefined;
  const def: TypeStyleDef = { font, size, color: resolvedColor, lineHeight, ...(tracking !== undefined ? { tracking } : {}), ...(merged.italic === true ? { italic: true } : {}), ...(merged.underline === true ? { underline: true } : {}) };
  // Derive stable deterministic names from the resolved definition content.
  const stable = `__style_${shortHash(JSON.stringify(def))}`;
  ctx.theme.type[stable] = def;
  return stable;
}

function normalizeTableStyle(ctx: AuthorThemeContext, input: Record<string, any>, where: string): NormalizedTableStyle | undefined {
  const out: NormalizedTableStyle = {};
  const paint = (value: any, field: "headerFill" | "bodyFill" | "stripeFill") => {
    if (value === undefined) return undefined;
    const resolved = ctx.normalizePaint(value, `${where}.${field}`);
    if (resolved !== undefined) out[field] = resolved;
    return resolved;
  };
  paint(input.headerFill, "headerFill");
  paint(input.bodyFill, "bodyFill");
  paint(input.stripeFill, "stripeFill");
  if (input.headerStyle !== undefined) {
    const key = ctx.registerTextStyle(input.headerStyle, undefined, `${where}.headerStyle`);
    if (key) out.headerStyleKey = key;
  }
  if (input.bodyStyle !== undefined) {
    const key = ctx.registerTextStyle(input.bodyStyle, undefined, `${where}.bodyStyle`);
    if (key) out.bodyStyleKey = key;
  }
  for (const [field, token] of [["headerColor", "headerColor"], ["bodyColor", "bodyColor"], ["borderColor", "borderColor"]] as const) {
    if (input[field] !== undefined) {
      const resolved = resolveStyleColor(ctx, input[field], `${where}.${field}`);
      if (resolved !== undefined) out[token] = resolved;
    }
  }
  if (input.borderWidth !== undefined) { const n = ctx.resolveNumber(input.borderWidth, "strokeWidth", `${where}.borderWidth`); if (n !== undefined) out.borderWidth = n; }
  if (input.paddingX !== undefined) { const n = ctx.resolveNumber(input.paddingX, "spacing", `${where}.paddingX`); if (n !== undefined) out.paddingX = n; }
  if (input.paddingY !== undefined) { const n = ctx.resolveNumber(input.paddingY, "spacing", `${where}.paddingY`); if (n !== undefined) out.paddingY = n; }
  if (typeof input.stripeRows === "boolean") out.stripeRows = input.stripeRows;
  return out;
}

function resolveStyleColor(ctx: AuthorThemeContext, value: any, where: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string" && !isStrictHex6(value)) {
    // Only theme definitions may refer to tokens by bare key inside resolveStyleColor context.
    const token = ctx.tokenValues[value];
    if (token) return token;
    ctx.diag("THEME_UNKNOWN_ROLE", `${where} 引用了不存在的颜色 ${value}`);
    return undefined;
  }
  return ctx.resolveColor(value, where);
}

function normalizeChartStyle(ctx: AuthorThemeContext, input: Record<string, any>, where: string): NormalizedChartStyle | undefined {
  const out: NormalizedChartStyle = {};
  const resolveArr = (value: any, field: string): string[] | undefined => {
    if (!Array.isArray(value)) return undefined;
    const outArr: string[] = [];
    for (let i = 0; i < value.length; i++) {
      const c = resolveStyleColor(ctx, value[i], `${where}.${field}[${i}]`);
      if (!c) return undefined;
      outArr.push(c);
    }
    return outArr;
  };
  if (input.categorical !== undefined) { const a = resolveArr(input.categorical, "categorical"); if (a) out.categorical = a; }
  if (input.sequential !== undefined) { const a = resolveArr(input.sequential, "sequential"); if (a) out.sequential = a; }
  if (input.diverging !== undefined) { const a = resolveArr(input.diverging, "diverging"); if (a) out.diverging = a; }
  if (input.palette !== undefined && input.categorical === undefined && typeof input.palette === "object") { const a = resolveArr(input.palette, "palette"); if (a) out.categorical = a; }
  if (input.font !== undefined) { const f = ctx.resolveThemeFontName(input.font, `${where}.font`); if (f) out.font = f; }
  for (const part of ["title", "label", "axis", "legend"] as const) {
    const raw = input[part] ?? (part === "legend" ? input.label : undefined);
    if (raw !== undefined) {
      const key = ctx.registerTextStyle(raw, undefined, `${where}.${part}`);
      if (key) out[`${part}StyleKey`] = key;
    }
    if (input[`${part}Size`] !== undefined && Number.isFinite(input[`${part}Size`])) out[`${part}Size`] = input[`${part}Size`];
    if (input[`${part}Color`] !== undefined) {
      const c = resolveStyleColor(ctx, input[`${part}Color`], `${where}.${part}Color`);
      if (c) out[`${part}Color`] = c;
    }
  }
  if (input.gridColor !== undefined) { const c = resolveStyleColor(ctx, input.gridColor, `${where}.gridColor`); if (c) out.gridColor = c; }
  return out;
}
