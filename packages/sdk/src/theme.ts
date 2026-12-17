/* Public authoring theme values. Semantic validation belongs to the compiler. */
import {
  AUTHOR_BRAND,
  COLOR_REF_HEX,
  COLOR_REF_PALETTE,
  DEFAULT_CHART_STYLES,
  DEFAULT_COLORS,
  DEFAULT_FONTS,
  DEFAULT_RADII,
  DEFAULT_SHADOWS,
  DEFAULT_SPACING,
  DEFAULT_STROKES,
  DEFAULT_SURFACE_STYLES,
  DEFAULT_TABLE_STYLES,
  DEFAULT_TEXT_STYLES,
  REF_BRAND,
  THEME_BRAND,
  THEME_DEFINITION,
} from "./theme-defaults";

export type HexColor = `#${string}`;
export type StrokeDash = "solid" | "dash" | "dot";
export type ArrowType = "none" | "triangle" | "stealth" | "diamond" | "oval";

/* -------------------------------------------------------------------------- */
/* Opaque theme references                                                     */
/* -------------------------------------------------------------------------- */

export interface ColorRef<Name extends string = string> {
  readonly kind: "color";
  readonly name: Name;
  readonly theme: Theme;
}
export interface FontRef<Name extends string = string> {
  readonly kind: "font";
  readonly name: Name;
  readonly theme: Theme;
}
export interface NumberRef<K extends "spacing" | "radius" | "strokeWidth" = "spacing", Name extends string = string> {
  readonly kind: K;
  readonly name: Name;
  readonly theme: Theme;
}
export type SpacingRef = NumberRef<"spacing">;
export type RadiusRef = NumberRef<"radius">;
export type StrokeWidthRef = NumberRef<"strokeWidth">;
export interface ShadowRef<Name extends string = string> {
  readonly kind: "shadow";
  readonly name: Name;
  readonly theme: Theme;
}
export interface TextStyleRef<Name extends string = string> {
  readonly kind: "textStyle";
  readonly name: Name;
  readonly theme: Theme;
}
export interface SurfaceStyleRef<Name extends string = string> {
  readonly kind: "surfaceStyle";
  readonly name: Name;
  readonly theme: Theme;
}
export interface TableStyleRef<Name extends string = string> {
  readonly kind: "tableStyle";
  readonly name: Name;
  readonly theme: Theme;
}
export interface ChartStyleRef<Name extends string = string> {
  readonly kind: "chartStyle";
  readonly name: Name;
  readonly theme: Theme;
}

/* -------------------------------------------------------------------------- */
/* Plain drawing values                                                       */
/* -------------------------------------------------------------------------- */

export type ColorValue = HexColor | ColorRef;

export interface SolidFill {
  color: ColorValue;
  opacity?: number;
}
export interface LinearGradientStop {
  position: number;
  color: ColorValue;
  opacity?: number;
}
export interface LinearGradientFill {
  kind: "linearGradient";
  angle: number;
  stops: readonly LinearGradientStop[];
}
export type FillValue = ColorValue | SolidFill | LinearGradientFill | null;

export interface StrokeDescriptor {
  color: ColorValue;
  width?: number | StrokeWidthRef;
  dash?: StrokeDash;
  opacity?: number;
}
export type StrokeValue = ColorValue | StrokeDescriptor | null;

export interface ShadowDescriptor {
  color: ColorValue;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}
export type ShadowValue = ShadowDescriptor | ShadowRef | null;

/** Theme-local mirror types. Bare token strings are legal only inside defineTheme. */
export type ThemeColorValue = string | ColorRef;

export interface ThemeSolidFill {
  color: ThemeColorValue;
  opacity?: number;
}
export interface ThemeLinearGradientStop {
  position: number;
  color: ThemeColorValue;
  opacity?: number;
}
export interface ThemeLinearGradientFill {
  kind: "linearGradient";
  angle: number;
  stops: readonly ThemeLinearGradientStop[];
}
export type ThemeFillValue = ThemeColorValue | ThemeSolidFill | ThemeLinearGradientFill | null;

export interface ThemeStrokeDescriptor {
  color: ThemeColorValue;
  width?: number | StrokeWidthRef | string;
  dash?: StrokeDash;
  opacity?: number;
}
export type ThemeStrokeValue = ThemeColorValue | ThemeStrokeDescriptor | null;

