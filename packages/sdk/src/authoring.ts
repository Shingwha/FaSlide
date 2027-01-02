import { SCHEMA_VERSION, type SchemaVersion } from "@faslide/contracts";
import type {
  ChartStyleLike,
  ColorValue,
  FillValue,
  Padding,
  RadiusValue,
  ShadowValue,
  ShapeStyleLike,
  SpacingValue,
  StrokeValue,
  TableStyleLike,
  TextStyleInput,
  TextStyleLike,
  Theme,
  ThemeDefinition,
} from "./theme";
import type {
  AnimationSpec,
  ArrowType,
  FrameInput,
  PageSizeInput,
  PathCommand,
  PointInput,
  Size,
  SizeInput,
  TextAlign,
  TextAutoSize,
  TransitionSpec,
  VerticalAnchor,
} from "./primitives";
import {
  isPresetShapeName,
  type BooleanOperation,
  type ConnectorRouting,
  type ConnectorSide,
  type PresetAdjustmentValues,
  type PresetShapeName,
} from "@faslide/contracts";

export type { PresetAdjustmentName, PresetAdjustmentValues, PresetShapeName } from "@faslide/contracts";
export type { ConnectorRouting, ConnectorSide } from "@faslide/contracts";

export interface Identified {
  id?: string;
  name?: string;
}

export interface Animated extends Identified {
  animation?: AnimationSpec | readonly AnimationSpec[];
}

export interface VisualProps extends Animated {
  opacity?: number;
}

export interface BackgroundPicture {
  src: string;
  objectFit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  opacity?: number;
}

export type BackgroundInput = Exclude<FillValue, "none"> | BackgroundPicture;

export type InlineTextStyle = Pick<
  TextStyleInput,
  | "fontFamily"
  | "fontSize"
  | "fontWeight"
  | "fontStyle"
  | "letterSpacing"
  | "color"
  | "textDecoration"
>;

export interface InlineSpan extends InlineTextStyle {
  kind: "span";
  text: string;
}

export interface InlineMath {
  kind: "inlineMath";
  latex: string;
}

export type InlinePart = string | InlineSpan | InlineMath;

export interface ListInput {
  type: "bullet" | "number";
  level?: number;
  start?: number;
}

export interface Paragraph {
  kind: "paragraph";
  parts: readonly InlinePart[];
  textStyle?: TextStyleLike;
  textAlign?: TextAlign;
  list?: ListInput;
  spaceBefore?: number;
  spaceAfter?: number;
}

export type ParagraphInput = Omit<Paragraph, "kind">;

export type TextContent = string | Paragraph | readonly (string | Paragraph)[];

export interface TextFrame {
  text: TextContent;
  textStyle?: TextStyleLike;
  padding?: Padding;
  textAlign?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  autoSize?: TextAutoSize;
}

/** Authoring geometry for lines. The compiler derives the frame and direction flips. */
export interface LineGeometry {
  kind: "line";
  from: PointInput;
  to: PointInput;
  startArrow?: ArrowType;
  endArrow?: ArrowType;
}

/** Authoring geometry for connectors. The compiler derives frame, route and native binding. */
export interface ConnectorGeometry {
  kind: "connector";
  routing?: ConnectorRouting;
  from: ConnectorAnchorInput;
  to: ConnectorAnchorInput;
  startArrow?: ArrowType;
  endArrow?: ArrowType;
}

export type GeometryInput =
  | { kind: "rect" }
  | { kind: "roundRect" }
  | { kind: "ellipse" }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: Size; commands: readonly PathCommand[] }
  | LineGeometry
  | ConnectorGeometry
  | { kind: "boolean"; op: BooleanOperation; shapes: readonly Shape[] };

export type ConnectorAnchorInput =
  | readonly [number, number]
  | { x: number; y: number }
  | { node: string; side?: ConnectorSide; site?: number };

export interface Shape extends VisualProps {
  kind: "shape";
  frame?: FrameInput;
  size?: SizeInput;
  geometry: GeometryInput;
  style?: ShapeStyleLike;
  textFrame?: TextFrame;
}

export type ShapeInput = Omit<Shape, "kind">;

