import type { HexColor, Theme, ThemePalette } from "../types";
import {
  DEFAULT_THEME_FONT_FAMILY,
  THEME_FONT_ROLES,
  builtinFontFormat,
  findBuiltinFontMeta,
  type BuiltinFontMeta,
  type ThemeFontRole,
} from "./font-library";
import {
  OPTIONAL_THEME_COLOR_TOKENS,
  REQUIRED_THEME_COLOR_TOKENS,
  THEME_COLOR_TOKENS,
  defaultStateColors,
  deriveOnAccent,
  deriveThemeScheme,
  isStrictHex6,
  type ThemeColorToken,
} from "./tokens";

/** Author-facing color palette for defineTheme(). All values are #RRGGBB hex strings. */
export interface ThemeColorsInput {
  /** Page/canvas background. */
  background: HexColor;
  /** Raised surfaces: cards, panels, table cells. */
  surface: HexColor;
  /** Primary body text color. */
  text: HexColor;
  /** Secondary / de-emphasized text. */
  muted: HexColor;
  /** Brand color: buttons, headers, chart primary. */
  primary: HexColor;
  /** Text/icons placed on primary. */
  onPrimary: HexColor;
  /** Dividers, card outlines, table borders. */
  border: HexColor;
  /** Highlight color; defaults to primary. */
  accent?: HexColor;
  /** Text/icons placed on accent; derived from accent contrast (white or black) when omitted. */
  onAccent?: HexColor;
  /** Positive state color; neutral light/dark default chosen from background luminance. */
  positive?: HexColor;
  /** Warning state color; neutral light/dark default chosen from background luminance. */
  warning?: HexColor;
  /** Danger state color; neutral light/dark default chosen from background luminance. */
  danger?: HexColor;
  /** Informational state color; neutral light/dark default chosen from background luminance. */
  info?: HexColor;
  /** Categorical chart palette; derived from the palette when omitted. */
  chart?: HexColor[];
}

/**
 * Font choices for the four logical roles. Values are built-in registered font
 * families ("MiSans", "Source Han Serif CN"), registry keys ("思源宋体") or file names.
 * Every omitted role defaults to MiSans; `strong()` always uses `emphasis`.
 */
export interface ThemeFontsInput {
  heading?: string;
  body?: string;
  emphasis?: string;
  mono?: string;
}

export interface DefineThemeOptions {
  /** Display name stored in the document. Defaults to "Deck theme". */
  name?: string;
  colors: ThemeColorsInput;
  fonts?: ThemeFontsInput;
}

export type { ThemeFontRole };

const COLOR_INPUT_KEYS: ReadonlySet<string> = new Set([...THEME_COLOR_TOKENS, "chart"]);
const DEFAULT_THEME_NAME = "Deck theme";