export interface ThemeShadowDescriptor {
  color: ThemeColorValue;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}
export type ThemeShadowValue = ThemeShadowDescriptor | ShadowRef | string | null;

/* -------------------------------------------------------------------------- */
/* Typography                                                                 */
/* -------------------------------------------------------------------------- */

export interface TextStyleInput {
  font?: FontRef;
  size?: number;
  /** Unitless multiplier of the effective font size. */
  lineHeight?: number;
  tracking?: number;
  color?: ColorValue;
  italic?: boolean;
  underline?: boolean;
}
export type TextStyleLike = TextStyleInput | TextStyleRef;

export type ThemeTextStyleInput = Omit<TextStyleInput, "font" | "color"> & {
  /** Theme font role name (or a same-theme FontRef). */
  font?: string | FontRef;
  /** #RRGGBB, theme color token name, or a same-theme ColorRef. */
  color?: ThemeColorValue;
};
/** A bare string names an existing theme text role and is valid only inside defineTheme. */
export type ThemeTextStyleLike = ThemeTextStyleInput | TextStyleRef | string;

/* -------------------------------------------------------------------------- */
/* Surface, table and chart styles                                            */
/* -------------------------------------------------------------------------- */

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export type InsetsInput = number | SpacingRef | Partial<Insets>;
export type ThemeInsetsInput =
  | number
  | SpacingRef
  | string
  | Partial<Record<keyof Insets, number | SpacingRef | string>>;

export interface SurfaceStyleInput {
  fill?: FillValue;
  stroke?: StrokeValue;
  shadow?: ShadowValue;
  radius?: number | RadiusRef;
  padding?: InsetsInput;
}
export type SurfaceStyleLike = SurfaceStyleInput | SurfaceStyleRef;

export interface ThemeSurfaceStyleInput {
  fill?: ThemeFillValue;
  stroke?: ThemeStrokeValue;
  shadow?: ThemeShadowValue;
  radius?: number | RadiusRef | string;
  padding?: ThemeInsetsInput;
}

export interface TableHeaderStyleInput {
  fill?: FillValue;
  text?: TextStyleLike;
}
export interface TableBodyStyleInput {
  fill?: FillValue;
  text?: TextStyleLike;
  stripeFill?: FillValue;
  stripeRows?: boolean;
}
export interface CellPaddingAxes {
  horizontal?: number | SpacingRef;
  vertical?: number | SpacingRef;
}
export type CellPaddingInput = number | SpacingRef | CellPaddingAxes;
export interface TableStyleInput {
  header?: TableHeaderStyleInput;
  body?: TableBodyStyleInput;
  border?: StrokeValue;
  cellPadding?: CellPaddingInput;
}
export type TableStyleLike = TableStyleInput | TableStyleRef;

export interface ThemeTableHeaderStyleInput {
  fill?: ThemeFillValue;
  text?: ThemeTextStyleLike;
}
export interface ThemeTableBodyStyleInput {
  fill?: ThemeFillValue;
  text?: ThemeTextStyleLike;
  stripeFill?: ThemeFillValue;
  stripeRows?: boolean;
}
export interface ThemeCellPaddingAxes {
  horizontal?: number | SpacingRef | string;
  vertical?: number | SpacingRef | string;
}
export type ThemeCellPaddingInput = number | SpacingRef | string | ThemeCellPaddingAxes;
export interface ThemeTableStyleInput {
  header?: ThemeTableHeaderStyleInput;
  body?: ThemeTableBodyStyleInput;
  border?: ThemeStrokeValue;
  cellPadding?: ThemeCellPaddingInput;
}

export interface ChartStyleInput {
  /** Categorical series palette. */
  palette?: readonly ColorValue[];
  font?: FontRef;
  title?: TextStyleLike;
  label?: TextStyleLike;
  axis?: TextStyleLike;
  legend?: TextStyleLike;
  titleSize?: number;
  labelSize?: number;
  axisSize?: number;
  legendSize?: number;
  titleColor?: ColorValue;
  labelColor?: ColorValue;
  axisColor?: ColorValue;
  legendColor?: ColorValue;
  gridColor?: ColorValue;
}
export type ChartStyleLike = ChartStyleInput | ChartStyleRef;

