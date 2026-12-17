import {
  builtinFontFormat,
  defineTheme as defineCoreTheme,
  diagnostic,
  findBuiltinFontMeta,
  isStrictHex6,
  type ColorScheme,
  type Diagnostic,
  type FontFaceDef,
  type MarkStyleDef,
  type ShadowTokenDef,
  type Theme,
  type TypeStyleDef,
  type ThemePalette,
} from "@faslide/core";
import type {
  ColorValue,
  FontRef,
  InsetsValue,
  NumberRef,
  ShadowSpec,
  ShadowValue,
  StrokeValue,
  SurfaceStyle,
  SurfaceStyleRef,
  TableStyle,
  TableStyleRef,
  TextStyle,
  TextStyleRef,
  Theme as PublicTheme,
  ChartStyle,
  ChartStyleRef,
} from "@faslide/sdk";

const THEME_DEFINITION = Symbol.for("@faslide.theme.definition");
const THEME_DEFAULTS = Symbol.for("@faslide.theme.defaults");
const COLOR_REF_HEX = Symbol.for("@faslide.colorRef.hex");
const STYLE_TAG = "__type";

type Hex = `#${string}`;
const COLOR_NAME_RE = /^[A-Za-z][A-Za-z0-9_-]*$/;
const SHADOW_DEFAULT: Record<string, ShadowTokenDef> = {
  soft: { color: "#000000", blur: 24, offsetX: 0, offsetY: 8, opacity: 0.08 },
  lifted: { color: "#000000", blur: 36, offsetX: 0, offsetY: 14, opacity: 0.12 },
};

export interface AuthorThemeContext {
  theme: Theme;
  publicTheme: PublicTheme;
  raw: Record<string, any>;
  defaults: Record<string, any>;
  tokenValues: Record<string, string>;
  diag(code: string, message: string, where?: { pageId?: string; nodeId?: string; details?: Record<string, unknown> }): void;
  resolveColor(value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): string | undefined;
  resolveFontName(value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): string | undefined;
  resolveNumber(value: unknown, bucket: "spacing" | "radius" | "strokeWidth", where: string, at?: { pageId?: string; nodeId?: string }): number | undefined;
  resolveInsets(value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): { top: number; right: number; bottom: number; left: number } | undefined;
  resolveShadow(value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): ShadowTokenDef | null | undefined;
  resolveStroke(value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): any;
  resolveSurfaceStyle(value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): any;
  resolveTableStyle(value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): any;
  resolveChartStyle(value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): any;
  registerTextStyle(value: TextStyle | TextStyleRef | string, overrides: Record<string, unknown> | undefined, where: string, at?: { pageId?: string; nodeId?: string }): string | undefined;
  properties: Map<string, { kind: string; def: Record<string, any> }>;
}

function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function validOptionalColor(value: unknown): value is string {
  return value === undefined || isStrictHex6(value);
}

function pickCoreColors(rawColors: Record<string, unknown>): Record<string, any> {
  const known = ["background", "surface", "text", "muted", "primary", "onPrimary", "accent", "onAccent", "border", "positive", "warning", "danger", "info"];
  const out: Record<string, any> = {};
  for (const key of known) if (rawColors[key] !== undefined) out[key] = rawColors[key];
  return out;
}

