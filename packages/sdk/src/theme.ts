import { DEFAULT_THEME_PARTS } from "@faslide/contracts";
import type { PatternPreset } from "@faslide/contracts";
export type HexColor = `#${string}`;

export interface ThemeRef<Path extends string> {
  readonly $theme: string;
  readonly $path: Path;
}

export type ColorRef = ThemeRef<`colors.${string}`>;
export type FontRef = ThemeRef<`fonts.${string}`>;
export type SpacingRef = ThemeRef<`spacing.${string}`>;
export type RadiusRef = ThemeRef<`radii.${string}`>;
export type StrokeWidthRef = ThemeRef<`strokeWidths.${string}`>;
export type ShadowRef = ThemeRef<`shadows.${string}`>;
export type TextStyleRef = ThemeRef<`textStyles.${string}`>;
export type ShapeStyleRef = ThemeRef<`shapeStyles.${string}`>;
export type TableStyleRef = ThemeRef<`tableStyles.${string}`>;
export type ChartStyleRef = ThemeRef<`chartStyles.${string}`>;

export type ColorValue = HexColor | ColorRef;
export type FontValue = FontRef;
export type SpacingValue = number | SpacingRef;
export type RadiusValue = number | RadiusRef;
export type StrokeWidthValue = number | StrokeWidthRef;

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

export interface RadialGradientFill {
  kind: "radialGradient";
  stops: readonly LinearGradientStop[];
  /** Focus position relative to the shape bounds (0..1); defaults to the center. */
  focus?: { x: number; y: number };
}

export interface PatternFill {
  kind: "pattern";
  pattern: PatternPreset;
  foreground: ColorValue;
  background: ColorValue;
}

export type FillValue = ColorValue | SolidFill | LinearGradientFill | RadialGradientFill | PatternFill | "none";

export type StrokeLinecap = "butt" | "round" | "square";
export type StrokeLinejoin = "miter" | "round" | "bevel";

export interface StrokeDescriptor {
  color: ColorValue;
  width?: StrokeWidthValue;
  dasharray?: string;
  opacity?: number;
  linecap?: StrokeLinecap;
  linejoin?: StrokeLinejoin;
}

export type StrokeValue = ColorValue | StrokeDescriptor | "none";

export interface ShadowDescriptor {
  color: ColorValue;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}

export type ShadowValue = ShadowDescriptor | ShadowRef | "none";

export interface GlowDescriptor {
  color: ColorValue;
  radius: number;
  opacity?: number;
}

export type GlowValue = GlowDescriptor | "none";

export interface PaddingSide {
  top?: SpacingValue;
  right?: SpacingValue;
  bottom?: SpacingValue;
  left?: SpacingValue;
}

export type Padding = SpacingValue | PaddingSide;

export interface TextStyleInput {
  base?: TextStyleRef;
  fontFamily?: FontValue;
  fontSize?: number;
  fontWeight?: number | "normal" | "bold";
  fontStyle?: "normal" | "italic";
  lineHeight?: number;
  letterSpacing?: number;
  color?: ColorValue;
  textDecoration?: "none" | "underline" | "line-through";
}

export type TextStyleLike = TextStyleInput | TextStyleRef;

export interface ShapeStyleInput {
  base?: ShapeStyleRef;
  fill?: FillValue;
  stroke?: StrokeValue;
  boxShadow?: ShadowValue;
  glow?: GlowValue;
  borderRadius?: RadiusValue;
}

export type ShapeStyleLike = ShapeStyleInput | ShapeStyleRef;

export interface TableHeaderStyleInput {
  fill?: FillValue;
  textStyle?: TextStyleLike;
}

export interface TableBodyStyleInput {
  fill?: FillValue;
  textStyle?: TextStyleLike;
  stripeFill?: FillValue;
  stripeRows?: boolean;
}

export interface TableStyleInput {
  base?: TableStyleRef;
  header?: TableHeaderStyleInput;
  body?: TableBodyStyleInput;
  border?: StrokeValue;
  padding?: Padding;
}

export type TableStyleLike = TableStyleInput | TableStyleRef;

export interface ChartSurfaceStyle {
  fill?: FillValue;
  stroke?: StrokeValue;
  boxShadow?: ShadowValue;
}

export interface ChartGridStyle {
  color?: ColorValue;
  width?: StrokeWidthValue;
  dasharray?: string;
  visible?: boolean;
}

export interface ChartMarkerStyle {
  symbol?: "circle" | "square" | "diamond" | "triangle" | "none";
  size?: number;
}