export interface ThemeChartStyleInput {
  palette?: readonly ThemeColorValue[];
  font?: string | FontRef;
  title?: ThemeTextStyleLike;
  label?: ThemeTextStyleLike;
  axis?: ThemeTextStyleLike;
  legend?: ThemeTextStyleLike;
  titleSize?: number;
  labelSize?: number;
  axisSize?: number;
  legendSize?: number;
  titleColor?: ThemeColorValue;
  labelColor?: ThemeColorValue;
  axisColor?: ThemeColorValue;
  legendColor?: ThemeColorValue;
  gridColor?: ThemeColorValue;
}

/* -------------------------------------------------------------------------- */
/* Theme input and handles                                                    */
/* -------------------------------------------------------------------------- */

export type FontDefinitionInput = string | { file: string };

export interface ShadowTokenInput {
  color: ThemeColorValue;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}
export interface ChartPalettesInput {
  categorical?: readonly HexColor[];
}

export interface ThemeInput {
  name?: string;
  colors: Record<string, string>;
  fonts?: Record<string, FontDefinitionInput>;
  spacing?: Record<string, number>;
  radii?: Record<string, number>;
  strokeWidths?: Record<string, number>;
  shadows?: Record<string, ShadowTokenInput>;
  chartPalettes?: ChartPalettesInput;
  textStyles?: Record<string, ThemeTextStyleInput>;
  surfaceStyles?: Record<string, ThemeSurfaceStyleInput>;
  tableStyles?: Record<string, ThemeTableStyleInput>;
  chartStyles?: Record<string, ThemeChartStyleInput>;
}
export type DefineThemeInput = ThemeInput;

export type DefaultColorName =
  | "background" | "surface" | "text" | "muted" | "primary" | "onPrimary"
  | "accent" | "onAccent" | "border" | "positive" | "warning" | "danger" | "info";
export type DefaultFontName = "heading" | "body" | "emphasis" | "mono";
export type DefaultTextStyleName =
  | "display" | "h1" | "h2" | "h3" | "eyebrow" | "lead" | "body" | "small"
  | "caption" | "metric" | "tableHeader" | "tableBody";
export type DefaultSurfaceStyleName = "card" | "plain";
export type DefaultSpacingName = "xs" | "sm" | "md" | "lg" | "xl" | "xxl" | "huge";
export type DefaultRadiusName = "none" | "sm" | "md" | "lg" | "xl" | "pill";
export type DefaultStrokeWidthName = "hairline" | "regular" | "strong";
export type DefaultShadowName = "soft" | "lifted";

export interface Theme {
  readonly name: string;
  readonly colors: Readonly<Record<string, ColorRef>> & Record<DefaultColorName, ColorRef>;
  readonly fonts: Readonly<Record<string, FontRef>> & Partial<Record<DefaultFontName, FontRef>>;
  readonly spacing: Readonly<Record<string, SpacingRef>> & Partial<Record<DefaultSpacingName, SpacingRef>>;
  readonly radii: Readonly<Record<string, RadiusRef>> & Partial<Record<DefaultRadiusName, RadiusRef>>;
  readonly strokeWidths: Readonly<Record<string, StrokeWidthRef>> & Partial<Record<DefaultStrokeWidthName, StrokeWidthRef>>;
  readonly shadows: Readonly<Record<string, ShadowRef>> & Partial<Record<DefaultShadowName, ShadowRef>>;
  readonly chartPalettes: { readonly categorical: readonly ColorRef[] };
  readonly textStyles: Readonly<Record<string, TextStyleRef>> & Partial<Record<DefaultTextStyleName, TextStyleRef>>;
  readonly surfaceStyles: Readonly<Record<string, SurfaceStyleRef>> & Partial<Record<DefaultSurfaceStyleName, SurfaceStyleRef>>;
  readonly tableStyles: Readonly<Record<string, TableStyleRef>>;
  readonly chartStyles: Readonly<Record<string, ChartStyleRef>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function keysOf(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value) : [];
}

function uniqueKeys(...groups: readonly (readonly string[])[]): string[] {
  return [...new Set(groups.flat())];
}