function fontFaceId(prefix: string, raw: string): string {
  return `${prefix}.${raw.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

export function materializeTheme(publicTheme: PublicTheme, bag: Diagnostic[]): AuthorThemeContext {
  const raw = ((publicTheme as any)[THEME_DEFINITION] ?? { colors: {} }) as Record<string, any>;
  const defaults = ((publicTheme as any)[THEME_DEFAULTS] ?? {}) as Record<string, any>;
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
  const paletteCategorical: string[] = [];
  for (const kind of ["categorical", "sequential", "diverging"] as const) {
    const list = palettes[kind];
    if (list === undefined) continue;
    if (!Array.isArray(list) || list.length === 0) {
      diag("THEME_INVALID_COLOR", `chartPalettes.${kind} 必须是非空颜色数组`);
      continue;
    }
    for (let i = 0; i < list.length; i++) {
      if (!isStrictHex6(list[i])) diag("THEME_INVALID_COLOR", `chartPalettes.${kind}[${i}] 必须是 #RRGGBB`);
      else if (kind === "categorical") paletteCategorical.push(String(list[i]).toLowerCase());
    }
  }

  let base: Theme;
  try {
    const coreInput: Record<string, unknown> = { name: themeName, colors: pickCoreColors(rawColors) };
    if (paletteCategorical.length) (coreInput.colors as Record<string, unknown>).chart = paletteCategorical;
    base = defineCoreTheme(coreInput as never);
  } catch (error) {
    diag("THEME_INVALID_COLOR", String((error as Error).message ?? error));
    base = defineCoreTheme({ name: themeName, colors: { background: "#ffffff", surface: "#ffffff", text: "#111827", muted: "#52606d", primary: "#2456d6", onPrimary: "#ffffff", border: "#d7dde8" } });
  }
  const theme = structuredClone(base) as unknown as Record<string, any>;
  Object.assign(tokenValues, theme.colors.default.tokens);

  // Custom sequential palette (derived palette is the default when not supplied).
  if (Array.isArray(palettes.sequential) && palettes.sequential.length >= 2 && palettes.sequential.every(isStrictHex6)) {
    theme.colors.default.data.sequential = palettes.sequential.map((c: string) => c.toLowerCase());
  }
  if (Array.isArray(palettes.diverging) && palettes.diverging.length >= 2 && palettes.diverging.every(isStrictHex6)) {
    const arr = palettes.diverging.map((c: string) => c.toLowerCase());
    const mid = Math.max(1, Math.floor(arr.length / 2));
    theme.colors.default.data.diverging = {
      negative: arr.slice(0, mid),
      neutral: arr[mid] ?? arr[mid - 1]!,
      positive: arr.slice(mid).reverse(),
    };
  }
  // Unthemed charts use this neutral palette; explicit chartStyles supply all author-specific colors.
  theme.colors.default.data = {
    categorical: ["#2456d6", "#b4532a", "#1f6b4f", "#5b6d9e", "#8a5d8c", "#3f7e8c"],
    sequential: ["#eef3fa", "#c7d8ea", "#95b8da", "#5b90c4", "#2456d6"],
    diverging: { negative: ["#f6e4df", "#e6b5a8", "#cc7760", "#b4532a"], neutral: "#f2f2f2", positive: ["#dcece5", "#a8d1c1", "#5ea68a", "#1f6b4f"] },
  };

  // Fonts: defaults plus theme overrides/custom names.
  const fontConfig: Record<string, unknown> = { ...(defaults.fonts ?? {}), ...(isRecord(raw.fonts) ? raw.fonts : {}) };
  const fontFaces: Record<string, FontFaceDef> = {};
  const fontStacks: Theme["fontStacks"] = {};
  const fontEntries = Object.entries(fontConfig);
  for (const [name, value] of fontEntries) {
    if (!COLOR_NAME_RE.test(name)) {
      diag("THEME_UNKNOWN_FONT", `fonts.${name} 不是合法字体 token 名称`);
      continue;
    }
    if (typeof value === "string") {
      const meta = findBuiltinFontMeta(value);
      if (!meta) {
        diag("THEME_UNKNOWN_FONT", `fonts.${name} 引用未知注册字体 ${JSON.stringify(value)}`);
        continue;
      }
      const id = fontFaceId("lib", meta.file);
      fontFaces[id] ??= { id, family: meta.family, weight: meta.weight, style: meta.italic ? "italic" : "normal", format: builtinFontFormat(meta), source: `builtin:${meta.file}`, embed: true };
      fontStacks[name] = { latin: id, cjk: id };
    } else if (isRecord(value) && typeof value.file === "string" && value.file.trim()) {
      const file = value.file.trim();
      const lower = file.toLowerCase();
      if (!lower.endsWith(".ttf") && !lower.endsWith(".otf")) {
        diag("THEME_UNKNOWN_FONT", `fonts.${name}.file 仅支持 TTF/OTF 字体`);
        continue;
      }
      if (file.startsWith("/") || /^[A-Za-z]:[\\/]/.test(file) || file.split(/[\\/]/).includes("..")) {
        diag("ASSET_UNSUPPORTED", `fonts.${name}.file 必须是项目内相对路径`);
        continue;
      }
      const id = fontFaceId(`custom.${name}`, file);
      fontFaces[id] ??= {
        id, family: typeof value.family === "string" && value.family.trim() ? value.family.trim() : file.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, ""),
        weight: 400, style: "normal", format: lower.endsWith(".otf") ? "otf" : "ttf", source: file, embed: true,
      };
      fontStacks[name] = { latin: id, cjk: id };
    } else {
      diag("THEME_UNKNOWN_FONT", `fonts.${name} 必须是注册字体引用、项目内字体文件或合法字体定义`);
    }
  }
  if (Object.keys(fontStacks).length === 0) {
    const fallback = base.fontStacks;
    Object.assign(fontStacks, fallback);
    Object.assign(fontFaces, base.fontFaces);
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
  theme.space = { ...defaults.spacing, ...(isRecord(raw.spacing) ? raw.spacing : {}) };
  theme.radius = { ...defaults.radii, ...(isRecord(raw.radii) ? raw.radii : {}) };
  theme.stroke = { ...defaults.strokeWidths, ...(isRecord(raw.strokeWidths) ? raw.strokeWidths : {}) };
  theme.shadows = { ...SHADOW_DEFAULT };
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

  const properties = new Map<string, { kind: string; def: Record<string, any> }>();
  const ctx: AuthorThemeContext = {
    theme: theme as Theme,
    publicTheme,
    raw,
    defaults,
    tokenValues,
    diag,
    properties,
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
        const embedded = (value as any)[COLOR_REF_HEX];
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
      if (typeof value === "string" && Object.prototype.hasOwnProperty.call(fontStacks, value)) return value;
      diag("THEME_UNKNOWN_FONT", `${where} 引用了未知字体 ${JSON.stringify((value as any)?.name ?? value)}`, at);
      return undefined;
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
        const found = properties.get(`surface:${value.name}`) ?? (value.name === "plain" ? { kind: "surface", def: {} } : value.name === "card" ? properties.get("surface:card") : undefined);
        if (!found) { diag("THEME_UNKNOWN_ROLE", `${where} 引用了不存在的表面样式 ${value.name}`, at); return undefined; }
        return { ...found.def };
      }
      if (value[STYLE_TAG] !== "surfaceStyle") { diag("THEME_INVALID", `${where} 不是表面样式`, at); return undefined; }
      const def: Record<string, any> = {};
      if (value.fill !== undefined) { const fill = normalizePaint(value.fill, `${where}.fill`); if (fill !== undefined) def.fill = fill; }
      if (value.stroke !== undefined) { const s = ctx.resolveStroke(value.stroke, `${where}.stroke`, at); if (s !== undefined) def.stroke = s; }
      if (value.shadow !== undefined) { const sh = ctx.resolveShadow(value.shadow, `${where}.shadow`, at); if (sh !== undefined) def.shadow = sh; }
      if (value.radius !== undefined) { const r = ctx.resolveNumber(value.radius, "radius", `${where}.radius`, at); if (r !== undefined) def.radius = Math.max(0, r); }
      if (value.padding !== undefined) { const p = ctx.resolveInsets(value.padding, `${where}.padding`, at); if (p) def.padding = p; }
      return def;
    },
    resolveTableStyle(value, where, at = {}) {
      if (!isRecord(value)) { diag("THEME_INVALID", `${where} 不是表格样式`, at); return undefined; }
      let def: Record<string, any>;
      if (value.kind === "tableStyle") {
        if (value.theme !== publicTheme) { diag("THEME_REFERENCE_FOREIGN", `${where} 引用了其他主题的表格样式`, at); return undefined; }
        const found = properties.get(`table:${value.name}`);
        if (!found) { diag("THEME_UNKNOWN_ROLE", `${where} 引用了不存在的表格样式 ${value.name}`, at); return undefined; }
        def = { ...found.def };
      } else {
        const raw = { ...value };
        delete raw[STYLE_TAG];
        const normalized = normalizeTableStyle(ctx, raw, where);
        if (!normalized) return undefined;
        def = normalized;
      }
      return def;
    },
    resolveChartStyle(value, where, at = {}) {
      if (!isRecord(value)) { diag("THEME_INVALID", `${where} 不是图表样式`, at); return undefined; }
      if (value.kind === "chartStyle") {
        if (value.theme !== publicTheme) { diag("THEME_REFERENCE_FOREIGN", `${where} 引用了其他主题的图表样式`, at); return undefined; }
        const found = properties.get(`chart:${value.name}`);
        if (!found) { diag("THEME_UNKNOWN_ROLE", `${where} 引用了不存在的图表样式 ${value.name}`, at); return undefined; }
        return { ...found.def };
      }
      if (value[STYLE_TAG] !== "chartStyle") { diag("THEME_INVALID", `${where} 不是图表样式`, at); return undefined; }
      // Local chart styles carry public values (hex/ColorRef palette entries, color handles, text-style
      // handles). Materialize them through the same normalizer as theme.chartStyles so callers never
      // see raw handles in the resolved chart palette or typography.
      const raw = { ...value };
      delete raw[STYLE_TAG];
      return normalizeChartStyle(ctx, raw, where);
    },
    registerTextStyle(value, overrides, where, at = {}) {
      // Returns an internal type key; spans use registerTextMark below when no role is needed.
      return registerTextStyleInternal(ctx, value, overrides, where, at);
    },
  };

  function normalizePaint(value: any, where: string): any {
    if (value === null || typeof value === "string" || (isRecord(value) && value.kind === "color")) {
      if (value === null) return null;
      const color = ctx.resolveColor(value, where);
      return color ? { kind: "solid", color } : undefined;
    }
    if (isRecord(value) && value[STYLE_TAG] === "solid") {
      const color = ctx.resolveColor(value.color, `${where}.color`);
      return color ? { kind: "solid", color, ...(value.opacity !== undefined ? { opacity: value.opacity } : {}) } : undefined;
    }
    if (isRecord(value) && value[STYLE_TAG] === "linearGradient") {
      if (!Array.isArray(value.stops) || value.stops.length < 2) { diag("THEME_INVALID", `${where} 渐变至少需要两个色标`); return undefined; }
      const stops: any[] = [];
      for (let i = 0; i < value.stops.length; i++) {
        const stop = value.stops[i];
        const color = ctx.resolveColor(stop?.color, `${where}.stops[${i}].color`);
        if (!color) return undefined;
        if (!Number.isFinite(stop.position) || stop.position < 0 || stop.position > 1) { diag("THEME_INVALID", `${where}.stops[${i}].position 必须在 0–1`); return undefined; }
        stops.push({ position: stop.position, color, ...(stop.opacity !== undefined ? { opacity: stop.opacity } : {}) });
      }
      return { kind: "linearGradient", angle: Number(value.angle), stops };
    }
    if (isRecord(value) && value[STYLE_TAG] === undefined && value.kind === undefined && ("color" in value || "opacity" in value)) {
      // SurfaceStyleInput.fill permits a plain `{ color?, opacity? }` solid descriptor.
      const color = ctx.resolveColor(value.color ?? "surface", `${where}.color`);
      return color ? { kind: "solid", color, ...(value.opacity !== undefined ? { opacity: value.opacity } : {}) } : undefined;
    }
    diag("THEME_INVALID", `${where} 不是合法填充`);
    return undefined;
  }
  // Expose paint normalizer through a property on context for the authoring normalizer.
  (ctx as any).normalizePaint = normalizePaint;

  // Materialize default + configured text styles.
  const styleConfig: Record<string, unknown> = { ...(defaults.textStyles ?? {}), ...(isRecord(raw.textStyles) ? raw.textStyles : {}) };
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
      const input = (defaults.textStyles ?? {})[required];
      const type = input ? normalizeTypeStyle(ctx, input, `textStyles.${required}`) : normalizeTypeStyle(ctx, {}, `textStyles.${required}`);
      if (type) theme.type[required] = type;
    }
  }

  // Materialize surface styles into a lookup registry.
  const surfaceConfig: Record<string, unknown> = { ...(defaults.surfaceStyles ?? {}), ...(isRecord(raw.surfaceStyles) ? raw.surfaceStyles : {}) };
  properties.set("surface:plain", { kind: "surface", def: {} });
  for (const [name, input] of Object.entries(surfaceConfig)) {
    if (!isRecord(input)) { diag("THEME_INVALID", `surfaceStyles.${name} 必须是对象`); continue; }
    const def: Record<string, any> = {};
    if (input.fill !== undefined) { const p = normalizePaint(input.fill, `surfaceStyles.${name}.fill`); if (p !== undefined) def.fill = p; }
    if (input.stroke !== undefined) { const s = ctx.resolveStroke(input.stroke, `surfaceStyles.${name}.stroke`); if (s !== undefined) def.stroke = s; }
    if (input.shadow !== undefined) { const s = ctx.resolveShadow(input.shadow, `surfaceStyles.${name}.shadow`); if (s !== undefined) def.shadow = s; }
    if (input.radius !== undefined) { const r = ctx.resolveNumber(input.radius, "radius", `surfaceStyles.${name}.radius`); if (r !== undefined) def.radius = Math.max(0, r); }
    if (input.padding !== undefined) { const p = ctx.resolveInsets(input.padding, `surfaceStyles.${name}.padding`); if (p) def.padding = p; }
    properties.set(`surface:${name}`, { kind: "surface", def });
  }

  // Materialize table styles.
  const tableConfig: Record<string, unknown> = { ...(defaults.tableStyles ?? {}), ...(isRecord(raw.tableStyles) ? raw.tableStyles : {}) };
  for (const [name, input] of Object.entries(tableConfig)) {
    if (!isRecord(input)) { diag("THEME_INVALID", `tableStyles.${name} 必须是对象`); continue; }
    const def = normalizeTableStyle(ctx, input, `tableStyles.${name}`);
    if (def) properties.set(`table:${name}`, { kind: "table", def });
  }
  // Fixed neutral baseline for unstyled tables. Author table styles only apply when explicitly referenced.
  theme.data.table = {
    headerBackground: "#2456d6", headerColor: "#ffffff", cellBackground: "#ffffff",
    stripeBackground: "#f6f7f9", borderColor: "#d5cdbd", borderWidth: 1,
    paddingX: 14, paddingY: 10, bodyRole: "__baseline", headerRole: "__tableHeaderBaseline",
  };
  // Neutral table headers pair the default blue header fill with light text instead of inheriting
  // the deck author's textStyles.tableHeader/tableBody tokens.
  theme.type.__tableHeaderBaseline = { ...theme.type.__baseline, color: theme.data.table.headerColor };

  // Materialize chart styles.
  const chartConfig: Record<string, unknown> = { ...(defaults.chartStyles ?? {}), ...(isRecord(raw.chartStyles) ? raw.chartStyles : {}) };
  for (const [name, input] of Object.entries(chartConfig)) {
    if (!isRecord(input)) { diag("THEME_INVALID", `chartStyles.${name} 必须是对象`); continue; }
    const def = normalizeChartStyle(ctx, input, `chartStyles.${name}`);
    if (def) properties.set(`chart:${name}`, { kind: "chart", def });
  }
  // Fixed neutral baseline for unstyled charts. Explicit theme.chartStyles.* values are resolved per node.
  theme.data.chart = {
    fontStack: "__baseline", titleSize: 20, labelSize: 13, axisSize: 12, legendSize: 13,
    titleColor: "#17272b", labelColor: "#17272b", axisColor: "#52606a", gridColor: "#d5cdbd",
  };
  return ctx;
}