export interface Text extends VisualProps {
  kind: "text";
  frame?: FrameInput;
  size?: SizeInput;
  text: TextContent;
  textStyle?: TextStyleLike;
  padding?: Padding;
  textAlign?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  autoSize?: TextAutoSize;
  /** Optional box appearance (fill, border, shadow, radius). Text typography lives in textStyle. */
  style?: ShapeStyleLike;
}

export type TextInput = Omit<Text, "kind">;

export interface PictureStyle {
  stroke?: StrokeValue;
  boxShadow?: ShadowValue;
  clip?: PictureClip;
}

export type PictureClip =
  | { kind: "ellipse" }
  | { kind: "roundRect"; radius?: RadiusValue }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: Size; commands: readonly PathCommand[] };

export interface Picture extends VisualProps {
  kind: "picture";
  src: string;
  frame?: FrameInput;
  size?: SizeInput;
  objectFit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  alt?: string;
  style?: PictureStyle;
}

export type PictureInput = Omit<Picture, "kind">;

export interface Equation extends Identified {
  kind: "equation";
  latex: string;
  frame?: FrameInput;
  size?: SizeInput;
  fontSize?: number;
  color?: ColorValue;
  textAlign?: TextAlign;
  opacity?: number;
}

export type EquationInput = Omit<Equation, "kind">;

export interface TableColumn {
  width?: number;
  textAlign?: TextAlign;
}

export interface TableCellBorders {
  top?: StrokeValue;
  right?: StrokeValue;
  bottom?: StrokeValue;
  left?: StrokeValue;
}

export interface Cell {
  kind: "cell";
  text: TextContent;
  textStyle?: TextStyleLike;
  textAlign?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  fill?: FillValue;
  colSpan?: number;
  rowSpan?: number;
  borders?: TableCellBorders | "none";
  padding?: Padding;
}

export type CellInput = Omit<Cell, "kind">;

/** Table rows accept built cells or plain strings/objects. */
export type TableRowCell = string | CellInput;

export interface Table extends Animated {
  kind: "table";
  frame?: FrameInput;
  size?: SizeInput;
  columns: readonly (number | TableColumn)[];
  rows: readonly (readonly TableRowCell[])[];
  style?: TableStyleLike;
  headerRows?: number;
  rowHeights?: readonly number[];
  border?: StrokeValue;
}

export type TableInput = Omit<Table, "kind">;

export interface Series {
  name: string;
  values: readonly number[];
  color?: ColorValue;
}

export interface XYSeries extends Series {
  xValues: readonly number[];
}

export interface BubbleSeries extends XYSeries {
  sizeValues: readonly number[];
}

export interface OHLCSeries extends Series {
  openValues?: readonly number[];
  highValues: readonly number[];
  lowValues: readonly number[];
}

export interface ComboSeries extends Series {
  type: "column" | "line" | "area";
}

export interface ChartYAxis {
  title?: string;
  min?: number;
  max?: number;
  numberFormat?: "number" | "percent" | "integer";
}

export interface ChartCommon {
  title?: string;
  showLegend?: boolean;
  legendPosition?: "top" | "bottom" | "right";
  showDataLabels?: boolean;
  style?: ChartStyleLike;
}

export type ClassicChartType =
  | "column" | "bar" | "line" | "area" | "pie" | "doughnut"
  | "scatter" | "bubble" | "radar" | "candlestick" | "waterfall" | "combo";

export type ClassicChartSpec = ChartCommon & { yAxis?: ChartYAxis } & (
  | { type: "column" | "bar" | "line" | "area" | "waterfall"; categories: readonly string[]; series: readonly Series[] }
  | { type: "pie" | "doughnut"; categories: readonly string[]; series: readonly [Series]; pointColors?: readonly ColorValue[] }
  | { type: "scatter"; series: readonly XYSeries[] }
  | { type: "bubble"; series: readonly BubbleSeries[] }
  | { type: "radar"; categories: readonly string[]; series: readonly Series[]; radarStyle?: "standard" | "marker" | "filled" }
  | { type: "candlestick"; categories: readonly string[]; series: readonly OHLCSeries[] }
  | { type: "combo"; categories: readonly string[]; series: readonly ComboSeries[] }
);