/** Pure construction: semantic validation belongs to the compiler. */
export function defineTheme(input: ThemeInput): Theme {
  const config: Record<string, unknown> = isRecord(input) ? input : {};
  const rawName = typeof config.name === "string" ? config.name.trim() : "";
  const theme = { name: rawName || "Deck theme" } as Record<string, unknown>;
  const self = theme as unknown as Theme;

  const tokenMap = <T>(kind: string, keys: readonly string[], kinds: readonly string[] = []): Readonly<Record<string, T>> => {
    const map = Object.create(null) as Record<string, T>;
    keys.forEach((name, index) => {
      const handle: Record<string | symbol, unknown> = { kind: kinds[index] ?? kind, name, theme: self };
      Object.defineProperty(handle, REF_BRAND, { value: self, enumerable: false });
      map[name] = Object.freeze(handle) as unknown as T;
    });
    return Object.freeze(map);
  };

  const colorKeys = uniqueKeys(Object.keys(DEFAULT_COLORS), keysOf(config.colors));
  const colorHandles = new Map<string, ColorRef>();
  const getColorHandle = (name: string): ColorRef => {
    let handle = colorHandles.get(name);
    if (!handle) {
      const value: Record<string | symbol, unknown> = { kind: "color", name, theme: self };
      Object.defineProperty(value, REF_BRAND, { value: self, enumerable: false });
      handle = Object.freeze(value) as unknown as ColorRef;
      colorHandles.set(name, handle);
    }
    return handle;
  };
  theme.colors = new Proxy(Object.create(null) as Record<string, ColorRef>, {
    get(_target, property) {
      return typeof property === "string" ? getColorHandle(property) : undefined;
    },
    ownKeys() {
      return [...colorKeys];
    },
    getOwnPropertyDescriptor(_target, property) {
      return typeof property === "string" && colorKeys.includes(property)
        ? { configurable: true, enumerable: true, writable: false, value: getColorHandle(property) }
        : undefined;
    },
  });
  theme.fonts = tokenMap<FontRef>("font", uniqueKeys(Object.keys(DEFAULT_FONTS), keysOf(config.fonts)));
  theme.spacing = tokenMap<SpacingRef>("spacing", uniqueKeys(Object.keys(DEFAULT_SPACING), keysOf(config.spacing)));
  theme.radii = tokenMap<RadiusRef>("radius", uniqueKeys(Object.keys(DEFAULT_RADII), keysOf(config.radii)));
  theme.strokeWidths = tokenMap<StrokeWidthRef>("strokeWidth", uniqueKeys(Object.keys(DEFAULT_STROKES), keysOf(config.strokeWidths)));
  theme.shadows = tokenMap<ShadowRef>("shadow", uniqueKeys(Object.keys(DEFAULT_SHADOWS), keysOf(config.shadows)));
  theme.textStyles = tokenMap<TextStyleRef>("textStyle", uniqueKeys(Object.keys(DEFAULT_TEXT_STYLES), keysOf(config.textStyles)));
  theme.surfaceStyles = tokenMap<SurfaceStyleRef>("surfaceStyle", uniqueKeys(Object.keys(DEFAULT_SURFACE_STYLES), keysOf(config.surfaceStyles)));
  theme.tableStyles = tokenMap<TableStyleRef>("tableStyle", uniqueKeys(Object.keys(DEFAULT_TABLE_STYLES), keysOf(config.tableStyles)));
  theme.chartStyles = tokenMap<ChartStyleRef>("chartStyle", uniqueKeys(Object.keys(DEFAULT_CHART_STYLES), keysOf(config.chartStyles)));

  const paletteConfig = isRecord(config.chartPalettes) && Array.isArray(config.chartPalettes.categorical)
    ? config.chartPalettes.categorical
    : [];
  const paletteHandles = paletteConfig.map((hex, index) => {
    const value: Record<string | symbol, unknown> = { kind: "color", name: String(index), theme: self };
    Object.defineProperty(value, REF_BRAND, { value: self, enumerable: false });
    Object.defineProperty(value, COLOR_REF_HEX, { value: hex, enumerable: false });
    Object.defineProperty(value, COLOR_REF_PALETTE, { value: "categorical", enumerable: false });
    return Object.freeze(value) as unknown as ColorRef;
  });
  theme.chartPalettes = Object.freeze({ categorical: Object.freeze(paletteHandles) });

  Object.defineProperty(theme, THEME_BRAND, { value: true, enumerable: false });
  Object.defineProperty(theme, AUTHOR_BRAND, { value: "theme", enumerable: false });
  Object.defineProperty(theme, THEME_DEFINITION, { value: input, enumerable: false });
  return Object.freeze(theme) as unknown as Theme;
}
