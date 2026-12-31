import type { Crop, Diagnostic, Insets, PatternPreset, Px, PresetShapeName, Rect, SchemaVersion, Size } from "@faslide/contracts";

/* -------------------------------------------------------------------------- */
/* Colour and paint                                                            */
/* -------------------------------------------------------------------------- */

/** sRGB colour, e.g. #RRGGBB. */
export type HexColor = string;
/** A deck theme color token ("background", "surface", "text", "muted", "primary", "onPrimary", "accent", "onAccent", "border", "positive", "warning", "danger", "info") or a direct #RRGGBB hex value. */
export type ColorRole = string;

export interface GradientStopDef {
  position: number;
  color: ColorRole;
  opacity?: number;
}

export interface RadialFocusDef {
  /** Relative focus position inside the shape, 0..1 on each axis. */
  x: number;
  y: number;
}

export type PaintDef =
  | { kind: "solid"; color: ColorRole; opacity?: number }
  | { kind: "linearGradient"; angle: number; stops: GradientStopDef[] }
  | { kind: "radialGradient"; stops: GradientStopDef[]; focus?: RadialFocusDef }
  | { kind: "pattern"; pattern: PatternPreset; foreground: ColorRole; background: ColorRole };

/** 线条端点箭头样式；"none" 表示该端不画箭头。 */
export type ArrowType = "none" | "triangle" | "stealth" | "diamond" | "oval";

export interface StrokeDef {
  color: ColorRole;
  width: number;
  dash?: "solid" | "dash" | "dot";
  dasharray?: string;
  linecap?: "butt" | "round" | "square";
  linejoin?: "miter" | "round" | "bevel";
  opacity?: number;
  /** 仅对 line 几何生效：起点箭头。 */
  startArrow?: ArrowType;
  /** 仅对 line 几何生效：终点箭头。 */
  endArrow?: ArrowType;
}

export interface ShadowDef {
  color: ColorRole;
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity?: number;
}

export interface GlowDef {
  color: ColorRole;
  radius: number;
  opacity?: number;
}

export interface ResolvedGradientStop {
  position: number;
  color: HexColor;
  opacity?: number;
}

export type ResolvedPaint =
  | { kind: "solid"; color: HexColor; opacity?: number }
  | { kind: "linearGradient"; angle: number; stops: ResolvedGradientStop[] }
  | { kind: "radialGradient"; stops: ResolvedGradientStop[]; focus?: RadialFocusDef }
  | { kind: "pattern"; pattern: PatternPreset; foreground: HexColor; background: HexColor };

export interface ResolvedStroke {
  color: HexColor;
  width: number;
  dash: "solid" | "dash" | "dot";
  dasharray?: string;
  linecap?: "butt" | "round" | "square";
  linejoin?: "miter" | "round" | "bevel";
  opacity?: number;
  startArrow?: ArrowType;
  endArrow?: ArrowType;
}

export interface ResolvedShadow {
  color: HexColor;
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity?: number;
}

export interface ResolvedGlow {
  color: HexColor;
  radius: number;
  opacity?: number;
}

/* -------------------------------------------------------------------------- */
/* Theme                                                                       */
/* -------------------------------------------------------------------------- */

/** Resolved public palette tokens authored through Theme. */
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

/* -------------------------------------------------------------------------- */
/* Authoring document                                                          */
/* -------------------------------------------------------------------------- */

export interface DeckMeta {
  title: string;
  language?: string;
  author?: string;
  subject?: string;
}

/** Deck-level font embedding policy. Omitted fontEmbedding defaults to "subset"; "none" must be explicit. */
export type FontEmbeddingMode = "none" | "subset" | "full";

export type BackgroundLayerDef =
  | { kind: "solid"; color: ColorRole; opacity?: number }
  | { kind: "linearGradient"; angle: number; stops: GradientStopDef[] }
  | {
      kind: "image";
      asset: string;
      fit: "cover" | "contain";
      crop?: Crop;
      opacity?: number;
    };

export interface BackgroundDef {
  layers: BackgroundLayerDef[];
}

export type TextAlign = "start" | "center" | "end";
export type TextVerticalAlign = "top" | "middle" | "bottom";

