/* Public authoring theme and reusable style values. No compiler types are imported here. */
import {
  COLOR_REF_HEX,
  COLOR_REF_PALETTE,
  DEFAULT_CHART_STYLES,
  DEFAULT_COLORS as DEFAULT_COLOR_VALUES,
  DEFAULT_FONTS as DEFAULT_FONT_VALUES,
  DEFAULT_RADII,
  DEFAULT_SHADOWS,
  DEFAULT_SPACING,
  DEFAULT_STROKES,
  DEFAULT_SURFACE_STYLES,
  DEFAULT_TABLE_STYLES,
  DEFAULT_TEXT_STYLES,
  THEME_DEFINITION,
} from "./theme-defaults";

export type HexColor = `#${string}`;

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
export interface NumberRef<Kind extends "spacing" | "radius" | "strokeWidth" = "spacing", Name extends string = string> {
  readonly kind: Kind;
  readonly name: Name;
  readonly theme: Theme;
}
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

export type ColorValue = HexColor | ColorRef;
export type FontValue = FontRef;
export type NumberValue<K extends "spacing" | "radius" | "strokeWidth"> = number | NumberRef<K>;
export type ShadowValue = ShadowSpec | ShadowRef | null;

/** Public paint values returned by solid()/linearGradient(). */
export interface SolidPaint {
  readonly __type: "solid";
  readonly color: ColorValue;
  readonly opacity?: number;
}
export interface LinearGradientStop {
  position: number;
  color: ColorValue;
  opacity?: number;
}
export interface LinearGradientPaint {
  readonly __type: "linearGradient";
  readonly angle: number;
  readonly stops: LinearGradientStop[];
}
export type PaintValue = SolidPaint | LinearGradientPaint | ColorValue | null;

export interface StrokeValue {
  readonly __type: "stroke";
  color: ColorValue;
  width: number | NumberRef<"strokeWidth">;
  dash?: "solid" | "dash" | "dot";
  opacity?: number;
  startArrow?: "none" | "triangle" | "stealth" | "diamond" | "oval";
  endArrow?: "none" | "triangle" | "stealth" | "diamond" | "oval";
}

export interface ShadowSpec {
  readonly __type: "shadow";
  color: ColorValue;
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity?: number;
}

export interface TextStyleInput {
  font?: FontRef;
  size?: number;
  color?: string | ColorValue;
  lineHeight?: number;
  tracking?: number;
  italic?: boolean;
  underline?: boolean;
}
export interface SurfaceStyleInput {
  fill?: PaintValue | string | { color?: string | ColorValue; opacity?: number };
  stroke?: StrokeValue | string | null | { color?: string | ColorValue; width?: number | NumberRef<"strokeWidth">; dash?: "solid" | "dash" | "dot" };
  shadow?: ShadowValue | string;
  radius?: number | string | NumberRef<"radius">;
  padding?: number | InsetsValue;
}
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export type InsetsValue = number | Partial<Insets> | { all?: NumberRef<"spacing"> };

export interface TextStyle extends Omit<TextStyleInput, "font" | "color"> {
  readonly __type: "textStyle";
  font?: FontRef;
  color?: ColorValue;
}
export interface SurfaceStyle extends Omit<SurfaceStyleInput, "fill" | "stroke" | "shadow" | "radius"> {
  readonly __type: "surfaceStyle";
  fill?: Exclude<PaintValue, ColorRef | HexColor>;
  stroke?: StrokeValue | null;
  shadow?: ShadowValue;
  radius?: number | NumberRef<"radius">;
}

export interface TableStyleInput {
  headerFill?: PaintValue;
  headerStyle?: string | TextStyleRef | TextStyle;
  headerColor?: colorValueInput;
  bodyFill?: PaintValue;
  bodyStyle?: string | TextStyleRef | TextStyle;
  bodyColor?: colorValueInput;
  stripeFill?: PaintValue;
  borderColor?: colorValueInput;
  borderWidth?: number | NumberRef<"strokeWidth">;
  paddingX?: number | NumberRef<"spacing">;
  paddingY?: number | NumberRef<"spacing">;
  stripeRows?: boolean;
}
export type colorValueInput = string | ColorValue;

export interface TableStyle {
  readonly __type: "tableStyle";
  headerFill?: PaintValue;
  headerStyle?: TextStyle | TextStyleRef;
  headerColor?: ColorValue;
  bodyFill?: PaintValue;
  bodyStyle?: TextStyle | TextStyleRef;
  bodyColor?: ColorValue;
  stripeFill?: PaintValue;
  borderColor?: ColorValue;
  borderWidth?: number | NumberRef<"strokeWidth">;
  paddingX?: number | NumberRef<"spacing">;
  paddingY?: number | NumberRef<"spacing">;
  stripeRows?: boolean;
}