function fail(message: string): never {
  throw new Error(`defineTheme: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readHex(source: Record<string, unknown>, key: string, where: string, required: boolean): HexColor | undefined {
  const value = source[key];
  if (value === undefined) {
    if (required) fail(`${where}.${key} is required (expected a #RRGGBB hex color)`);
    return undefined;
  }
  if (!isStrictHex6(value)) {
    fail(`${where}.${key} must be a #RRGGBB hex color, received ${JSON.stringify(value)}`);
  }
  return value.toLowerCase();
}

function resolveFont(role: ThemeFontRole, ref: unknown): BuiltinFontMeta {
  if (ref === undefined) return findBuiltinFontMeta(DEFAULT_THEME_FONT_FAMILY)!;
  if (typeof ref !== "string" || !ref.trim()) {
    fail(`fonts.${role} must be a non-empty registered font family/key/file string, received ${JSON.stringify(ref)}`);
  }
  const meta = findBuiltinFontMeta(ref);
  if (!meta) {
    fail(
      `fonts.${role} references unknown font ${JSON.stringify(ref)}; use one of the ${27} built-in registered font families/keys/files (e.g. "MiSans", "Source Han Serif CN", "思源宋体", "LXGWWenKai-Regular.ttf")`,
    );
  }
  return meta;
}

function faceIdFor(meta: BuiltinFontMeta): string {
  return `lib.${meta.file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

function freezeDeep<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value as Record<string, unknown>)) freezeDeep(item);
  }
  return value;
}

/**
 * Author a complete deck theme from a small #RRGGBB palette and four logical font roles.
 * Returns a frozen, fully expanded Theme consumed by defineDeck()/compiler/Studio.
 * Invalid/missing colors or unknown fonts throw an Error naming the offending field.
 */
export function defineTheme(options: DefineThemeOptions): Theme {
  if (!isRecord(options)) fail("options must be an object with colors");
  for (const key of Object.keys(options)) {
    if (key !== "name" && key !== "colors" && key !== "fonts") fail(`unknown option ${JSON.stringify(key)} (supported: name, colors, fonts)`);
  }
  if (options.name !== undefined && (typeof options.name !== "string" || !options.name.trim())) {
    fail(`name must be a non-empty string when provided, received ${JSON.stringify(options.name)}`);
  }
  if (!isRecord(options.colors)) fail("colors is required");
  const rawColors = options.colors as unknown as Record<string, unknown>;
  for (const key of Object.keys(rawColors)) {
    if (!COLOR_INPUT_KEYS.has(key)) fail(`unknown color token colors.${key} (supported: ${[...COLOR_INPUT_KEYS].join(", ")})`);
  }
  const required: Record<string, HexColor> = {};
  for (const key of REQUIRED_THEME_COLOR_TOKENS) required[key] = readHex(rawColors, key, "colors", true)!;
  const optional: Record<string, HexColor | undefined> = {};
  for (const key of OPTIONAL_THEME_COLOR_TOKENS) optional[key] = readHex(rawColors, key, "colors", false);

  const background = required.background!;
  const primary = required.primary!;
  const accent = optional.accent ?? primary;
  const states = defaultStateColors(background);
  const palette: ThemePalette = {
    background,
    surface: required.surface!,
    text: required.text!,
    muted: required.muted!,
    primary,
    onPrimary: required.onPrimary!,
    accent,
    onAccent: optional.onAccent ?? deriveOnAccent(accent),
    border: required.border!,
    positive: optional.positive ?? states.positive,
    warning: optional.warning ?? states.warning,
    danger: optional.danger ?? states.danger,
    info: optional.info ?? states.info,
  };

  let chart: HexColor[] | undefined;
  if (rawColors.chart !== undefined) {
    if (!Array.isArray(rawColors.chart) || rawColors.chart.length === 0) fail("colors.chart must be a non-empty array of #RRGGBB colors");
    chart = rawColors.chart.map((value, index) => {
      if (!isStrictHex6(value)) fail(`colors.chart[${index}] must be a #RRGGBB hex color, received ${JSON.stringify(value)}`);
      return value.toLowerCase();
    });
  }

  if (options.fonts !== undefined && !isRecord(options.fonts)) fail("fonts must be an object with optional heading/body/emphasis/mono roles");
  const rawFonts = (options.fonts ?? {}) as Record<string, unknown>;
  for (const key of Object.keys(rawFonts)) {
    if (!(THEME_FONT_ROLES as readonly string[]).includes(key)) fail(`unknown font role fonts.${key} (supported: ${THEME_FONT_ROLES.join(", ")})`);
  }

  const fontFaces: Theme["fontFaces"] = {};
  const fontStacks: Theme["fontStacks"] = {};
  for (const role of THEME_FONT_ROLES) {
    const meta = resolveFont(role, rawFonts[role]);
    const faceId = faceIdFor(meta);
    if (!fontFaces[faceId]) {
      fontFaces[faceId] = {
        id: faceId,
        family: meta.family,
        weight: meta.weight,
        style: meta.italic ? "italic" : "normal",
        format: builtinFontFormat(meta),
        source: `builtin:${meta.file}`,
        embed: true,
      };
    }
    fontStacks[role] = { latin: faceId, cjk: faceId };
  }

  const scheme = deriveThemeScheme(palette, chart);
  const theme: Theme = {
    name: options.name?.trim() ?? DEFAULT_THEME_NAME,
    colors: { default: scheme },
    defaultScheme: "default",
    fontFaces,
    fontStacks,
    type: {
      display: { font: "heading", size: 72, color: "text", lineHeight: 1.12, tracking: -1.0 },
      h1: { font: "heading", size: 48, color: "text", lineHeight: 1.2, tracking: -0.5 },
      h2: { font: "heading", size: 34, color: "text", lineHeight: 1.28, tracking: -0.2 },
      h3: { font: "heading", size: 24, color: "text", lineHeight: 1.32 },
      eyebrow: { font: "emphasis", size: 14, color: "accent", lineHeight: 1.35, tracking: 2.0 },
      lead: { font: "body", size: 26, color: "text", lineHeight: 1.55 },
      body: { font: "body", size: 20, color: "text", lineHeight: 1.62 },
      small: { font: "body", size: 16, color: "text", lineHeight: 1.5 },
      caption: { font: "body", size: 13, color: "muted", lineHeight: 1.45 },
      metric: { font: "emphasis", size: 50, color: "text", lineHeight: 1.05 },
      tableHeader: { font: "emphasis", size: 15, color: "onPrimary", lineHeight: 1.35 },
      tableBody: { font: "body", size: 15, color: "text", lineHeight: 1.4 },
    },
    marks: {
      strong: { font: "emphasis", color: "text" },
      em: { italic: true },
      accent: { color: "accent" },
      muted: { color: "muted" },
      code: { font: "mono", color: "text" },
      underline: { underline: true },
    },
    space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48, huge: 64 },
    radius: { none: 0, sm: 4, md: 12, lg: 20, xl: 28, pill: 9999 },
    stroke: { hairline: 1, regular: 1.5, strong: 2 },
    shadows: {
      soft: { color: "#000000", blur: 24, offsetX: 0, offsetY: 8, opacity: 0.08 },
      lifted: { color: "#000000", blur: 36, offsetX: 0, offsetY: 14, opacity: 0.12 },
    },
    data: {
      chart: {
        fontStack: "body",
        titleSize: 20,
        labelSize: 13,
        axisSize: 12,
        legendSize: 13,
        titleColor: "text",
        labelColor: "text",
        axisColor: "muted",
        gridColor: "border",
      },
      table: {
        headerBackground: "primary",
        headerColor: "onPrimary",
        cellBackground: "surface",
        stripeBackground: "background",
        borderColor: "border",
        borderWidth: 1,
        paddingX: 14,
        paddingY: 10,
        bodyRole: "tableBody",
        headerRole: "tableHeader",
      },
    },
  };
  return freezeDeep(theme);
}