/** 普通文字 run。 */
export interface TextRunDef {
  /** 省略或 "text" 表示普通文字。 */
  kind?: "text";
  text: string;
  marks?: string[];
  /** 覆盖该 run 的颜色：主题 token 或 #RRGGBB。 */
  color?: ColorRole;
}

/**
 * 行内公式 run：LaTeX 源码与正文混排，由 compiler/layout 编译为 MathML 尺寸并随段落换行。
 */
export interface FormulaRunDef {
  kind: "formula";
  /** 纯 LaTeX 源码（不含 `\(` `\)` 定界符）。 */
  latex: string;
  /** 空文本占位；公式内容保存在 latex。 */
  text: "";
  marks?: string[];
}

export type RunDef = TextRunDef | FormulaRunDef;

export interface ParagraphListDef {
  kind: "bullet" | "number";
  level: number;
  /** Explicit starting number; omitted for automatic new runs and for bullets. */
  start?: number;
}

export interface ParagraphDef {
  runs: RunDef[];
  role?: string;
  align?: TextAlign;
  /** 覆盖该段落所有 run 的颜色：主题 token 或 #RRGGBB。 */
  color?: ColorRole;
  list?: ParagraphListDef;
  spaceBefore?: number;
  spaceAfter?: number;
}

export interface TextBodyDef {
  paragraphs: ParagraphDef[];
  role?: string;
  align?: TextAlign;
  /** 覆盖整个文本体的默认颜色：主题 token 或 #RRGGBB。 */
  color?: ColorRole;
  verticalAlign?: TextVerticalAlign;
  inset?: Partial<Insets>;
  fit?: "fixed" | "growShape";
}

export type PathCommand =
  | { type: "M" | "L"; x: number; y: number }
  | { type: "Q"; cx: number; cy: number; x: number; y: number }
  | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  | { type: "Z" };

export type ConnectorSide = "top" | "right" | "bottom" | "left";
export type ConnectorRouting = "straight" | "elbow" | "curved";
/** Route orientation of a bent connector: horizontal-first (h-v-h) or vertical-first (v-h-v). */
export type ConnectorAxis = "horizontal" | "vertical";

/** Authored connector endpoint: an absolute point or an anchor on a sibling shape. */
export type ConnectorAnchorDef =
  | { x: number; y: number }
  | { node: string; side?: ConnectorSide; site?: number };

/** Native connection-site reference written as stCxn/endCxn. */
export interface ConnectorBind {
  nodeId: string;
  site: number;
}

/** Authored geometry (doc model). Connector anchors resolve into frame + flips at compile time. */
export type GeometryDef =
  | { kind: "rect" }
  | { kind: "roundRect"; radius: number }
  | { kind: "ellipse" }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: Size; commands: PathCommand[] }
  /** 原生直线/连接线：连接 frame 的一组对角点，从 (flipH ? w : 0, flipV ? h : 0) 指向另一角。 */
  | { kind: "line"; flipH?: boolean; flipV?: boolean; startArrow?: ArrowType; endArrow?: ArrowType }
  | { kind: "connector"; routing: ConnectorRouting; from: ConnectorAnchorDef; to: ConnectorAnchorDef; startArrow?: ArrowType; endArrow?: ArrowType };

/** Resolved geometry used by Scene nodes: connector anchors become frame + flips + optional native binding. */
export type SceneGeometryDef =
  | Exclude<GeometryDef, { kind: "connector" }>
  | { kind: "connector"; routing: ConnectorRouting; axis?: ConnectorAxis; flipH?: boolean; flipV?: boolean; bindFrom?: ConnectorBind; bindTo?: ConnectorBind };

export interface NodeBase {
  /** Stable id. SDK helpers may omit it; the compiler assigns deterministic ids. */
  id?: string;
  frame?: Rect;
  name?: string;
  tags?: string[];
  locked?: boolean;
  layer?: "chrome" | "content";
  opacity?: number;
  animations?: MotionSpec[];
}

export interface ShapeNodeDef extends NodeBase {
  kind: "shape";
  geometry: GeometryDef;
  fill?: PaintDef | null;
  stroke?: StrokeDef | null;
  /** ShadowDef or a token key in Theme.shadows. */
  shadow?: ShadowDef | string | null;
  glow?: GlowDef | null;
  text?: TextBodyDef;
}

