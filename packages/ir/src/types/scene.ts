import type { Crop, Diagnostic, HexColor, Insets, Rect, ResolvedTransition, SchemaVersion, Size } from "@faslide/contracts";
import type { ClassicChartType, ChartYAxisDef, DeckMeta, FontEmbeddingMode, ImageMaskDef, ResolvedTableCellBorders, SceneGeometryDef, TextAlign, TextVerticalAlign } from "./deck";
import type { SceneMotion } from "./motion";
import type { ResolvedGlow, ResolvedGradientStop, ResolvedPaint, ResolvedShadow, ResolvedStroke } from "./values";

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
  /** Whether PowerPoint applies kerning to this run (legacy kern table and ≥12pt). */
  kerning: boolean;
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
  /** Line height (quantized to whole points; matches the paragraph's a:lnSpc). */
  height: number;
  /** PowerPoint baseline offset from the line top (0.75 × height, narrow-band rule applied). */
  baseline: number;
  /** Max run font size on this line in px; empty lines carry the paragraph role size. */
  fontSize: number;
  spans: ResolvedTextSpan[];
}

export interface ResolvedListMarker {
  /** Bullet glyph or number text (e.g. "•", "◦", "▪", "–", "1."). */
  text: string;
  /** Marker left edge relative to the owning text container's outer box. */
  x: number;
  /** Marker baseline relative to the owning text container's outer box. */
  baseline: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  color: HexColor;
}

export interface ResolvedParagraph {
  role: string;
  align: TextAlign;
  /** Quantized paragraph spacing (whole points) written to a:spcBef / a:spcAft. */
  spaceBefore: number;
  spaceAfter: number;
  lines: ResolvedLine[];
  /** Complete logical content including whitespace omitted at visual wrap boundaries. */
  logicalRuns: ResolvedTextSpan[];
  list?: ResolvedListDef;
  /** Bullet/number marker geometry resolved for non-PowerPoint renderers. */
  marker?: ResolvedListMarker;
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
  /** PowerPoint text block height (first line top → last baseline + 0.25 × last line font size), excluding inset. */
  contentHeight: number;
  /**
   * Optical vertical shift already baked into line tops for middle/bottom anchors, in px
   * (positive moves text down). The PPTX writer mirrors it through bodyPr insets or table-cell
   * margins so PowerPoint's native anchor lands on the same visual centre.
   */
  verticalShift?: number;
  /**
   * Optical horizontal shift already baked into line lefts for center/right paragraphs with
   * trailing letter-spacing, in px (positive moves text right). The PPTX writer mirrors it
   * through bodyPr insets or table-cell margins.
   */
  horizontalShift?: number;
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
  | { kind: "image"; asset: string; fit: "cover" | "contain"; crop?: Crop; opacity?: number; frame?: Rect };

export interface ScenePage {
  id: string;
  index: number;
  name?: string;
  background: ResolvedBackgroundLayer[];
  nodes: SceneNode[];
  notes?: string;
  transition?: ResolvedTransition;
  /** Scheduled object-level animations. Absent when the page is static. */
  motion?: SceneMotion;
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


