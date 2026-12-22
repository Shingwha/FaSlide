import type { Point3D } from "./primitives";
import { DEFAULT_THEME_PARTS } from "./theme-defaults";
export type HexColor = `#${string}`;

export interface ThemeRef<Path extends string = string> {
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
export type Model3DStyleRef = ThemeRef<`modelStyles.${string}`>;

export type ColorValue = HexColor | ThemeRef;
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

export type FillValue = ColorValue | SolidFill | LinearGradientFill | "none";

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
  borderRadius?: RadiusValue;
  padding?: Padding;
}

export type ShapeStyleLike = ShapeStyleInput | ShapeStyleRef;

export interface PictureStyleInput {
  stroke?: StrokeValue;
  boxShadow?: ShadowValue;
  borderRadius?: RadiusValue;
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

export interface TableStyleInput {
  base?: TableStyleRef;
  header?: TableHeaderStyleInput;
  body?: TableBodyStyleInput;
  border?: StrokeValue;
  padding?: Padding;
}

export type TableStyleLike = TableStyleInput | TableStyleRef;

export interface ChartStyleInput {
  base?: ChartStyleRef;
  palette?: readonly ColorValue[];
  fontFamily?: FontValue;
  title?: TextStyleLike;
  label?: TextStyleLike;
  axis?: TextStyleLike;
  legend?: TextStyleLike;
  grid?: { color?: ColorValue };
}

export type ChartStyleLike = ChartStyleInput | ChartStyleRef;

export type Model3DColorMode = "source" | "theme" | "mono";
export type Model3DSurfaceMode = "solid" | "clay" | "xray";
export type Model3DEdgeMode = "none" | "feature" | "all";
export type Model3DLightingPreset = "flat" | "studio" | "dramatic";
export type Model3DShadowPreset = "none" | "soft" | "ground";
export type Model3DAtmospherePreset = "none" | "mist";

export interface ResolvedModel3DRenderSettings {
  material: {
    shadeSteps: number;
    backfaceCull: boolean;
    opacity: number;
  };
  lighting: {
    key: Point3D;
    fill: Point3D;
    rim: Point3D;
    ambient: number;
    keyIntensity: number;
    fillIntensity: number;
    rimIntensity: number;
    specular: number;
    shininess: number;
  };
  edges: {
    color: HexColor;
    width: number;
    opacity: number;
    featureAngle: number;
    hiddenLines: boolean;
    silhouette: boolean;
    depthWeight: number;
  };
  shadow: {
    color: HexColor;
    opacity: number;
    offsetX: number;
    offsetY: number;
    layers: number;
    spread: number;
    ground: {
      enabled: boolean;
      opacity: number;
      layers: number;
      scale: number;
    };
  };
  atmosphere: {
    color: HexColor;
    density: number;
  };
}

export interface Model3DAdvancedSettings {
  material?: Partial<ResolvedModel3DRenderSettings["material"]>;
  lighting?: Partial<ResolvedModel3DRenderSettings["lighting"]>;
  edges?: Partial<ResolvedModel3DRenderSettings["edges"]>;
  shadow?: Omit<Partial<ResolvedModel3DRenderSettings["shadow"]>, "ground"> & {
    ground?: Partial<ResolvedModel3DRenderSettings["shadow"]["ground"]>;
  };
  atmosphere?: Partial<ResolvedModel3DRenderSettings["atmosphere"]>;
}

export interface Model3DStyleInput {
  base?: Model3DStyleRef;
  color?: Model3DColorMode;
  surface?: Model3DSurfaceMode;
  edges?: Model3DEdgeMode;
  lighting?: Model3DLightingPreset;
  shadow?: Model3DShadowPreset;
  atmosphere?: Model3DAtmospherePreset;
  palette?: readonly ColorValue[];
}

export type Model3DStyleLike = Model3DStyleInput | Model3DStyleRef;

export interface ResolvedModel3DStyle extends ResolvedModel3DRenderSettings {
  color: { mode: Model3DColorMode; palette: string[] };
  surface: { mode: Model3DSurfaceMode };
  edges: ResolvedModel3DRenderSettings["edges"] & { mode: Model3DEdgeMode };
  lighting: ResolvedModel3DRenderSettings["lighting"] & { preset: Model3DLightingPreset };
  shadow: ResolvedModel3DRenderSettings["shadow"] & { preset: Model3DShadowPreset };
  atmosphere: ResolvedModel3DRenderSettings["atmosphere"] & { preset: Model3DAtmospherePreset };
}

export interface ThemeModel3DStyleInput {
  base?: string | Model3DStyleRef;
  color?: Model3DColorMode;
  surface?: Model3DSurfaceMode;
  edges?: Model3DEdgeMode;
  lighting?: Model3DLightingPreset;
  shadow?: Model3DShadowPreset;
  atmosphere?: Model3DAtmospherePreset;
  palette?: readonly ThemeColorValue[];
  advanced?: Model3DAdvancedSettings;
}

export type DefaultModel3DStyleName = "plain" | "technical" | "clay" | "xray" | "hero";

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

export type ThemeFillValue = ThemeColorValue | ThemeSolidFill | ThemeLinearGradientFill | "none";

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
  borderRadius?: RadiusValue | string;
  padding?: ThemePadding;
}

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
  grid?: { color?: ThemeColorValue };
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
  categorical?: readonly HexColor[];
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
  modelStyles?: Record<string, ThemeModel3DStyleInput>;
}

