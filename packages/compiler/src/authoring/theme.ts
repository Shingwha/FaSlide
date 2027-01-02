import {
  builtinFontFormat,
  defaultStateColors,
  deriveOnAccent,
  findBuiltinFontMeta,
  isStrictHex6,
  type ColorScheme,
  type FontFaceDef,
  type Theme,
  type ThemePalette,
  type TypeStyleDef,
} from "@faslide/ir";
import { DEFAULT_THEME_PARTS, diagnostic, type Diagnostic, type DiagnosticLocator } from "@faslide/contracts";
import type { ThemeDefinition } from "@faslide/sdk";

import {
  IDENTIFIER_RE,
  NEUTRAL_CHART_DATA,
  THEME_ROOT_KEYS,
  applyRolePatch,
  isFiniteNumber,
  isRecord,
  neutralBaseline,
  normalizedHex,
  own,
  refInfo,
  registerRoleIn,
  reportUnknownKeys,
  resolveColorIn,
  resolveFontStackIn,
  resolveInsetsIn,
  resolveNumberIn,
  type AuthorThemeContext,
  type CompleteTypeStyle,
} from "./context";
import {
  normalizeFillIn,
  normalizeShadowIn,
  normalizeStrokeIn,
} from "./values";
import {
  defaultChartStyle,
  neutralTableStyle,
  resolveChartStyleIn,
  resolveShapeStyleIn,
  resolveTableStyleIn,
  resolveTextStyleIn,
} from "./styles";

export * from "./context";
export * from "./values";
export * from "./styles";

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

/** Explicit base target of a style definition, if any. */
function styleDependency(value: unknown, group: string, allowAlias: boolean): string | undefined {
  const ref = refInfo(value);
  if (ref) return allowAlias && ref.group === group ? ref.key : undefined;
  if (typeof value === "string") return allowAlias ? value : undefined;
  if (isRecord(value) && value.base !== undefined) {
    const baseRef = refInfo(value.base);
    if (baseRef) return baseRef.group === group ? baseRef.key : undefined;
    if (typeof value.base === "string") return value.base;
  }
  return undefined;
}