export interface ChartSeriesStyle {
  fill?: FillValue;
  stroke?: StrokeValue;
  lineWidth?: StrokeWidthValue;
  dasharray?: string;
  gapWidth?: number;
  overlap?: number;
  marker?: ChartMarkerStyle;
}

export interface ChartDataLabelStyle {
  position?: "outEnd" | "inEnd" | "center" | "insideBase" | "t";
  showValue?: boolean;
  showCategoryName?: boolean;
  showSeriesName?: boolean;
  showPercent?: boolean;
  showBubbleSize?: boolean;
  numberFormat?: "number" | "percent" | "integer";
}

export interface ChartAxisStyle {
  visible?: boolean;
  line?: StrokeValue;
  ticks?: "none" | "outside" | "inside";
}

export interface ChartStyleInput {
  base?: ChartStyleRef;
  palette?: readonly ColorValue[];
  fontFamily?: FontValue;
  title?: TextStyleLike;
  label?: TextStyleLike;
  axis?: TextStyleLike;
  legend?: TextStyleLike;
  chartArea?: ChartSurfaceStyle;
  plotArea?: ChartSurfaceStyle;
  grid?: ChartGridStyle;
  axes?: { category?: ChartAxisStyle; value?: ChartAxisStyle };
  series?: ChartSeriesStyle;
  dataLabels?: ChartDataLabelStyle;
}

export type ChartStyleLike = ChartStyleInput | ChartStyleRef;

export type ThemeColorValue = string;
export type ThemeFontValue = string | { file: string };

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

export interface ThemeRadialGradientFill {
  kind: "radialGradient";
  stops: readonly ThemeLinearGradientStop[];
  focus?: { x: number; y: number };
}

export interface ThemePatternFill {
  kind: "pattern";
  pattern: PatternPreset;
  foreground: ThemeColorValue;
  background: ThemeColorValue;
}

export type ThemeFillValue = ThemeColorValue | ThemeSolidFill | ThemeLinearGradientFill | ThemeRadialGradientFill | ThemePatternFill | "none";

export interface ThemeStrokeDescriptor {
  color: ThemeColorValue;
  width?: StrokeWidthValue | string;
  dasharray?: string;
  opacity?: number;
  linecap?: StrokeLinecap;
  linejoin?: StrokeLinejoin;
}

export type ThemeStrokeValue = ThemeColorValue | ThemeStrokeDescriptor | "none";

export interface ThemeShadowDescriptor {
  color: ThemeColorValue;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}

export type ThemeShadowValue = ThemeShadowDescriptor | ShadowRef | string | "none";
export interface ThemeGlowDescriptor {
  color: ThemeColorValue;
  radius: number;
  opacity?: number;
}
export type ThemeGlowValue = ThemeGlowDescriptor | "none";
export type ThemePaddingSide = Partial<Record<"top" | "right" | "bottom" | "left", SpacingValue | string>>;
export type ThemePadding = SpacingValue | string | ThemePaddingSide;

export type ThemeTextStyleInput = Omit<TextStyleInput, "base" | "fontFamily" | "color"> & {
  base?: string | TextStyleRef;
  fontFamily?: string | FontRef;
  color?: ThemeColorValue;
};

export type ThemeTextStyleLike = ThemeTextStyleInput | TextStyleRef | string;

export interface ThemeShapeStyleInput {
  base?: string | ShapeStyleRef;
  fill?: ThemeFillValue;
  stroke?: ThemeStrokeValue;
  boxShadow?: ThemeShadowValue;
  glow?: ThemeGlowValue;
  borderRadius?: RadiusValue | string;
}

export interface ThemeTableHeaderStyleInput {
  fill?: ThemeFillValue;
  textStyle?: ThemeTextStyleLike;
}

export interface ThemeTableBodyStyleInput {
  fill?: ThemeFillValue;
  textStyle?: ThemeTextStyleLike;
  stripeFill?: ThemeFillValue;
  stripeRows?: boolean;
}

export interface ThemeTableStyleInput {
  base?: string | TableStyleRef;
  header?: ThemeTableHeaderStyleInput;
  body?: ThemeTableBodyStyleInput;
  border?: ThemeStrokeValue;
  padding?: ThemePadding;
}