/** 图片裁剪蒙版：原生几何（矩形/圆角矩形/椭圆/预设形状）或自定义路径。 */
export type ImageMaskDef =
  | { kind: "rect" }
  | { kind: "roundRect"; radius: number }
  | { kind: "ellipse" }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: Size; commands: PathCommand[] };

export interface PictureNodeDef extends NodeBase {
  kind: "picture";
  frame?: Rect;
  asset: string;
  fit: "cover" | "contain";
  crop?: Crop;
  alt?: string;
  mask?: ImageMaskDef;
  border?: StrokeDef | null;
  /** ShadowDef or a token key in Theme.shadows. */
  shadow?: ShadowDef | string | null;
}

export interface TableCellDef {
  text?: TextBodyDef;
  colSpan?: number;
  rowSpan?: number;
  fill?: PaintDef | null;
  align?: TextAlign;
  /** 四边独立边框；缺省的一边继承表格默认边框。单边传 null 表示显式无边框。 */
  borders?: TableCellBordersDef | null;
  /** 单元格内边距（px）；覆盖表格 padding 与 text.inset。 */
  padding?: number | Partial<Insets>;
}

export interface TableColumnDef {
  /** Fixed width in px; omitted/undefined = share remaining width equally. */
  width?: number;
  align?: TextAlign;
}

export type TableLineDash = "solid" | "dash" | "dot";

/** 表格边框定义；color 为颜色角色，缺省继承主题表线颜色。 */
export interface TableBorderDef {
  color?: ColorRole;
  width?: number;
  dash?: TableLineDash;
  opacity?: number;
}

export interface TableCellBordersDef {
  top?: TableBorderDef | null;
  right?: TableBorderDef | null;
  bottom?: TableBorderDef | null;
  left?: TableBorderDef | null;
}

export interface ResolvedTableCellBorder {
  color: HexColor;
  width: number;
  dash: TableLineDash;
  opacity?: number;
}

export interface ResolvedTableCellBorders {
  top: ResolvedTableCellBorder | null;
  right: ResolvedTableCellBorder | null;
  bottom: ResolvedTableCellBorder | null;
  left: ResolvedTableCellBorder | null;
}

export interface TableNodeDef extends NodeBase {
  kind: "table";
  frame?: Rect;
  columns: TableColumnDef[];
  rows: TableCellDef[][];
  headerRows?: number;
  /** Optional minimum row heights in px (length may be shorter than rows; 0/undefined = auto content height). */
  rowHeights?: number[];
  /** 整表默认边框；缺省使用主题表线，显式 null 表示无边框。 */
  border?: TableBorderDef | null;
  /** 默认单元格内边距（px）；覆盖主题 paddingX/paddingY。 */
  padding?: number | Partial<Insets>;
  /** 表头行/表体/斑马纹填充覆盖；null 表示透明。 */
  headerFill?: PaintDef | null;
  bodyFill?: PaintDef | null;
  stripeFill?: PaintDef | null;
  /** 是否启用表体斑马纹（默认 true）。 */
  stripeRows?: boolean;
}

export interface ChartYAxisDef {
  title?: string;
  min?: number;
  max?: number;
  numberFormat?: "number" | "percent" | "integer";
}

export interface ChartSeriesDef {
  name: string;
  values: number[];
  /** Optional color override: public token (e.g. "primary", "accent") or direct #RRGGBB. */
  color?: ColorRole;
  /**
   * combo 专用：该系列的 mark 类型。省略时第一项默认 column、其余默认 line；
   * 单类型图表忽略该字段。
   */
  type?: "column" | "line" | "area";
  /** 散点/气泡图：与 values 一一对应的数值 X 通道。 */
  xValues?: number[];
  /** 气泡图：与 values 一一对应的气泡面积原始值（非负有限数）。 */
  sizeValues?: number[];
  /** 股价图（type="candlestick"）：values 表示收盘价 close；openValues 可选（省略即 HLC）。 */
  openValues?: number[];
  highValues?: number[];
  lowValues?: number[];
}

export type ClassicChartType =
  | "column"
  | "bar"
  | "line"
  | "area"
  | "pie"
  | "doughnut"
  | "scatter"
  | "bubble"
  | "radar"
  | "candlestick"
  | "waterfall"
  | "combo";