export interface HierarchyNode {
  id?: string;
  name: string;
  value?: number;
  color?: ColorValue;
  children?: readonly HierarchyNode[];
}

export interface HierarchyChartSpec extends ChartCommon {
  type: "treemap" | "sunburst";
  nodes: readonly HierarchyNode[];
  /** Chart-level series/value column name (PowerPoint ChartEx). Does not name the node. */
  seriesName?: string;
  labelContent?: "category" | "value";
  maxDepth?: number;
}

export type ChartSpec = ClassicChartSpec | HierarchyChartSpec;

export type Chart = Animated & { kind: "chart"; frame?: FrameInput; size?: SizeInput } & ChartSpec;
export type ChartInput = Animated & { frame?: FrameInput; size?: SizeInput } & ChartSpec;

export type ContainerAlign = "flex-start" | "flex-end" | "center" | "stretch";
export type ContainerJustify = "flex-start" | "flex-end" | "center" | "space-between" | "space-around";

export interface Container extends Identified {
  kind: "container";
  frame?: FrameInput;
  size?: SizeInput;
  display: "flex" | "grid";
  flexDirection?: "row" | "column";
  gap?: SpacingValue;
  rowGap?: SpacingValue;
  columnGap?: SpacingValue;
  alignItems?: ContainerAlign;
  justifyContent?: ContainerJustify;
  gridTemplateColumns?: string;
  padding?: Padding;
  children: AuthorChild;
}

export type ContainerInput = Omit<Container, "kind">;

export interface Group extends VisualProps {
  kind: "group";
  frame?: FrameInput;
  size?: SizeInput;
  children: AuthorChild;
}

export type GroupInput = Omit<Group, "kind">;

export type AuthorNode = Text | Shape | Picture | Equation | Table | Chart | Group | Container;
export type AuthorChild = AuthorNode | false | null | undefined | readonly AuthorChild[];

export interface DeckDefaults {
  background?: BackgroundInput;
}

export interface Section {
  kind: "section";
  id?: string;
  title?: string;
  background?: BackgroundInput;
  slides: readonly Slide[];
}

export type SectionInput = Omit<Section, "kind" | "slides"> & { slides: readonly Slide[] };

export interface Slide {
  kind: "slide";
  id?: string;
  background?: BackgroundInput;
  notes?: string;
  transition?: TransitionSpec;
  children: AuthorChild;
}

export type SlideInput = Omit<Slide, "kind" | "children"> & { children?: AuthorChild };

export interface Presentation {
  kind: "presentation";
  schemaVersion: SchemaVersion;
  title: string;
  theme: ThemeDefinition;
  size?: Size;
  language?: string;
  author?: string;
  subject?: string;
  fontEmbedding?: "none" | "subset" | "full";
  defaults?: DeckDefaults;
  sections: readonly Section[];
}

export type PresentationInput = Omit<Presentation, "kind" | "schemaVersion" | "theme" | "size" | "sections"> & {
  theme: Theme | ThemeDefinition;
  size?: PageSizeInput;
  sections: readonly Section[];
};

export interface ConnectorInput extends VisualProps {
  from: ConnectorAnchorInput;
  to: ConnectorAnchorInput;
  routing?: ConnectorRouting;
  startArrow?: ArrowType;
  endArrow?: ArrowType;
  style?: ShapeStyleLike;
}

export interface BooleanInput extends VisualProps {
  op: BooleanOperation;
  shapes: readonly Shape[];
  style?: ShapeStyleLike;
}

export interface LineInput extends VisualProps {
  from: PointInput;
  to: PointInput;
  startArrow?: ArrowType;
  endArrow?: ArrowType;
  style?: ShapeStyleLike;
}

export function paragraph(input: ParagraphInput): Paragraph {
  const { parts, ...rest } = input;
  return { ...rest, kind: "paragraph", parts: Array.isArray(parts) ? [...parts] : parts };
}

export function span(text: string, props: InlineTextStyle = {}): InlineSpan {
  return { ...props, kind: "span", text };
}

export function inlineMath(latex: string): InlineMath {
  return { kind: "inlineMath", latex };
}