export interface ThemeChartStyleInput {
  base?: string | ChartStyleRef;
  palette?: readonly ThemeColorValue[];
  fontFamily?: string | FontRef;
  title?: ThemeTextStyleLike;
  label?: ThemeTextStyleLike;
  axis?: ThemeTextStyleLike;
  legend?: ThemeTextStyleLike;
  chartArea?: { fill?: ThemeFillValue; stroke?: ThemeStrokeValue; boxShadow?: ThemeShadowValue };
  plotArea?: { fill?: ThemeFillValue; stroke?: ThemeStrokeValue; boxShadow?: ThemeShadowValue };
  grid?: { color?: ThemeColorValue; width?: StrokeWidthValue | string; dasharray?: string; visible?: boolean };
  axes?: {
    category?: { visible?: boolean; line?: ThemeStrokeValue; ticks?: "none" | "outside" | "inside" };
    value?: { visible?: boolean; line?: ThemeStrokeValue; ticks?: "none" | "outside" | "inside" };
  };
  series?: {
    fill?: ThemeFillValue;
    stroke?: ThemeStrokeValue;
    lineWidth?: StrokeWidthValue | string;
    dasharray?: string;
    gapWidth?: number;
    overlap?: number;
    marker?: { symbol?: "circle" | "square" | "diamond" | "triangle" | "none"; size?: number };
  };
  dataLabels?: {
    position?: "outEnd" | "inEnd" | "center" | "insideBase" | "t";
    showValue?: boolean;
    showCategoryName?: boolean;
    showSeriesName?: boolean;
    showPercent?: boolean;
    showBubbleSize?: boolean;
    numberFormat?: "number" | "percent" | "integer";
  };
}

export type FontDefinitionInput = ThemeFontValue;

export interface ShadowTokenInput {
  color: ThemeColorValue;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}

export interface ChartPalettesInput {
  categorical?: readonly ThemeColorValue[];
}

export interface ThemeDefinition {
  kind: "theme";
  id: string;
  name?: string;
  colors?: Record<string, HexColor>;
  fonts?: Record<string, FontDefinitionInput>;
  spacing?: Record<string, number>;
  radii?: Record<string, number>;
  strokeWidths?: Record<string, number>;
  shadows?: Record<string, ShadowTokenInput>;
  chartPalettes?: ChartPalettesInput;
  textStyles?: Record<string, ThemeTextStyleInput>;
  shapeStyles?: Record<string, ThemeShapeStyleInput>;
  tableStyles?: Record<string, ThemeTableStyleInput>;
  chartStyles?: Record<string, ThemeChartStyleInput>;
}

export type ThemeInput = Omit<ThemeDefinition, "kind" | "id"> & { id: string };

export type DefaultColorName = keyof typeof DEFAULT_THEME_PARTS.colors;
export type DefaultFontName = keyof typeof DEFAULT_THEME_PARTS.fonts;
export type DefaultTextStyleName = keyof typeof DEFAULT_THEME_PARTS.textStyles;
export type DefaultShapeStyleName = keyof typeof DEFAULT_THEME_PARTS.shapeStyles;
export type DefaultSpacingName = keyof typeof DEFAULT_THEME_PARTS.spacing;
export type DefaultRadiusName = keyof typeof DEFAULT_THEME_PARTS.radii;
export type DefaultStrokeWidthName = keyof typeof DEFAULT_THEME_PARTS.strokeWidths;
export type DefaultShadowName = keyof typeof DEFAULT_THEME_PARTS.shadows;

type NonNullish<T> = [T] extends [undefined] ? {} : NonNullable<T>;
type KeysOf<T> = keyof NonNullish<T> & string;

/** Key union of a Theme handle, combining built-in defaults with the keys defined by its input. */
export type ThemeColorKeys<T extends ThemeInput> = DefaultColorName | KeysOf<T["colors"]>;
export type ThemeFontKeys<T extends ThemeInput> = DefaultFontName | KeysOf<T["fonts"]>;
export type ThemeSpacingKeys<T extends ThemeInput> = DefaultSpacingName | KeysOf<T["spacing"]>;
export type ThemeRadiusKeys<T extends ThemeInput> = DefaultRadiusName | KeysOf<T["radii"]>;
export type ThemeStrokeWidthKeys<T extends ThemeInput> = DefaultStrokeWidthName | KeysOf<T["strokeWidths"]>;
export type ThemeShadowKeys<T extends ThemeInput> = DefaultShadowName | KeysOf<T["shadows"]>;
export type ThemeTextStyleKeys<T extends ThemeInput> = DefaultTextStyleName | KeysOf<T["textStyles"]>;
export type ThemeShapeStyleKeys<T extends ThemeInput> = DefaultShapeStyleName | KeysOf<T["shapeStyles"]>;