export interface ChartStyleInput {
  palette?: Array<string | HexColor | ColorRef>;
  categorical?: Array<string | ColorRef>;
  sequential?: Array<string | ColorRef>;
  diverging?: Array<string | ColorRef>;
  font?: FontRef;
  title?: string | TextStyleRef;
  label?: string | TextStyleRef;
  axis?: string | TextStyleRef;
  legend?: string | TextStyleRef;
  titleSize?: number;
  labelSize?: number;
  axisSize?: number;
  legendSize?: number;
  titleColor?: string | ColorValue;
  labelColor?: string | ColorValue;
  axisColor?: string | ColorValue;
  legendColor?: string | ColorValue;
  gridColor?: string | ColorValue;
}
export interface ChartStyle {
  readonly __type: "chartStyle";
  categorical?: ColorValue[];
  sequential?: ColorValue[];
  diverging?: ColorValue[];
  font?: FontRef;
  titleStyle?: TextStyle | TextStyleRef;
  labelStyle?: TextStyle | TextStyleRef;
  axisStyle?: TextStyle | TextStyleRef;
  legendStyle?: TextStyle | TextStyleRef;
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

/** Inside defineTheme, text styles may refer to a font role by its token name. */
export type ThemeTextStyleInput = Omit<TextStyleInput, "font"> & { font?: string | FontRef };

/** Inside defineTheme, chart styles may refer to a font role by its token name. */
export type ThemeChartStyleInput = Omit<ChartStyleInput, "font"> & { font?: string | FontRef };

/**
 * A theme font is either an exact built-in family name from `faslide fonts list`
 * or a project-local TTF/OTF file. Local family metadata is read from the file.
 */
export type FontDefinitionInput = string | { file: string };
export interface ShadowTokenInput {
  color: string | HexColor;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}
export interface ChartPalettesInput {
  categorical?: HexColor[];
  sequential?: HexColor[];
  diverging?: HexColor[];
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
  surfaceStyles?: Record<string, SurfaceStyleInput>;
  tableStyles?: Record<string, TableStyleInput>;
  chartStyles?: Record<string, ThemeChartStyleInput>;
}

/** Public aliases for the authoring theme input. */
export type DefineThemeInput = ThemeInput;
export type DefineThemeOptions = ThemeInput;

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
  readonly colors: Record<string, ColorRef> & Record<DefaultColorName, ColorRef>;
  readonly fonts: Record<string, FontRef>;
  readonly spacing: Record<string, NumberRef<"spacing">>;
  readonly radii: Record<string, NumberRef<"radius">>;
  readonly strokeWidths: Record<string, NumberRef<"strokeWidth">>;
  readonly shadows: Record<string, ShadowRef>;
  readonly chartPalettes: { readonly categorical: ColorRef[]; readonly sequential: ColorRef[]; readonly diverging: ColorRef[] };
  readonly textStyles: Record<string, TextStyleRef>;
  readonly surfaceStyles: Record<string, SurfaceStyleRef>;
  readonly tableStyles: Record<string, TableStyleRef>;
  readonly chartStyles: Record<string, ChartStyleRef>;
  readonly [THEME_DEFINITION]: ThemeInput;
}

function ref<K extends string, T extends { kind: string; theme: Theme; name: K }>(kind: T["kind"], theme: Theme, name: K): T {
  return { kind, theme, name } as T;
}