export function materializeTheme(definition: ThemeDefinition, bag: Diagnostic[]): AuthorThemeContext {
  const diag: AuthorThemeContext["diag"] = (code, message, where = {}, path, info) => {
    const locator = { ...(where as DiagnosticLocator), ...(path ? { path } : {}) };
    const hasLocator = Object.keys(locator).length > 0;
    bag.push(diagnostic("error", code, message, { phase: "authoring", ...(hasLocator ? { locator } : {}), ...(info ?? {}) }));
  };
  const fail: AuthorThemeContext["diag"] = (code, message, _where, path, info) => diag(code, message, {}, path, info);
  if (!isRecord(definition) || definition.kind !== "theme") fail("THEME_INVALID", "Presentation.theme must be a theme definition.", undefined, "theme");
  const raw = (isRecord(definition) ? definition : {}) as Record<string, unknown>;
  const rawId = raw.id;
  if (typeof rawId !== "string" || !rawId.trim()) fail("THEME_INVALID", "theme.id must be a non-empty string.", undefined, "theme.id", { received: rawId });
  const themeId = typeof rawId === "string" && rawId.trim() ? rawId.trim() : "default";
  const themeName = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Deck theme";
  reportUnknownKeys({ diag }, raw, THEME_ROOT_KEYS, "theme");

  const inputColors: Record<string, string> = {};
  if (raw.colors !== undefined) {
    if (!isRecord(raw.colors)) fail("THEME_INVALID_COLOR", "theme.colors must be an object of #RRGGBB values.", undefined, "theme.colors", { received: raw.colors });
    else {
      for (const [key, value] of Object.entries(raw.colors)) {
        if (!IDENTIFIER_RE.test(key)) {
          fail("THEME_INVALID_COLOR", `theme.colors.${key} is not a valid token name.`, undefined, `theme.colors.${key}`, { received: key });
          continue;
        }
        if (!isStrictHex6(value)) {
          fail("THEME_INVALID_COLOR", `theme.colors.${key} must be a strict #RRGGBB color.`, undefined, `theme.colors.${key}`, { received: value, expected: "#RRGGBB" });
          continue;
        }
        inputColors[key] = normalizedHex(value);
      }
    }
  }
  const baseColors = { ...DEFAULT_THEME_PARTS.colors, ...inputColors };
  const states = defaultStateColors(baseColors.background);
  const accent = inputColors.accent ?? baseColors.primary;
  const tokens: ThemePalette = {
    ...baseColors,
    background: baseColors.background,
    surface: baseColors.surface,
    text: baseColors.text,
    muted: baseColors.muted,
    primary: baseColors.primary,
    onPrimary: baseColors.onPrimary,
    accent,
    onAccent: inputColors.onAccent ?? deriveOnAccent(accent),
    border: baseColors.border,
    positive: inputColors.positive ?? states.positive,
    warning: inputColors.warning ?? states.warning,
    danger: inputColors.danger ?? states.danger,
    info: inputColors.info ?? states.info,
  };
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
  if (raw.fonts !== undefined && !isRecord(raw.fonts)) fail("VALUE_INVALID", "theme.fonts must be an object of font definitions.", undefined, "theme.fonts", { received: raw.fonts });
  const fontFaces: Record<string, FontFaceDef> = {};
  const fontStacks: Theme["fontStacks"] = Object.create(null) as Theme["fontStacks"];
  for (const [name, value] of Object.entries(fontConfig)) {
    const path = `theme.fonts.${name}`;
    if (!IDENTIFIER_RE.test(name)) {
      fail("THEME_UNKNOWN_FONT", `Font role ${JSON.stringify(name)} is not a valid token name.`, undefined, path, { received: name });
      continue;
    }
    if (typeof value === "string") {
      const meta = findBuiltinFontMeta(value);
      if (!meta) {
        fail("THEME_UNKNOWN_FONT", `theme.fonts.${name} references unknown library font ${JSON.stringify(value)}.`, undefined, path, { received: value });
        continue;
      }
      const id = `lib.${meta.file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
      fontFaces[id] ??= { id, family: meta.family, weight: meta.weight, style: meta.italic ? "italic" : "normal", format: builtinFontFormat(meta), source: `builtin:${meta.file}`, embed: true };
      fontStacks[name] = { latin: id, cjk: id };
    } else if (isRecord(value)) {
      const extra = Object.keys(value).filter((key) => key !== "file");
      if (extra.length) reportUnknownKeys({ diag }, value, ["file"], path);
      const file = typeof value.file === "string" ? value.file.trim() : "";
      const lower = file.toLowerCase();
      if (extra.length === 0 && file && (lower.endsWith(".ttf") || lower.endsWith(".otf"))) {
        if (file.startsWith("/") || /^[A-Za-z]:[\\/]/.test(file) || file.split(/[\\/]/).includes("..")) {
          fail("ASSET_UNSUPPORTED", `theme.fonts.${name}.file must be a relative path inside the project.`, undefined, `${path}.file`, { received: file });
          continue;
        }
        const id = `custom.${name}.${file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
        fontFaces[id] ??= { id, family: file.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, ""), weight: 400, style: "normal", format: lower.endsWith(".otf") ? "otf" : "ttf", source: file, embed: true };
        fontStacks[name] = { latin: id, cjk: id };
      } else if (extra.length === 0) {
        fail("THEME_UNKNOWN_FONT", `theme.fonts.${name}.file must be a non-empty relative .ttf or .otf path.`, undefined, `${path}.file`, { received: value.file });
      }
    } else {
      fail("THEME_UNKNOWN_FONT", `theme.fonts.${name} must be an exact library family name or { file } descriptor.`, undefined, path, { received: value });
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
      fail("VALUE_INVALID", `theme.${rawKey} must be an object of non-negative finite numbers.`, undefined, `theme.${rawKey}`, { received: bucket });
      continue;
    }
    for (const [key, value] of Object.entries(bucket)) {
      if (!IDENTIFIER_RE.test(key)) {
        fail("VALUE_INVALID", `theme.${rawKey}.${key} is not a valid token name.`, undefined, `theme.${rawKey}.${key}`, { received: key });
        continue;
      }
      if (!isFiniteNumber(value) || value < 0) {
        fail("VALUE_INVALID", `theme.${rawKey}.${key} must be a non-negative finite number.`, undefined, `theme.${rawKey}.${key}`, { received: value });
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
  };

  if (raw.chartPalettes !== undefined) {
    if (!isRecord(raw.chartPalettes)) {
      fail("VALUE_INVALID", "theme.chartPalettes must be an object with a categorical color array.", undefined, "theme.chartPalettes", { received: raw.chartPalettes });
    } else {
      reportUnknownKeys({ diag }, raw.chartPalettes, ["categorical"], "theme.chartPalettes");
      const categorical = raw.chartPalettes.categorical;
      if (categorical !== undefined) {
        if (!Array.isArray(categorical) || categorical.length === 0) {
          fail("VALUE_INVALID", "theme.chartPalettes.categorical must be a non-empty array of colors.", undefined, "theme.chartPalettes.categorical", { received: categorical });
        } else {
          const colors: string[] = [];
          for (let index = 0; index < categorical.length; index++) {
            const color = resolveColorIn(ctx, categorical[index], `theme.chartPalettes.categorical[${index}]`, "theme");
            if (color) colors.push(color);
          }
          if (colors.length) scheme.data = { ...NEUTRAL_CHART_DATA, categorical: colors };
        }
      }
    }
  }

  if (raw.shadows !== undefined) {
    if (!isRecord(raw.shadows)) fail("VALUE_INVALID", "theme.shadows must be an object of shadow definitions.", undefined, "theme.shadows", { received: raw.shadows });
    else {
      for (const [name, value] of Object.entries(raw.shadows)) {
        if (!IDENTIFIER_RE.test(name)) {
          fail("VALUE_INVALID", `theme.shadows.${name} is not a valid token name.`, undefined, `theme.shadows.${name}`, { received: name });
          continue;
        }
        const shadow = normalizeShadowIn(ctx, value, `theme.shadows.${name}`, "theme");
        if (shadow) theme.shadows[name] = shadow;
      }
    }
  }

  // Seed built-in text/shape styles. User definitions with the same name patch these defaults.
  for (const [name, value] of Object.entries(DEFAULT_THEME_PARTS.textStyles)) {
    const patch = resolveTextStyleIn(ctx, value, `theme.textStyles.${name}`, undefined, "theme") ?? {};
    const role = applyRolePatch(themeMaterializationBaseline(ctx), patch);
    theme.type[name] = role;
    ctx.textStyles.set(name, role);
  }
  for (const [name, value] of Object.entries(DEFAULT_THEME_PARTS.shapeStyles)) {
    ctx.shapeStyles.set(name, resolveShapeStyleIn(ctx, value, `theme.shapeStyles.${name}`, undefined, "theme") ?? {});
  }

  const userText = raw.textStyles;
  if (userText !== undefined && !isRecord(userText)) fail("VALUE_INVALID", "theme.textStyles must be an object of text styles.", undefined, "theme.textStyles", { received: userText });
  const textDefs = isRecord(userText) ? userText : {};
  const resolvedText = new Set<string>();
  const resolveUserText = (name: string, stack: string[]): void => {
    const path = `theme.textStyles.${name}`;
    if (resolvedText.has(name)) return;
    if (stack.includes(name)) {
      fail("VALUE_INVALID", `${path}.base creates a circular reference.`, undefined, `${path}.base`, { received: name });
      resolvedText.add(name);
      return;
    }
    const value = textDefs[name];
    const dep = styleDependency(value, "textStyles", true);
    if (dep && own(textDefs, dep)) resolveUserText(dep, [...stack, name]);
    const alias = typeof value === "string" || !!refInfo(value);
    const hasBase = isRecord(value) && value.base !== undefined;
    const patch = resolveTextStyleIn(ctx, value, path, undefined, "theme") ?? {};
    const baseRole = !alias && !hasBase && ctx.textStyles.has(name) ? ctx.textStyles.get(name)! : themeMaterializationBaseline(ctx);
    const role = applyRolePatch(baseRole, patch);
    ctx.textStyles.set(name, role);
    theme.type[name] = role;
    resolvedText.add(name);
  };
  for (const name of Object.keys(textDefs)) {
    if (!IDENTIFIER_RE.test(name)) {
      fail("THEME_INVALID", `theme.textStyles.${name} is not a valid role name.`, undefined, `theme.textStyles.${name}`, { received: name });
      continue;
    }
    resolveUserText(name, []);
  }

  const userShape = raw.shapeStyles;
  if (userShape !== undefined && !isRecord(userShape)) fail("VALUE_INVALID", "theme.shapeStyles must be an object of shape styles.", undefined, "theme.shapeStyles", { received: userShape });
  const shapeDefs = isRecord(userShape) ? userShape : {};
  const resolvedShape = new Set<string>();
  const resolveUserShape = (name: string, stack: string[]): void => {
    const path = `theme.shapeStyles.${name}`;
    if (resolvedShape.has(name)) return;
    if (stack.includes(name)) {
      fail("VALUE_INVALID", `${path}.base creates a circular reference.`, undefined, `${path}.base`, { received: name });
      resolvedShape.add(name);
      return;
    }
    const value = shapeDefs[name];
    const dep = styleDependency(value, "shapeStyles", false);
    if (dep && own(shapeDefs, dep)) resolveUserShape(dep, [...stack, name]);
    const resolved = resolveShapeStyleIn(ctx, value, path, undefined, "theme") ?? {};
    const alias = !!refInfo(value);
    const hasBase = isRecord(value) && value.base !== undefined;
    const prior = ctx.shapeStyles.get(name);
    const style = !alias && !hasBase && isRecord(value) && prior ? { ...prior, ...resolved } : resolved;
    ctx.shapeStyles.set(name, style);
    resolvedShape.add(name);
  };
  for (const name of Object.keys(shapeDefs)) {
    if (!IDENTIFIER_RE.test(name)) {
      fail("THEME_INVALID", `theme.shapeStyles.${name} is not a valid style name.`, undefined, `theme.shapeStyles.${name}`, { received: name });
      continue;
    }
    resolveUserShape(name, []);
  }

  const resolveStyleGroup = (
    group: "tableStyles" | "chartStyles",
    resolve: (value: unknown, path: string) => unknown,
    fallback: () => unknown,
  ): void => {
    const rawGroup = raw[group];
    if (rawGroup !== undefined && !isRecord(rawGroup)) {
      fail("VALUE_INVALID", `theme.${group} must be an object of style definitions.`, undefined, `theme.${group}`, { received: rawGroup });
    }
    const defs = isRecord(rawGroup) ? rawGroup : {};
    const resolved = new Set<string>();
    const map = group === "tableStyles" ? ctx.tableStyles : ctx.chartStyles;
    const run = (name: string, stack: string[]): void => {
      const path = `theme.${group}.${name}`;
      if (resolved.has(name)) return;
      if (stack.includes(name)) {
        fail("VALUE_INVALID", `${path}.base creates a circular reference.`, undefined, `${path}.base`, { received: name });
        resolved.add(name);
        return;
      }
      const value = defs[name];
      const dep = styleDependency(value, group, false);
      if (dep && own(defs, dep)) run(dep, [...stack, name]);
      const style = resolve(value, path) ?? fallback();
      map.set(name, style as never);
      resolved.add(name);
    };
    for (const name of Object.keys(defs)) {
      if (!IDENTIFIER_RE.test(name)) {
        fail("THEME_INVALID", `theme.${group}.${name} is not a valid style name.`, undefined, `theme.${group}.${name}`, { received: name });
        continue;
      }
      run(name, []);
    }
  };
  resolveStyleGroup("tableStyles", (value, path) => resolveTableStyleIn(ctx, value, path, undefined, "theme"), neutralTableStyle);
  resolveStyleGroup("chartStyles", (value, path) => resolveChartStyleIn(ctx, value, path, undefined, "theme"), defaultChartStyle);

  return ctx;
}