export type ThemeInput = Omit<ThemeDefinition, "kind" | "id"> & { id?: string };

export type DefaultColorName =
  | "background" | "surface" | "text" | "muted" | "primary" | "onPrimary"
  | "accent" | "onAccent" | "border" | "positive" | "warning" | "danger" | "info";
export type DefaultFontName = "heading" | "body" | "emphasis" | "mono";
export type DefaultTextStyleName =
  | "display" | "h1" | "h2" | "h3" | "eyebrow" | "lead" | "body" | "small"
  | "caption" | "metric" | "tableHeader" | "tableBody";
export type DefaultShapeStyleName = "card" | "plain";
export type DefaultSpacingName = "xs" | "sm" | "md" | "lg" | "xl" | "xxl" | "huge";
export type DefaultRadiusName = "none" | "sm" | "md" | "lg" | "xl" | "pill";
export type DefaultStrokeWidthName = "hairline" | "regular" | "strong";
export type DefaultShadowName = "soft" | "lifted";

export interface Theme {
  readonly kind: "theme";
  readonly id: string;
  readonly definition: ThemeDefinition;
  readonly colors: Readonly<Record<string, ColorRef>> & Record<DefaultColorName, ColorRef>;
  readonly fonts: Readonly<Record<string, FontRef>> & Record<DefaultFontName, FontRef>;
  readonly spacing: Readonly<Record<string, SpacingRef>> & Record<DefaultSpacingName, SpacingRef>;
  readonly radii: Readonly<Record<string, RadiusRef>> & Record<DefaultRadiusName, RadiusRef>;
  readonly strokeWidths: Readonly<Record<string, StrokeWidthRef>> & Record<DefaultStrokeWidthName, StrokeWidthRef>;
  readonly shadows: Readonly<Record<string, ShadowRef>> & Record<DefaultShadowName, ShadowRef>;
  readonly chartPalettes: { readonly categorical: readonly ThemeRef[] };
  readonly textStyles: Readonly<Record<string, TextStyleRef>> & Record<DefaultTextStyleName, TextStyleRef>;
  readonly shapeStyles: Readonly<Record<string, ShapeStyleRef>> & Record<DefaultShapeStyleName, ShapeStyleRef>;
  readonly tableStyles: Readonly<Record<string, TableStyleRef>>;
  readonly chartStyles: Readonly<Record<string, ChartStyleRef>>;
  readonly modelStyles: Readonly<Record<string, Model3DStyleRef>> & Record<DefaultModel3DStyleName, Model3DStyleRef>;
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

function makeRefs(themeId: string, group: string, keys: readonly string[]): Record<string, ThemeRef> {
  const out: Record<string, ThemeRef> = Object.create(null);
  for (const key of keys) out[key] = Object.freeze({ $theme: themeId, $path: `${group}.${key}` });
  return Object.freeze(out);
}

export function Theme(input: ThemeInput): Theme {
  const source = isRecord(input) ? input : {};
  const id = typeof source.id === "string" && source.id.trim() ? source.id.trim() : "default";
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
    ...(source.modelStyles !== undefined ? { modelStyles: source.modelStyles as Record<string, ThemeModel3DStyleInput> } : {}),
  };

  const palette = definition.chartPalettes?.categorical ?? [];
  const handle: Theme = {
    kind: "theme",
    id,
    definition: Object.freeze(definition),
    colors: makeRefs(id, "colors", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.colors), keysOf(definition.colors))) as Theme["colors"],
    fonts: makeRefs(id, "fonts", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.fonts), keysOf(definition.fonts))) as Theme["fonts"],
    spacing: makeRefs(id, "spacing", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.spacing), keysOf(definition.spacing))) as Theme["spacing"],
    radii: makeRefs(id, "radii", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.radii), keysOf(definition.radii))) as Theme["radii"],
    strokeWidths: makeRefs(id, "strokeWidths", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.strokeWidths), keysOf(definition.strokeWidths))) as Theme["strokeWidths"],
    shadows: makeRefs(id, "shadows", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.shadows), keysOf(definition.shadows))) as Theme["shadows"],
    chartPalettes: Object.freeze({
      categorical: Object.freeze(palette.map((_color, index) => Object.freeze({ $theme: id, $path: `chartPalettes.categorical.${index}` }))),
    }),
    textStyles: makeRefs(id, "textStyles", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.textStyles), keysOf(definition.textStyles))) as Theme["textStyles"],
    shapeStyles: makeRefs(id, "shapeStyles", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.shapeStyles), keysOf(definition.shapeStyles))) as Theme["shapeStyles"],
    tableStyles: makeRefs(id, "tableStyles", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.tableStyles), keysOf(definition.tableStyles))) as Theme["tableStyles"],
    chartStyles: makeRefs(id, "chartStyles", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.chartStyles), keysOf(definition.chartStyles))) as Theme["chartStyles"],
    modelStyles: makeRefs(id, "modelStyles", uniqueKeys(Object.keys(DEFAULT_THEME_PARTS.modelStyles), keysOf(definition.modelStyles))) as Theme["modelStyles"],
  };
  return Object.freeze(handle);
}