function normalizeTypeStyle(ctx: AuthorThemeContext, input: Record<string, any>, where: string): TypeStyleDef | undefined {
  const fontName = ctx.resolveFontName(input.font ?? "body", `${where}.font`);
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
    const stored = (ctx.theme.type as any)[key];
    if (!stored) { ctx.diag("THEME_UNKNOWN_TYPE", `${where} 引用了未知文字样式 ${value}`, at); return undefined; }
    base = { font: { kind: "font", name: stored.font, theme: ctx.publicTheme }, size: stored.size, color: stored.color === undefined ? undefined : ({ kind: "color", name: stored.color, theme: ctx.publicTheme, [COLOR_REF_HEX]: /^#/.test(stored.color) ? stored.color : undefined } as any), lineHeight: stored.lineHeight, tracking: stored.tracking, italic: stored.italic, underline: stored.underline };
    // Resolve stored color robustly whether it was a hex or token.
    if (stored.color) base.color = /^#/.test(stored.color) ? stored.color : (ctx.publicTheme.colors as any)[stored.color] ?? stored.color;
  } else if (isRecord(value) && value.kind === "textStyle" && value.theme === ctx.publicTheme) {
    const ref = value as TextStyleRef;
    if (!(ctx.theme.type as any)[ref.name]) { ctx.diag("THEME_UNKNOWN_TYPE", `${where} 引用了不存在的文字样式 ${ref.name}`, at); return undefined; }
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
  const newName = `__ts_${ctx.theme.type && Object.keys(ctx.theme.type).length}_${Math.random().toString(36).slice(2, 7)}`;
  const def: TypeStyleDef = { font, size, color: resolvedColor, lineHeight, ...(tracking !== undefined ? { tracking } : {}), ...(merged.italic === true ? { italic: true } : {}), ...(merged.underline === true ? { underline: true } : {}) };
  // Derive stable deterministic names from the resolved definition content.
  const stable = `__style_${hashString(JSON.stringify(def))}`;
  (ctx.theme.type as any)[stable] = def;
  return stable;
}

function hashString(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return (hash >>> 0).toString(36);
}

function normalizeTableStyle(ctx: AuthorThemeContext, input: Record<string, any>, where: string): Record<string, any> | undefined {
  const out: Record<string, any> = {};
  const paint = (value: any, field: string) => {
    if (value === undefined) return undefined;
    const resolved = (ctx as any).normalizePaint(value, `${where}.${field}`);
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

function normalizeChartStyle(ctx: AuthorThemeContext, input: Record<string, any>, where: string): Record<string, any> | undefined {
  const out: Record<string, any> = {};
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
  if (input.font !== undefined) { const f = ctx.resolveFontName(input.font, `${where}.font`); if (f) out.font = f; }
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

export function resolveThemePaint(ctx: AuthorThemeContext, value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): any {
  return (ctx as any).normalizePaint(value, where, at);
}
