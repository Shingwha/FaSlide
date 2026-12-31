import type { ChartSurfaceStyleDef } from "./deck";
import type { ColorRole, HexColor, PaintDef, ResolvedStroke } from "./values";

export interface ThemePalette {
  [key: string]: HexColor;
  background: HexColor;
  surface: HexColor;
  text: HexColor;
  muted: HexColor;
  primary: HexColor;
  onPrimary: HexColor;
  accent: HexColor;
  onAccent: HexColor;
  border: HexColor;
  positive: HexColor;
  warning: HexColor;
  danger: HexColor;
  info: HexColor;
}

/** Derived chart/data pools used by the chart resolver. */
export interface ThemeDataColors {
  categorical: HexColor[];
  sequential: HexColor[];
  diverging: { negative: HexColor[]; neutral: HexColor; positive: HexColor[] };
}

export interface ColorScheme {
  /** Public token palette; the only colors exposed to authors. */
  tokens: ThemePalette;
  /** Derived chart palettes consumed by the chart resolver. */
  data: ThemeDataColors;
  /** Author-supplied chart palette; when present, palette color edits keep it fixed. */
  chartOverride?: HexColor[];
}

export type FontWeight = number;

export interface FontFaceDef {
  /** Unique face id inside a Theme (also the key in Theme.fontFaces). */
  id: string;
  family: string;
  weight: FontWeight;
  style: "normal" | "italic";
  /** 字体容器格式：静态 TrueType（ttf）或 OpenType（otf，CFF 或 TrueType 轮廓）。 */
  format: "ttf" | "otf";
  /** Built-in asset reference ("builtin:File.ttf") or a project-relative path. */
  source: string;
  /** Whether the PPTX exporter must subset-embed this face. */
  embed: boolean;
}

export interface FontStackDef {
  latin: string;
  cjk?: string;
}

export interface TypeStyleDef {
  /** Key in Theme.fontStacks. */
  font: string;
  /** Logical pixels. */
  size: number;
  color: ColorRole;
  /** Unitless multiplier; line box height = round(size * lineHeight). */
  lineHeight: number;
  /** Extra advance in logical pixels (may be negative). */
  tracking?: number;
  italic?: boolean;
  underline?: boolean;
  fontWeight?: number;
  strike?: boolean;
}

export interface MarkStyleDef {
  font?: string;
  size?: number;
  color?: ColorRole;
  tracking?: number;
  fontWeight?: number;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
}

export interface ChartRoleDecoration {
  italic?: boolean;
  underline?: boolean;
  tracking?: number;
  fontWeight?: number;
  strike?: boolean;
}

export interface ChartThemeDef {
  fontStack: string;
  titleFontStack?: string;
  labelFontStack?: string;
  axisFontStack?: string;
  legendFontStack?: string;
  titleSize: number;
  labelSize: number;
  axisSize: number;
  legendSize: number;
  titleColor: ColorRole;
  labelColor: ColorRole;
  axisColor: ColorRole;
  legendColor: ColorRole;
  gridColor: ColorRole;
  gridWidth?: number;
  gridDasharray?: string;
  gridVisible?: boolean;
  chartArea?: ChartSurfaceStyleDef;
  plotArea?: ChartSurfaceStyleDef;
  axes?: {
    category?: { visible?: boolean; line?: ResolvedStroke | null; ticks?: "none" | "outside" | "inside" };
    value?: { visible?: boolean; line?: ResolvedStroke | null; ticks?: "none" | "outside" | "inside" };
  };
  series?: {
    fill?: PaintDef | null;
    stroke?: ResolvedStroke | null;
    lineWidth?: number;
    dasharray?: string;
    gapWidth?: number;
    overlap?: number;
    markerSymbol?: "circle" | "square" | "diamond" | "triangle" | "none";
    markerSize?: number;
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
  roleDecorations?: Partial<Record<"title" | "label" | "axis" | "legend", ChartRoleDecoration>>;
}

export interface TableThemeDef {
  headerBackground: ColorRole;
  headerColor: ColorRole;
  cellBackground: ColorRole;
  stripeBackground?: ColorRole;
  borderColor: ColorRole;
  borderWidth: number;
  paddingX: number;
  paddingY: number;
  bodyRole: string;
  headerRole: string;
}

export interface ShadowTokenDef {
  color: ColorRole;
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity?: number;
}

export interface Theme {
  name: string;
  /** @internal Single resolved color scheme; authors never touch this directly. */
  colors: Record<string, ColorScheme>;
  /** @internal */
  defaultScheme: string;
  fontFaces: Record<string, FontFaceDef>;
  fontStacks: Record<string, FontStackDef>;
  type: Record<string, TypeStyleDef>;
  marks: Record<string, MarkStyleDef>;
  space: Record<string, number>;
  radius: Record<string, number>;
  stroke: Record<string, number>;
  shadows: Record<string, ShadowTokenDef>;
  data: {
    chart: ChartThemeDef;
    table: TableThemeDef;
  };
}