/** Pure construction: semantic validation lives in the compiler. */
export function defineTheme(input: ThemeInput): Theme {
  const config = input as ThemeInput;
  const theme = { name: config.name?.trim() || "Deck theme" } as any;
  Object.defineProperty(theme, "kind", { value: "theme", enumerable: false });
  const colors = new Map<string, ColorRef>();
  theme.colors = new Proxy({}, {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      let value = colors.get(prop);
      if (!value) {
        value = { kind: "color", name: prop, theme: theme as unknown as Theme };
        colors.set(prop, value);
      }
      return value;
    },
    ownKeys: () => [...new Set([...Object.keys(config.colors ?? {}), ...Object.keys(DEFAULT_COLOR_VALUES)])],
    getOwnPropertyDescriptor: () => ({ configurable: true, enumerable: true }),
  });

  const makeHandles = <K extends string>(kind: string, keys: Iterable<K>): Record<K, any> => {
    const out = {} as Record<K, any>;
    for (const key of new Set(keys)) out[key] = ref(kind as never, theme as unknown as Theme, key);
    return out;
  };
  theme.fonts = makeHandles("font", [...Object.keys(DEFAULT_FONT_VALUES), ...Object.keys(config.fonts ?? {})]);
  theme.spacing = makeHandles("spacing", [...Object.keys(DEFAULT_SPACING), ...Object.keys(config.spacing ?? {})]);
  theme.radii = makeHandles("radius", [...Object.keys(DEFAULT_RADII), ...Object.keys(config.radii ?? {})]);
  theme.strokeWidths = makeHandles("strokeWidth", [...Object.keys(DEFAULT_STROKES), ...Object.keys(config.strokeWidths ?? {})]);
  theme.shadows = makeHandles("shadow", [...Object.keys(DEFAULT_SHADOWS), ...Object.keys(config.shadows ?? {})]);
  theme.textStyles = makeHandles("textStyle", [...Object.keys(DEFAULT_TEXT_STYLES), ...Object.keys(config.textStyles ?? {})]);
  theme.surfaceStyles = makeHandles("surfaceStyle", [...Object.keys(DEFAULT_SURFACE_STYLES), ...Object.keys(config.surfaceStyles ?? {})]);
  theme.tableStyles = makeHandles("tableStyle", [...Object.keys(DEFAULT_TABLE_STYLES), ...Object.keys(config.tableStyles ?? {})]);
  theme.chartStyles = makeHandles("chartStyle", [...Object.keys(DEFAULT_CHART_STYLES), ...Object.keys(config.chartStyles ?? {})]);
  const paletteHandle = (kind: string, hex: string, i: number): ColorRef => {
    const handle = ref("color", theme as unknown as Theme, String(i)) as ColorRef;
    Object.defineProperty(handle, COLOR_REF_HEX, { value: hex, enumerable: false });
    Object.defineProperty(handle, COLOR_REF_PALETTE, { value: kind, enumerable: false });
    return handle;
  };
  theme.chartPalettes = {
    categorical: (config.chartPalettes?.categorical ?? []).map((hex, i) => paletteHandle("categorical", hex, i)),
    sequential: (config.chartPalettes?.sequential ?? []).map((hex, i) => paletteHandle("sequential", hex, i)),
    diverging: (config.chartPalettes?.diverging ?? []).map((hex, i) => paletteHandle("diverging", hex, i)),
  };
  Object.defineProperty(theme, THEME_DEFINITION, { value: config, enumerable: false });
  Object.freeze(theme);
  return theme;
}

export function solid(color: ColorValue, opacity?: number): SolidPaint {
  return { __type: "solid", color, ...(opacity !== undefined ? { opacity } : {}) };
}
export function linearGradient(angle: number, stops: LinearGradientStop[]): LinearGradientPaint {
  return { __type: "linearGradient", angle, stops: stops.map((s) => ({ ...s })) };
}
export function stroke(color: ColorValue, width: number | NumberRef<"strokeWidth"> = 1, options: {
  dash?: "solid" | "dash" | "dot"; opacity?: number;
  startArrow?: "none" | "triangle" | "stealth" | "diamond" | "oval";
  endArrow?: "none" | "triangle" | "stealth" | "diamond" | "oval";
} = {}): StrokeValue {
  return { __type: "stroke", color, width, ...options };
}
export function shadow(color: string | HexColor | ColorRef, options: { blur: number; offsetX?: number; offsetY?: number; opacity?: number }): ShadowSpec {
  return { __type: "shadow", color: color as ColorValue, blur: options.blur, offsetX: options.offsetX ?? 0, offsetY: options.offsetY ?? 0, ...(options.opacity !== undefined ? { opacity: options.opacity } : {}) };
}

export function defineTextStyle(input: TextStyleInput): TextStyle {
  return { ...input, __type: "textStyle" } as TextStyle;
}
export function defineSurfaceStyle(input: SurfaceStyleInput): SurfaceStyle {
  return { ...input, __type: "surfaceStyle" } as SurfaceStyle;
}
export function defineTableStyle(input: TableStyleInput): TableStyle {
  return { ...input, __type: "tableStyle" } as TableStyle;
}
export function defineChartStyle(input: ChartStyleInput): ChartStyle {
  const out: any = { ...input, __type: "chartStyle" };
  if (input.palette && Array.isArray(input.palette)) out.categorical = input.palette;
  return out as ChartStyle;
}