/** Read the resolved public palette of a theme's scheme (defaults to the deck's single default scheme). */
export function getThemePalette(theme: Theme, schemeName?: string): ThemePalette {
  const scheme = theme.colors[schemeName ?? theme.defaultScheme] ?? Object.values(theme.colors)[0];
  if (!scheme) throw new Error(`主题没有配色方案：${schemeName ?? theme.defaultScheme}`);
  return { ...scheme.tokens };
}

/**
 * Return a new frozen theme with one public palette token updated. Derived chart pools are
 * recomputed unless the author supplied an explicit colors.chart palette, which is preserved.
 */
export function applyThemePaletteColor(theme: Theme, schemeName: string, token: ThemeColorToken, value: HexColor): Theme {
  if (!isStrictHex6(value)) throw new Error(`applyThemePaletteColor: ${token} must be a #RRGGBB hex color, received ${JSON.stringify(value)}`);
  const scheme = theme.colors[schemeName];
  if (!scheme) throw new Error(`主题配色方案不存在：${schemeName}`);
  const next = structuredClone(theme) as Theme;
  const nextScheme = next.colors[schemeName]!;
  const tokens = { ...nextScheme.tokens, [token]: value.toLowerCase() } as ThemePalette;
  next.colors[schemeName] = deriveThemeScheme(tokens, nextScheme.chartOverride);
  return freezeDeep(next);
}