export interface ChartCommonDef {
  title?: string;
  showLegend?: boolean;
  legendPosition?: "top" | "bottom" | "right";
  showDataLabels?: boolean;
  yAxis?: ChartYAxisDef;
}

export type CategoryChartType = "column" | "bar" | "line" | "area" | "radar" | "candlestick" | "waterfall" | "combo";

export type CategoryChartSpecDef = ChartCommonDef & {
  type: CategoryChartType;
  categories: string[];
  series: ChartSeriesDef[];
  /** 雷达图样式；默认 marker（折线+圆点）。 */
  radarStyle?: "standard" | "marker" | "filled";
};

export type CircularChartSpecDef = ChartCommonDef & {
  type: "pie" | "doughnut";
  categories: string[];
  series: [ChartSeriesDef];
  pointColors?: ColorRole[];
};

export type XYChartSpecDef = ChartCommonDef & {
  type: "scatter" | "bubble";
  series: ChartSeriesDef[];
};

export type ClassicChartSpecDef = CategoryChartSpecDef | CircularChartSpecDef | XYChartSpecDef;

export type ChartSpecDef = ClassicChartSpecDef;

export interface HierarchyNodeDef {
  id: string;
  name: string;
  value?: number;
  color?: ColorRole;
  children?: HierarchyNodeDef[];
}

/** Microsoft ChartEx (Office 2016+) hierarchy chart input consumed by the compiler. */
export interface ChartExSpecDef {
  type: "treemap" | "sunburst";
  name?: string;
  nodes: HierarchyNodeDef[];
  title?: string;
  showLegend?: boolean;
  legendPosition?: "top" | "bottom" | "right";
  showDataLabels?: boolean;
  labelContent?: "category" | "value";
  maxDepth?: number;
}

export interface ChartNodeDef extends NodeBase {
  kind: "chart";
  frame?: Rect;
  spec: ChartSpecDef | ChartExSpecDef;
  chartStyle?: ChartStyleOverrideDef;
}

export interface ChartSurfaceStyleDef {
  fill?: PaintDef | null;
  stroke?: ResolvedStroke | null;
  boxShadow?: ShadowTokenDef | null;
}

export interface ChartStyleOverrideDef {
  fontStack: string;
  palette?: string[];
  roles: Record<"title" | "label" | "axis" | "legend", TypeStyleDef>;
  gridColor: string;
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
}

/** Native math formula: LaTeX source compiled to MathML (browser) and OMML (PPTX). */
export interface EquationNodeDef extends NodeBase {
  kind: "equation";
  frame?: Rect;
  latex: string;
  fontSize?: number;
  color?: ColorRole;
  align?: TextAlign;
}

export interface LayoutBoxBase {
  id?: string;
  frame: Rect;
  name?: string;
  tags?: string[];
  padding?: number | Partial<Insets>;
}

export interface ContainerNodeDef extends LayoutBoxBase {
  kind: "container";
  display: "flex" | "grid";
  flexDirection?: "row" | "column";
  gap?: number;
  columnGap?: number;
  rowGap?: number;
  alignItems?: "flex-start" | "flex-end" | "center" | "stretch" | "start" | "end";
  justifyContent?: "flex-start" | "flex-end" | "center" | "space-between" | "space-around" | "start" | "end";
  gridTemplateColumns?: string;
  children: DocNode[];
}

/**
 * 原生组合：children 为自由定位子节点，坐标相对于 group.frame 左上角（局部坐标），
 * 不参与 Stack/Row/Grid 的流式排版；可嵌套 group。
 */
export interface GroupNodeDef extends NodeBase {
  kind: "group";
  frame: Rect;
  children: GroupChildNode[];
}

export type GroupChildNode = ShapeNodeDef | PictureNodeDef | TableNodeDef | ChartNodeDef | EquationNodeDef | GroupNodeDef | ContainerNodeDef;

export type DocNode = ShapeNodeDef | PictureNodeDef | TableNodeDef | ChartNodeDef | EquationNodeDef | GroupNodeDef | ContainerNodeDef;

export type LayoutNode = ContainerNodeDef;
export type VisualNodeDef = ShapeNodeDef | PictureNodeDef | TableNodeDef | ChartNodeDef | EquationNodeDef | GroupNodeDef;

/** Native full-page transition effects supported by PPTX export. */
export type SlideTransitionType = "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom";