export interface Theme<T extends ThemeInput = ThemeInput> {
  readonly kind: "theme";
  readonly id: string;
  readonly definition: ThemeDefinition;
  readonly colors: { readonly [K in ThemeColorKeys<T>]: ColorRef };
  readonly fonts: { readonly [K in ThemeFontKeys<T>]: FontRef };
  readonly spacing: { readonly [K in ThemeSpacingKeys<T>]: SpacingRef };
  readonly radii: { readonly [K in ThemeRadiusKeys<T>]: RadiusRef };
  readonly strokeWidths: { readonly [K in ThemeStrokeWidthKeys<T>]: StrokeWidthRef };
  readonly shadows: { readonly [K in ThemeShadowKeys<T>]: ShadowRef };
  readonly textStyles: { readonly [K in ThemeTextStyleKeys<T>]: TextStyleRef };
  readonly shapeStyles: { readonly [K in ThemeShapeStyleKeys<T>]: ShapeStyleRef };
  readonly tableStyles: { readonly [K in KeysOf<T["tableStyles"]>]: TableStyleRef };
  readonly chartStyles: { readonly [K in KeysOf<T["chartStyles"]>]: ChartStyleRef };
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

function makeRefs(themeId: string, group: string, keys: readonly string[]): Record<string, ThemeRef<string>> {
  const out: Record<string, ThemeRef<string>> = Object.create(null);
  for (const key of keys) out[key] = Object.freeze({ $theme: themeId, $path: `${group}.${key}` });
  return Object.freeze(out);
}

/** Define a typed design-token theme. Handles expose only built-in and authored keys. */
export function defineTheme<const T extends ThemeInput>(input: T): Theme<T> {
  const source = (isRecord(input) ? input : {}) as unknown as Record<string, any>;
  const rawId = typeof source.id === "string" ? source.id.trim() : "";
  if (!rawId) throw new TypeError("defineTheme requires a non-empty id.");
  const id = rawId;
  const definition: ThemeDefinition = {
    kind: "theme",
    id,
    ...(source.name !== undefined ? { name: source.name as string } : {}),
    ...(source.colors !== undefined ? { colors: source.colors as Record<string, HexColor> } : {}),
    ...(source.fonts !== undefined ? { fonts: source.fonts as Record<string, FontDefinitionInput> } : {}),
    ...(source.spacing !== undefined ? { spacing: source.spacing as Record<string, number> } : {}),
    ...(source.radii !== undefined ? { radii: source.radii as Record<string, number> } : {}),
    ...(source.strokeWidths !== undefined ? { strokeWidths: source.strokeWidths as Record<string, number> } : {}),
    ...(source.shadows !== undefined ? { shadows: source.shadows as Record<string, ShadowTokenInput> } : {}),
    ...(source.chartPalettes !== undefined ? { chartPalettes: source.chartPalettes as ChartPalettesInput } : {}),
    ...(source.textStyles !== undefined ? { textStyles: source.textStyles as Record<string, ThemeTextStyleInput> } : {}),
    ...(source.shapeStyles !== undefined ? { shapeStyles: source.shapeStyles as Record<string, ThemeShapeStyleInput> } : {}),
    ...(source.tableStyles !== undefined ? { tableStyles: source.tableStyles as Record<string, ThemeTableStyleInput> } : {}),
    ...(source.chartStyles !== undefined ? { chartStyles: source.chartStyles as Record<string, ThemeChartStyleInput> } : {}),
  };

  const handle = {
    kind: "theme",
    id,
    definition: Object.freeze(definition),
    colors: makeRefs(id, "colors", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.colors), keysOf(definition.colors))),
    fonts: makeRefs(id, "fonts", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.fonts), keysOf(definition.fonts))),
    spacing: makeRefs(id, "spacing", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.spacing), keysOf(definition.spacing))),
    radii: makeRefs(id, "radii", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.radii), keysOf(definition.radii))),
    strokeWidths: makeRefs(id, "strokeWidths", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.strokeWidths), keysOf(definition.strokeWidths))),
    shadows: makeRefs(id, "shadows", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.shadows), keysOf(definition.shadows))),
    textStyles: makeRefs(id, "textStyles", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.textStyles), keysOf(definition.textStyles))),
    shapeStyles: makeRefs(id, "shapeStyles", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.shapeStyles), keysOf(definition.shapeStyles))),
    tableStyles: makeRefs(id, "tableStyles", keysOf(definition.tableStyles)),
    chartStyles: makeRefs(id, "chartStyles", keysOf(definition.chartStyles)),
  } as unknown as Theme<T>;
  return Object.freeze(handle);
}
