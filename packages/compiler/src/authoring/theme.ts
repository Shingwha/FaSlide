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
import { diagnostic, type Diagnostic } from "@faslide/contracts";
import type { ThemeDefinition } from "@faslide/sdk";
import { DEFAULT_THEME_PARTS } from "@faslide/sdk/theme-defaults";

import {
  IDENTIFIER_RE,
  NEUTRAL_CHART_DATA,
  THEME_ROOT_KEYS,
  applyRolePatch,
  isFiniteNumber,
  isRecord,
  neutralBaseline,
  normalizedHex,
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
    ctx.chartStyles.set(name, resolveChartStyleIn(ctx, value, `theme.chartStyles.${name}`, undefined, "theme") ?? defaultChartStyle());
  }

  return ctx;
}