export interface SlideDoc {
  id: string;
  name?: string;
  background?: BackgroundDef;
  notes?: string;
  /** Optional page transition exported as native p:transition. */
  transition?: SlideTransitionType;
  /** Object-level animations in playback order; validated by the compiler into ScenePage.motion. */
  animations: MotionSpec[];
  nodes: DocNode[];
}

export interface SectionDoc {
  id: string;
  title?: string;
  background?: BackgroundDef;
  slides: SlideDoc[];
}

export interface DeckDefaults {
  background?: BackgroundDef;
}

export interface DeckDoc {
  schema: SchemaVersion;
  meta: DeckMeta;
  size: Size;
  theme: Theme;
  /** Font embedding policy; omitted defaults to "subset". */
  fontEmbedding?: FontEmbeddingMode;
  defaults?: DeckDefaults;
  sections: SectionDoc[];
}

/* -------------------------------------------------------------------------- */
/* Resolved scene                                                              */
/* -------------------------------------------------------------------------- */

export interface SceneFontFaceInfo {
  id: string;
  family: string;
  weight: number;
  style: "normal" | "italic";
  format: "ttf" | "otf";
  source: string;
  embed: boolean;
  hash: string;
}

export interface SceneImageInfo {
  id: string;
  mime: string;
  width: number;
  height: number;
  hash: string;
}

export interface SceneAssetManifest {
  fonts: Record<string, SceneFontFaceInfo>;
  images: Record<string, SceneImageInfo>;
}

export interface ResolvedGlyph {
  glyphId: number;
  /** Offset from the span origin at the baseline; y is positive upward. */
  x: number;
  y: number;
  advance: number;
}

export interface ResolvedTextSpan {
  text: string;
  fontFaceId: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  color: HexColor;
  tracking: number;
  /** Left edge relative to the line's left edge. */
  x: number;
  width: number;
  /** Positions are relative to the span origin at the baseline. */
  glyphs: ResolvedGlyph[];
  /**
   * 行内公式负载（仅公式 span 出现）。此时 text 为空、glyphs 为空，
   * width/height/ascent/descent 为该公式在行盒中的确定性像素度量。
   */
  formula?: ResolvedInlineFormula;
}

export interface ResolvedInlineFormula {
  /** 原始 LaTeX 源码。 */
  latex: string;
  /** KaTeX 产出的 MathML，浏览器直接投影为行内公式，PPTX 写出时转成 OMML。 */
  mathml: string;
  /** 估算的行内宽度（px）。 */
  width: number;
  /** 估算的总高度（px，等于 ascent + descent）。 */
  height: number;
  /** 基线以上的高度（px）。 */
  ascent: number;
  /** 基线以下的深度（px）。 */
  descent: number;
}

export interface ResolvedLine {
  /** Left edge relative to the owning text container's outer box. */
  x: number;
  /** Top edge relative to the owning text container's outer box. */
  top: number;
  width: number;
  height: number;
  /** Baseline offset from the line top. */
  baseline: number;
  spans: ResolvedTextSpan[];
}

export interface ResolvedParagraph {
  role: string;
  align: TextAlign;
  spaceBefore: number;
  spaceAfter: number;
  lines: ResolvedLine[];
  /** Complete logical content including whitespace omitted at visual wrap boundaries. */
  logicalRuns: ResolvedTextSpan[];
  list?: ResolvedListDef;
}

export interface ResolvedListDef {
  kind: "bullet" | "number";
  /** Authored indentation level, 0 through 8. */
  level: number;
  /**
   * Native DrawingML outline level used only when an adjacent restarted number run needs a distinct
   * numbering identity at the same indent. Visual marL/indent still come from the authored level.
   */
  nativeLevel?: number;
  /** Effective first number of this item's number run (1 for bullets). */
  start: number;
  /** DrawingML hanging indent in logical px. */
  hanging: number;
  /** DrawingML first-line-to-left-margin indent in logical px. */
  indent: number;
  /** True when this number item begins a new numbering run. */
  startsRun?: boolean;
  /** Present only when native numbering needs an explicit DrawingML startAt. */
  startAt?: number;
}

