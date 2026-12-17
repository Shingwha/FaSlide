/* Public authoring theme and reusable style values. No compiler types are imported here. */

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
  font?: string | FontRef;
  size?: number;
  color?: string | ColorValue;
  lineHeight?: number;
  tracking?: number;
  italic?: boolean;
  underline?: boolean;
}
export interface SurfaceStyleInput {
  fill?: PaintValue;
  stroke?: StrokeValue | null;
  shadow?: ShadowValue;
  radius?: number | NumberRef<"radius">;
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
  headerStyle?: string | TextStyleRef;
  headerColor?: colorValueInput;
  bodyFill?: PaintValue;
  bodyStyle?: string | TextStyleRef;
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
  palette?: string | "categorical" | ColorRef[];
  categorical?: ColorRef[];
  sequential?: ColorRef[];
  diverging?: ColorRef[];
  font?: string | FontRef;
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

export type FontDefinitionInput = string | { file: string; family?: string };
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
  textStyles?: Record<string, TextStyleInput>;
  surfaceStyles?: Record<string, SurfaceStyleInput>;
  tableStyles?: Record<string, TableStyleInput>;
  chartStyles?: Record<string, ChartStyleInput>;
}

/** Public aliases for the authoring theme input. */
export type DefineThemeInput = ThemeInput;
export type DefineThemeOptions = ThemeInput;

export const THEME_DEFINITION = Symbol.for("@faslide.theme.definition");
export const THEME_DEFAULTS = Symbol.for("@faslide.theme.defaults");
export const COLOR_REF_HEX = Symbol.for("@faslide.colorRef.hex");

type KeyOf<Input, Field extends string> = Input extends Record<Field, infer Values>
  ? Extract<keyof Values, string>
  : never;

type TextStyleKeys<Input> = KeyOf<Input, "textStyles"> | DefaultTextStyleName;
type SurfaceStyleKeys<Input> = KeyOf<Input, "surfaceStyles"> | DefaultSurfaceStyleName;
type TableStyleKeys<Input> = KeyOf<Input, "tableStyles"> | "default";
type ChartStyleKeys<Input> = KeyOf<Input, "chartStyles"> | "default";
type FontKeys<Input> = KeyOf<Input, "fonts"> | DefaultFontName;
type SpacingKeys<Input> = KeyOf<Input, "spacing"> | DefaultSpacingName;
type RadiusKeys<Input> = KeyOf<Input, "radii"> | DefaultRadiusName;
type StrokeWidthKeys<Input> = KeyOf<Input, "strokeWidths"> | DefaultStrokeWidthName;
type ShadowKeys<Input> = KeyOf<Input, "shadows"> | DefaultShadowName;
type ColorKeys<Input> = KeyOf<Input, "colors"> | DefaultColorName;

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

export interface Theme<Input extends ThemeInput = ThemeInput> {
  readonly name: string;
  readonly colors: { readonly [K in ColorKeys<Input>]: ColorRef<K> };
  readonly fonts: { readonly [K in FontKeys<Input>]: FontRef<K> };
  readonly spacing: { readonly [K in SpacingKeys<Input>]: NumberRef<"spacing", K> };
  readonly radii: { readonly [K in RadiusKeys<Input>]: NumberRef<"radius", K> };
  readonly strokeWidths: { readonly [K in StrokeWidthKeys<Input>]: NumberRef<"strokeWidth", K> };
  readonly shadows: { readonly [K in ShadowKeys<Input>]: ShadowRef<K> };
  readonly chartPalettes: {
    readonly categorical: ColorRef[];
    readonly sequential: ColorRef[];
    readonly diverging: ColorRef[];
  };
  readonly textStyles: { readonly [K in TextStyleKeys<Input>]: TextStyleRef<K> };
  readonly surfaceStyles: { readonly [K in SurfaceStyleKeys<Input>]: SurfaceStyleRef<K> };
  readonly tableStyles: { readonly [K in TableStyleKeys<Input>]: TableStyleRef<K> };
  readonly chartStyles: { readonly [K in ChartStyleKeys<Input>]: ChartStyleRef<K> };
  readonly [THEME_DEFINITION]: ThemeInput;
}