export function text(input: TextInput): Text {
  return { ...input, kind: "text" };
}

export function shape(input: ShapeInput): Shape {
  return { ...input, kind: "shape" };
}

export function rect(input: Omit<ShapeInput, "geometry"> = {}): Shape {
  return shape({ ...input, geometry: { kind: "rect" } });
}

export function roundRect(input: Omit<ShapeInput, "geometry"> = {}): Shape {
  return shape({ ...input, geometry: { kind: "roundRect" } });
}

export function ellipse(input: Omit<ShapeInput, "geometry"> = {}): Shape {
  return shape({ ...input, geometry: { kind: "ellipse" } });
}

export function path(input: Omit<ShapeInput, "geometry"> & { viewBox: Size; commands: readonly PathCommand[] }): Shape {
  const { viewBox, commands, ...rest } = input;
  return shape({ ...rest, geometry: { kind: "path", viewBox, commands } });
}

export function presetShape<N extends PresetShapeName>(
  input: Omit<ShapeInput, "geometry"> & { preset: N; adjustments?: PresetAdjustmentValues<N> },
): Shape {
  const { preset, adjustments, ...rest } = input;
  if (!isPresetShapeName(preset)) throw new TypeError(`Unknown preset shape: ${String(preset)}`);
  return shape({ ...rest, geometry: { kind: "preset", name: preset, ...(adjustments ? { adjustments: adjustments as Record<string, number> } : {}) } });
}

export function line(input: LineInput): Shape {
  const { from, to, startArrow, endArrow, ...rest } = input;
  return shape({
    ...rest,
    geometry: {
      kind: "line",
      from,
      to,
      ...(startArrow !== undefined ? { startArrow } : {}),
      ...(endArrow !== undefined ? { endArrow } : {}),
    },
  });
}

export function connector(input: ConnectorInput): Shape {
  const { from, to, routing, startArrow, endArrow, ...rest } = input;
  return shape({
    ...rest,
    geometry: {
      kind: "connector",
      ...(routing !== undefined ? { routing } : {}),
      from,
      to,
      ...(startArrow !== undefined ? { startArrow } : {}),
      ...(endArrow !== undefined ? { endArrow } : {}),
    },
  });
}

export function booleanOp(input: BooleanInput): Shape {
  const { op, shapes, ...rest } = input;
  return shape({ ...rest, geometry: { kind: "boolean", op, shapes: [...shapes] } });
}

export function picture(input: PictureInput): Picture {
  return { ...input, kind: "picture" };
}

export function equation(input: EquationInput): Equation {
  return { ...input, kind: "equation" };
}

export function cell(input: CellInput): Cell {
  return { ...input, kind: "cell" };
}

export function table(input: TableInput): Table {
  return { ...input, kind: "table" };
}

export function chart(input: ChartInput): Chart {
  return { ...input, kind: "chart" } as Chart;
}

export function group(input: GroupInput): Group {
  const { children, ...rest } = input;
  return { ...rest, kind: "group", children: children ?? [] };
}

export function container(input: ContainerInput): Container {
  const { children, ...rest } = input;
  return { ...rest, kind: "container", children: children ?? [] };
}

export function defineSection(input: SectionInput): Section {
  return { ...input, kind: "section", slides: [...input.slides] };
}

export function defineSlide(input: SlideInput): Slide {
  return { ...input, kind: "slide", children: input.children ?? [] };
}

function pageSize(input: PageSizeInput | undefined): Size | undefined {
  if (input === undefined) return undefined;
  if (input === "16:9") return { width: 1280, height: 720 };
  if (input === "4:3") return { width: 1024, height: 768 };
  return { ...input };
}

function themeDefinition(theme: Theme | ThemeDefinition): ThemeDefinition {
  return "definition" in theme ? theme.definition : theme;
}

export function definePresentation(input: PresentationInput): Presentation {
  const { theme, size, sections, ...rest } = input;
  const normalizedSize = pageSize(size);
  return {
    ...rest,
    kind: "presentation",
    schemaVersion: SCHEMA_VERSION,
    theme: themeDefinition(theme),
    ...(normalizedSize ? { size: normalizedSize } : {}),
    sections: [...sections],
  };
}