export interface ResolvedTextBody {
  role: string;
  align: TextAlign;
  verticalAlign: TextVerticalAlign;
  inset: Insets;
  fit: "fixed" | "growShape";
  /** Total laid-out line block height, excluding box inset. */
  contentHeight: number;
  paragraphs: ResolvedParagraph[];
}

export interface SceneNodeBase {
  id: string;
  frame: Rect;
  name?: string;
  tags?: string[];
  locked?: boolean;
  layer: "chrome" | "content";
  opacity: number;
}

export interface SceneShapeNode extends SceneNodeBase {
  kind: "shape";
  geometry: SceneGeometryDef;
  fill?: ResolvedPaint;
  stroke?: ResolvedStroke;
  shadow?: ResolvedShadow;
  glow?: ResolvedGlow;
  text?: ResolvedTextBody;
}

export interface ScenePictureNode extends SceneNodeBase {
  kind: "picture";
  asset: string;
  fit: "cover" | "contain";
  crop?: Crop;
  alt?: string;
  mask?: ImageMaskDef;
  border?: ResolvedStroke;
  shadow?: ResolvedShadow;
}

export interface SceneTableCell {
  row: number;
  col: number;
  colSpan: number;
  rowSpan: number;
  fill?: ResolvedPaint;
  text?: ResolvedTextBody;
  borders?: ResolvedTableCellBorders;
  padding?: Insets;
}

export interface SceneTableNode extends SceneNodeBase {
  kind: "table";
  columnWidths: number[];
  rowHeights: number[];
  cells: SceneTableCell[];
  borderColor: HexColor;
  borderWidth: number;
}

export type ResolvedChartType = ClassicChartType;
export type ResolvedLegendPosition = "top" | "bottom" | "right";

export interface ResolvedChartSeries {
  name: string;
  values: number[];
  color: HexColor;
  /** combo 已解析 mark；仅 type="combo" 出现。 */
  markType?: "column" | "line" | "area";
  xValues?: number[];
  sizeValues?: number[];
  openValues?: number[];
  highValues?: number[];
  lowValues?: number[];
}

/** 瀑布图逐分类的派生几何；由 resolveChartSpec 统一计算，ChartML/SVG 共享。 */
export interface ResolvedWaterfallStep {
  /** 本段开始累计值。 */
  start: number;
  /** 本段结束累计值。 */
  end: number;
  /** 原始增量（带符号）。 */
  delta: number;
  /** 可见柱的底边（stacked base）。 */
  base: number;
  /** 可见柱高度（非负）。 */
  height: number;
  color: HexColor;
}

export type ResolvedChartRole = "title" | "label" | "axis" | "legend";

export interface ResolvedChartRoleStyle {
  fontFamily: string;
  size: number;
  color: HexColor;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  fontWeight: number;
  tracking: number;
}

export interface ResolvedChartSurface {
  fill: ResolvedPaint | null;
  stroke: ResolvedStroke | null;
  shadow: ResolvedShadow | null;
}

export interface ResolvedChartAxisStyle {
  visible: boolean;
  line: ResolvedStroke | null;
  ticks: "none" | "outside" | "inside";
}

export interface ResolvedChartSeriesStyle {
  fill: ResolvedPaint | null;
  stroke: ResolvedStroke | null;
  lineWidth: number;
  dasharray?: string;
  gapWidth: number;
  overlap: number;
  markerSymbol: "circle" | "square" | "diamond" | "triangle" | "none";
  markerSize: number;
}

export interface ResolvedChartDataLabels {
  position?: "outEnd" | "inEnd" | "center" | "insideBase" | "t";
  showValue: boolean;
  showCategoryName: boolean;
  showSeriesName: boolean;
  showPercent: boolean;
  showBubbleSize: boolean;
  numberFormat?: "number" | "percent" | "integer";
}

export interface ResolvedChartStyle {
  fontStack: string;
  /** Concrete registered font family for native chart text (from Theme.fontFaces). */
  fontFamily: string;
  titleFontFamily: string;
  labelFontFamily: string;
  axisFontFamily: string;
  legendFontFamily: string;
  titleSize: number;
  labelSize: number;
  axisSize: number;
  legendSize: number;
  titleColor: HexColor;
  labelColor: HexColor;
  axisColor: HexColor;
  legendColor: HexColor;
  gridColor: HexColor;
  gridWidth: number;
  gridDasharray?: string;
  gridVisible: boolean;
  chartArea: ResolvedChartSurface;
  plotArea: ResolvedChartSurface;
  axes: {
    category: ResolvedChartAxisStyle;
    value: ResolvedChartAxisStyle;
  };
  series: ResolvedChartSeriesStyle;
  dataLabels: ResolvedChartDataLabels;
  roles: Record<ResolvedChartRole, ResolvedChartRoleStyle>;
}