const DEFAULT_COLORS: Record<DefaultColorName, string> = {
  background: "#ffffff", surface: "#ffffff", text: "#111827", muted: "#52606d",
  primary: "#2456d6", onPrimary: "#ffffff", accent: "#2456d6", onAccent: "#ffffff",
  border: "#d7dde8", positive: "#15803d", warning: "#b45309", danger: "#dc2626", info: "#2563eb",
};
const DEFAULT_FONTS: Record<DefaultFontName, FontDefinitionInput> = {
  heading: "MiSans", body: "MiSans", emphasis: "MiSans", mono: "MiSans",
};
const DEFAULT_SPACING = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48, huge: 64 } as const;
const DEFAULT_RADII = { none: 0, sm: 4, md: 12, lg: 20, xl: 28, pill: 9999 } as const;
const DEFAULT_STROKES = { hairline: 1, regular: 1.5, strong: 2 } as const;
const DEFAULT_SHADOWS: Record<DefaultShadowName, ShadowTokenInput> = {
  soft: { color: "#000000", blur: 24, offsetX: 0, offsetY: 8, opacity: 0.08 },
  lifted: { color: "#000000", blur: 36, offsetX: 0, offsetY: 14, opacity: 0.12 },
};
const DEFAULT_TEXT_STYLES: Record<DefaultTextStyleName, TextStyleInput> = {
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
};
const DEFAULT_SURFACE_STYLES: Record<DefaultSurfaceStyleName, SurfaceStyleInput> = {
  card: { fill: { __type: "solid", color: "surface" as unknown as ColorRef }, stroke: { __type: "stroke", color: "border" as unknown as ColorRef, width: 1 }, shadow: "soft" as unknown as ShadowRef },
  plain: {},
};
const DEFAULT_TABLE_STYLES: Record<"default", TableStyleInput> = {
  default: {
    headerFill: { __type: "solid", color: "primary" as unknown as ColorRef },
    headerStyle: "tableHeader", headerColor: "onPrimary" as unknown as ColorRef,
    bodyFill: { __type: "solid", color: "surface" as unknown as ColorRef },
    bodyStyle: "tableBody", bodyColor: "text" as unknown as ColorRef,
    stripeFill: { __type: "solid", color: "background" as unknown as ColorRef },
    borderColor: "border" as unknown as ColorRef, borderWidth: 1, paddingX: 14, paddingY: 10,
  },
};
const DEFAULT_CHART_STYLES: Record<"default", ChartStyleInput> = {
  default: {
    font: "body", titleSize: 20, labelSize: 13, axisSize: 12, legendSize: 13,
    titleColor: "text" as unknown as ColorRef, labelColor: "text" as unknown as ColorRef,
    axisColor: "muted" as unknown as ColorRef, gridColor: "border" as unknown as ColorRef,
    legendColor: "text" as unknown as ColorRef,
  },
};

function ref<K extends string, T extends { kind: string; theme: Theme; name: K }>(kind: T["kind"], theme: Theme, name: K): T {
  return { kind, theme, name } as T;
}

/** Pure construction: semantic validation lives in the compiler. */
export function defineTheme<const Input extends ThemeInput>(input: Input): Theme<Input> {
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
    ownKeys: () => [...new Set([...Object.keys(config.colors ?? {}), ...Object.keys(DEFAULT_COLORS), ...Object.keys(config.fonts ?? {})])],
    getOwnPropertyDescriptor: () => ({ configurable: true, enumerable: true }),
  });

  const makeHandles = <K extends string>(kind: string, keys: Iterable<K>): Record<K, any> => {
    const out = {} as Record<K, any>;
    for (const key of new Set(keys)) out[key] = ref(kind as never, theme as unknown as Theme, key);
    return out;
  };
  theme.fonts = makeHandles("font", [...Object.keys(DEFAULT_FONTS), ...Object.keys(config.fonts ?? {})]);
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
    Object.defineProperty(handle, Symbol.for("@faslide.colorRef.palette"), { value: kind, enumerable: false });
    return handle;
  };
  theme.chartPalettes = {
    categorical: (config.chartPalettes?.categorical ?? []).map((hex, i) => paletteHandle("categorical", hex, i)),
    sequential: (config.chartPalettes?.sequential ?? []).map((hex, i) => paletteHandle("sequential", hex, i)),
    diverging: (config.chartPalettes?.diverging ?? []).map((hex, i) => paletteHandle("diverging", hex, i)),
  };
  Object.defineProperty(theme, THEME_DEFAULTS, {
    value: {
      colors: DEFAULT_COLORS, fonts: DEFAULT_FONTS, spacing: DEFAULT_SPACING, radii: DEFAULT_RADII,
      strokeWidths: DEFAULT_STROKES, shadows: DEFAULT_SHADOWS, textStyles: DEFAULT_TEXT_STYLES,
      surfaceStyles: DEFAULT_SURFACE_STYLES, tableStyles: DEFAULT_TABLE_STYLES, chartStyles: DEFAULT_CHART_STYLES,
    },
    enumerable: false,
  });
  Object.defineProperty(theme, THEME_DEFINITION, { value: config, enumerable: false });
  Object.freeze(theme);
  return theme;
}

export const paletteRefs = new WeakMap<object, { hex: string; theme: Theme }>();

export function isColorRef(value: unknown): value is ColorRef {
  return !!value && typeof value === "object" && (value as any).kind === "color" && !!(value as any).theme;
}
export function isPaintValue(value: unknown): value is PaintValue {
  return value === null || typeof value === "string" || isColorRef(value) ||
    (!!value && typeof value === "object" && ["solid", "linearGradient"].includes((value as any).__type));
}
export function isTheme(value: unknown): value is Theme {
  return !!value && typeof value === "object" && (value as any).kind === "theme" && !!((value as any)[THEME_DEFINITION]);
}
export function refTheme(value: unknown): Theme | undefined {
  return value && typeof value === "object" && (value as any).theme && typeof (value as any).theme === "object" ? (value as any).theme as Theme : undefined;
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

export const DEFAULT_THEME_PARTS = {
  colors: DEFAULT_COLORS, fonts: DEFAULT_FONTS, spacing: DEFAULT_SPACING,
  radii: DEFAULT_RADII, strokeWidths: DEFAULT_STROKES, shadows: DEFAULT_SHADOWS,
  textStyles: DEFAULT_TEXT_STYLES, surfaceStyles: DEFAULT_SURFACE_STYLES,
  tableStyles: DEFAULT_TABLE_STYLES, chartStyles: DEFAULT_CHART_STYLES,
} as const;

export function themeKeys(theme: Theme): string[] { return Object.keys(theme.colors); }
