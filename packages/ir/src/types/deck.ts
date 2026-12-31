import type { ArrowType, ConnectorAxis, ConnectorRoute, ConnectorRouting, ConnectorSide, Crop, HexColor, Insets, PathCommand, PresetShapeName, Rect, SchemaVersion, Size } from "@faslide/contracts";
import type { MotionSpec } from "./motion";
import type { ShadowTokenDef, Theme, TypeStyleDef } from "./theme";
import type { ColorRole, GlowDef, GradientStopDef, PaintDef, ResolvedStroke, ShadowDef, StrokeDef } from "./values";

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
  | { kind: "connector"; routing: ConnectorRouting; axis?: ConnectorAxis; flipH?: boolean; flipV?: boolean; route?: ConnectorRoute; bindFrom?: ConnectorBind; bindTo?: ConnectorBind };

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