export interface ResolvedChartSpec {
  type: ResolvedChartType;
  categories: string[];
  series: ResolvedChartSeries[];
  /** Pie only: concrete per-slice colors, in category order. Serialized so browser and PPTX share the palette. */
  sliceColors?: HexColor[];
  title?: string;
  showLegend: boolean;
  legendPosition: ResolvedLegendPosition;
  showDataLabels: boolean;
  yAxis?: ChartYAxisDef;
  /** 雷达图已解析样式（仅 type="radar" 出现）。 */
  radarStyle?: "standard" | "marker" | "filled";
  /** 瀑布图派生步骤（仅 type="waterfall" 出现）。 */
  waterfall?: ResolvedWaterfallStep[];
  style: ResolvedChartStyle;
}

export interface SceneChartNode extends SceneNodeBase {
  kind: "chart";
  chart: ResolvedChartSpec;
}

export interface ResolvedHierarchyNode {
  id: string;
  name: string;
  /** Displayed level after maxDepth truncation (root = 0). */
  level: number;
  /** Leaf value, or aggregated subtree sum when truncated at maxDepth. */
  value: number;
  /** True when this node is emitted as a leaf row to ChartEx. */
  leaf: boolean;
  color: HexColor;
  children?: ResolvedHierarchyNode[];
}

export interface ResolvedHierarchyRow {
  /** Root → leaf names; padded to the displayed depth with the shallowest/root name. */
  path: string[];
  value: number;
  color: HexColor;
  /** Preorder DFS index over all displayed nodes (internal + leaves). */
  index: number;
}

/** Resolved native ChartEx hierarchy chart (treemap / sunburst, Office 2016+). */
export interface ResolvedChartExSpec {
  type: "treemap" | "sunburst";
  name: string;
  roots: ResolvedHierarchyNode[];
  rows: ResolvedHierarchyRow[];
  depth: number;
  title?: string;
  showLegend: boolean;
  legendPosition: ResolvedLegendPosition;
  showDataLabels: boolean;
  labelContent: "category" | "value";
  style: ResolvedChartStyle;
}

export interface SceneChartExNode extends SceneNodeBase {
  kind: "chartex";
  chart: ResolvedChartExSpec;
}

export interface SceneEquationNode extends SceneNodeBase {
  kind: "equation";
  latex: string;
  mathml: string;
  fontSize: number;
  color: HexColor;
  align: TextAlign;
}

export interface SceneGroupNode extends SceneNodeBase {
  kind: "group";
  /** 子节点坐标为相对本组左上角的局部坐标。 */
  children: SceneNode[];
}

export type SceneNode = SceneShapeNode | ScenePictureNode | SceneTableNode | SceneChartNode | SceneChartExNode | SceneEquationNode | SceneGroupNode;

export type ResolvedBackgroundLayer =
  | { kind: "solid"; color: HexColor; opacity?: number }
  | { kind: "linearGradient"; angle: number; stops: ResolvedGradientStop[] }
  | { kind: "image"; asset: string; fit: "cover" | "contain"; crop?: Crop; opacity?: number };

export interface ScenePage {
  id: string;
  index: number;
  name?: string;
  background: ResolvedBackgroundLayer[];
  nodes: SceneNode[];
  notes?: string;
  transition?: SlideTransitionType;
  /** Resolved object-level animations, in playback order. Absent when the page is static. */
  motion?: SceneMotion;
}

/* -------------------------------------------------------------------------- */
/* Object-level motion (authoring MotionSpec + resolved Scene data)            */
/* -------------------------------------------------------------------------- */

/** When an object animation starts, following PowerPoint's Start menu. */
export type MotionStart = "onClick" | "withPrevious" | "afterPrevious";

/** Entry edge for flyIn and exit edge for flyOut. */
export type MotionEdge = "top" | "right" | "bottom" | "left";

/** Travel direction of a wipe boundary; matches the native animEffect filter names. */
export type MotionDirection = "up" | "right" | "down" | "left";

/** Relative point in logical pixels from the node's layout position. */
export interface MotionPoint {
  x: Px;
  y: Px;
}

export type MotionPathSegment =
  | { type: "L"; x: Px; y: Px }
  | { type: "C"; c1x: Px; c1y: Px; c2x: Px; c2y: Px; x: Px; y: Px };

/**
 * Custom motion path relative to the node's layout position. Coordinates are logical pixel
 * offsets; the PPTX writer converts them to native OOXML slide fractions.
 */
export interface MotionPathDef {
  /** Starting offset; defaults to (0, 0) = the node's layout position. */
  origin?: MotionPoint;
  /** One or more straight or cubic-bezier segments, in drawing order. */
  segments: MotionPathSegment[];
}

/**
 * Native PowerPoint-compatible object animation.
 * Entrance: appear/fadeIn/flyIn/wipe/zoom · Emphasis: pulse/grow/spin ·
 * Exit: fadeOut/disappear/flyOut/wipeOut/zoomOut · Path: motionPath.
 */
export type MotionEffectName =
  | "appear"
  | "fadeIn"
  | "flyIn"
  | "wipe"
  | "zoom"
  | "pulse"
  | "grow"
  | "spin"
  | "fadeOut"
  | "disappear"
  | "flyOut"
  | "wipeOut"
  | "zoomOut"
  | "motionPath";

export interface MotionSpecBase {
  /** Target visual DocNode id on the same slide. */
  target: string;
  /** Start condition; defaults to "onClick". */
  start?: MotionStart;
  /** Delay in milliseconds before the effect starts within its beat. Defaults to 0. */
  delay?: number;
}

export type InstantMotionSpec = MotionSpecBase & {
  effect: "appear" | "disappear";
  duration?: never;
};

export type TimedMotionSpec = MotionSpecBase & (
  | { effect: "fadeIn" | "fadeOut" | "zoom" | "zoomOut"; duration?: number }
  | { effect: "flyIn"; from?: MotionEdge; duration?: number }
  | { effect: "flyOut"; to?: MotionEdge; duration?: number }
  | { effect: "wipe" | "wipeOut"; direction?: MotionDirection; duration?: number }
  | { effect: "pulse"; scale?: number; duration?: number }
  | { effect: "grow"; scale?: number; duration?: number }
  | { effect: "spin"; degrees?: number; duration?: number }
  | { effect: "motionPath"; path: MotionPathDef; duration?: number }
);

export type MotionSpec = InstantMotionSpec | TimedMotionSpec;

export type MotionCategory = "entrance" | "emphasis" | "exit" | "path";

/** Normalized, serializable animation stored in ScenePage.motion. */
export interface ResolvedMotion {
  target: string;
  effect: MotionEffectName;
  start: MotionStart;
  /** Effective single-play duration in ms; 1 for instant appear/disappear. */
  duration: number;
  /** Start delay in ms inside the effect's beat. */
  delay: number;
  /** Total time occupied on the timeline, including intrinsic auto-reverse (pulse = 2 × duration). */
  span: number;
  from?: MotionEdge;
  to?: MotionEdge;
  direction?: MotionDirection;
  scale?: number;
  degrees?: number;
  path?: MotionPathDef;
}

export interface SceneMotion {
  animations: ResolvedMotion[];
}

export interface Scene {
  schema: SchemaVersion;
  name: string;
  size: Size;
  meta: DeckMeta;
  /** Deck-level font embedding policy authored in deck.ts; defaults to "subset" when omitted. */
  fontEmbedding: FontEmbeddingMode;
  pages: ScenePage[];
  assets: SceneAssetManifest;
}

/* -------------------------------------------------------------------------- */
/* Compiled result and runtime assets                                          */
/* -------------------------------------------------------------------------- */

export interface CompileResult {
  scene: Scene;
  diagnostics: Diagnostic[];
  pageHashes: Record<string, string>;
}

export interface LoadedAsset {
  id: string;
  kind: "image" | "font";
  bytes: Uint8Array;
  mime?: string;
  width?: number;
  height?: number;
  hash: string;
}

export type AssetTable = Map<string, LoadedAsset>;
