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
  Rect,
  Size,
  SlideTransition,
  TextAlign,
  TextAutoSize,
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
  image: string;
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

export type SpanProps = InlineTextStyle;

export interface InlineSpan extends SpanProps {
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
  style?: TextStyleLike;
  align?: TextAlign;
  list?: ListInput;
  spaceBefore?: number;
  spaceAfter?: number;
}

export type TextContent = string | Paragraph | readonly (string | Paragraph)[];

export interface TextFrame {
  text: TextContent;
  style?: TextStyleLike;
  padding?: Padding;
  textAlign?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  autoSize?: TextAutoSize;
}

export type GeometryInput =
  | { kind: "rect" }
  | { kind: "roundRect" }
  | { kind: "ellipse" }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: Size; commands: readonly PathCommand[] }
  | { kind: "line"; flipH?: boolean; flipV?: boolean; startArrow?: ArrowType; endArrow?: ArrowType }
  | { kind: "connector"; routing?: ConnectorRouting; from: ConnectorAnchorInput; to: ConnectorAnchorInput; startArrow?: ArrowType; endArrow?: ArrowType }
  | { kind: "boolean"; op: BooleanOperation; shapes: readonly Shape[] };

export type ConnectorAnchorInput =
  | readonly [number, number]
  | { x: number; y: number }
  | { node: string; side?: ConnectorSide; site?: number };

export interface Shape extends VisualProps {
  kind: "shape";
  frame?: Rect;
  size?: Size;
  geometry: GeometryInput;
  style?: ShapeStyleLike;
  textFrame?: TextFrame;
}

export type ShapeInput = Omit<Shape, "kind" | "frame"> & {
  frame?: FrameInput;
};

export type TextInput = Omit<Shape, "kind" | "geometry" | "style" | "textFrame" | "frame"> & {
  frame?: FrameInput;
  text: TextContent;
  style?: TextStyleLike;
  padding?: Padding;
  textAlign?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  autoSize?: TextAutoSize;
};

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
  frame?: Rect;
  size?: Size;
  objectFit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  alt?: string;
  style?: PictureStyle;
}

export type PictureInput = Omit<Picture, "kind" | "frame"> & {
  frame?: FrameInput;
};

export interface Equation extends Identified {
  kind: "equation";
  latex: string;
  frame?: Rect;
  size?: Size;
  fontSize?: number;
  color?: ColorValue;
  textAlign?: TextAlign;
  opacity?: number;
}

export type EquationInput = Omit<Equation, "kind" | "frame"> & {
  frame?: FrameInput;
};

export interface TableColumn {
  width?: number;
  align?: TextAlign;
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
  style?: TextStyleLike;
  align?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  fill?: FillValue;
  colSpan?: number;
  rowSpan?: number;
  borders?: TableCellBorders | "none";
  padding?: Padding;
}

export type CellInput = Omit<Cell, "kind">;

export interface Table extends Animated {
  kind: "table";
  frame?: Rect;
  size?: Size;
  columns: readonly (number | TableColumn)[];
  rows: readonly (readonly Cell[])[];
  style?: TableStyleLike;
  headerRows?: number;
  rowHeights?: readonly number[];
  border?: StrokeValue;
}

export type TableInput = Omit<Table, "kind" | "frame"> & {
  frame?: FrameInput;
};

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
  yAxis?: ChartYAxis;
}

export type ClassicChartType =
  | "column" | "bar" | "line" | "area" | "pie" | "doughnut"
  | "scatter" | "bubble" | "radar" | "candlestick" | "waterfall" | "combo";

export type ClassicChartSpec = ChartCommon & (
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
  name?: string;
  labelContent?: "category" | "value";
  maxDepth?: number;
}

export type ChartSpec = ClassicChartSpec | HierarchyChartSpec;

export interface Chart extends Animated {
  kind: "chart";
  frame?: Rect;
  size?: Size;
  spec: ChartSpec;
}

export type ChartInput = Omit<Chart, "kind" | "frame" | "spec"> & ChartSpec & {
  frame?: FrameInput;
};

export type ContainerAlign = "flex-start" | "flex-end" | "center" | "stretch" | "start" | "end";
export type ContainerJustify = "flex-start" | "flex-end" | "center" | "space-between" | "space-around" | "start" | "end";

export interface Container extends Identified {
  kind: "container";
  frame?: Rect;
  size?: Size;
  display: "flex" | "grid";
  flexDirection?: "row" | "column";
  gap?: SpacingValue;
  rowGap?: SpacingValue;
  columnGap?: SpacingValue;
  alignItems?: ContainerAlign;
  justifyContent?: ContainerJustify;
  gridTemplateColumns?: string;
  padding?: Padding;
  children: AuthorChildren;
}

export type ContainerInput = Omit<Container, "kind" | "frame" | "children"> & {
  frame?: FrameInput;
  children: AuthorChildren;
};

export interface Group extends VisualProps {
  kind: "group";
  frame?: Rect;
  size?: Size;
  children: AuthorChildren;
}

export type GroupInput = Omit<Group, "kind" | "frame"> & {
  frame?: FrameInput;
};

export type AuthorNode = Shape | Picture | Equation | Table | Chart | Group | Container;
export type AuthorChild = AuthorNode | false | null | undefined | readonly AuthorChild[];
export type AuthorChildren = AuthorChild | readonly AuthorChildren[];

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
  transition?: SlideTransition;
  children: AuthorChildren;
}

export type SlideInput = Omit<Slide, "kind" | "children"> & { children?: AuthorChildren };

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

export type ShapeProps = Omit<ShapeInput, "geometry">;
export type LineInput = Omit<ShapeInput, "geometry" | "textFrame" | "size" | "frame"> & {
  from: PointInput;
  to: PointInput;
  startArrow?: ArrowType;
  endArrow?: ArrowType;
};

export interface ConnectorInput extends VisualProps {
  from: ConnectorAnchorInput;
  to: ConnectorAnchorInput;
  routing?: ConnectorRouting;
  startArrow?: ArrowType;
  endArrow?: ArrowType;
  style?: ShapeStyleLike;
}

function toRect(input: FrameInput): Rect {
  if (Array.isArray(input)) {
    const tuple = input as readonly [number, number, number, number];
    return { left: tuple[0], top: tuple[1], width: tuple[2], height: tuple[3] };
  }
  return { ...(input as Rect) };
}

function frameFields(input: { frame?: FrameInput; size?: Size }): { frame?: Rect; size?: Size } {
  if (input.frame !== undefined && input.size !== undefined) {
    throw new TypeError("Provide either frame or size, not both.");
  }
  const out: { frame?: Rect; size?: Size } = {};
  if (input.frame !== undefined) out.frame = toRect(input.frame);
  if (input.size !== undefined) out.size = { ...input.size };
  return out;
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

export function paragraph(input: Omit<Paragraph, "kind">): Paragraph {
  const { parts, ...rest } = input;
  return { ...rest, kind: "paragraph", parts: Array.isArray(parts) ? [...parts] : parts };
}

export function span(text: string, props: SpanProps = {}): InlineSpan {
  return { ...props, kind: "span", text };
}

export function inlineMath(latex: string): InlineMath {
  return { kind: "inlineMath", latex };
}

export function text(input: TextInput): Shape {
  const { frame, size, text: content, style, padding, textAlign, verticalAnchor, autoSize, ...rest } = input;
  return {
    ...rest,
    kind: "shape",
    ...frameFields({ frame, size }),
    geometry: { kind: "rect" },
    textFrame: {
      text: content,
      ...(style !== undefined ? { style } : {}),
      ...(padding !== undefined ? { padding } : {}),
      ...(textAlign !== undefined ? { textAlign } : {}),
      ...(verticalAnchor !== undefined ? { verticalAnchor } : {}),
      ...(autoSize !== undefined ? { autoSize } : {}),
    },
  };
}

export function shape(input: ShapeInput): Shape {
  const { frame, ...rest } = input;
  return { ...rest, kind: "shape", ...frameFields({ frame, size: rest.size }) };
}

export function rect(input: ShapeProps = {}): Shape {
  return shape({ ...input, geometry: { kind: "rect" } });
}

export function roundRect(input: ShapeProps = {}): Shape {
  return shape({ ...input, geometry: { kind: "roundRect" } });
}

export function ellipse(input: ShapeProps = {}): Shape {
  return shape({ ...input, geometry: { kind: "ellipse" } });
}

export function path(input: ShapeProps & { viewBox: Size; commands: readonly PathCommand[] }): Shape {
  const { viewBox, commands, ...rest } = input;
  return shape({ ...rest, geometry: { kind: "path", viewBox, commands } });
}

export function presetShape<N extends PresetShapeName>(input: ShapeProps & { name: N; adjustments?: PresetAdjustmentValues<N> }): Shape {
  const { name, adjustments, ...rest } = input;
  if (!isPresetShapeName(name)) throw new TypeError(`Unknown preset shape: ${String(name)}`);
  return shape({ ...rest, geometry: { kind: "preset", name, ...(adjustments ? { adjustments: adjustments as Record<string, number> } : {}) } });
}

export function line(input: LineInput): Shape {
  const { from, to, startArrow, endArrow, ...rest } = input;
  const point = (value: PointInput) => Array.isArray(value)
    ? { x: (value as readonly [number, number])[0], y: (value as readonly [number, number])[1] }
    : value as { x: number; y: number };
  const a = point(from);
  const b = point(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return shape({
    ...rest,
    geometry: {
      kind: "line",
      ...(dx < 0 ? { flipH: true } : {}),
      ...(dy < 0 ? { flipV: true } : {}),
      ...(startArrow !== undefined ? { startArrow } : {}),
      ...(endArrow !== undefined ? { endArrow } : {}),
    },
    frame: { left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), width: Math.abs(dx), height: Math.abs(dy) },
  });
}

function connectorAnchor(anchor: ConnectorAnchorInput): { x: number; y: number } | { node: string; side?: ConnectorSide; site?: number } {
  if (Array.isArray(anchor)) {
    const tuple = anchor as readonly [number, number];
    return { x: tuple[0], y: tuple[1] };
  }
  return { ...(anchor as object) } as { x: number; y: number } | { node: string; side?: ConnectorSide; site?: number };
}

export function connector(input: ConnectorInput): Shape {
  const { from, to, routing = "straight", startArrow, endArrow, ...rest } = input;
  return shape({
    ...rest,
    geometry: {
      kind: "connector",
      routing,
      from: connectorAnchor(from),
      to: connectorAnchor(to),
      ...(startArrow !== undefined ? { startArrow } : {}),
      ...(endArrow !== undefined ? { endArrow } : {}),
    },
  });
}

export function picture(input: PictureInput): Picture {
  const { frame, ...rest } = input;
  return { ...rest, kind: "picture", ...frameFields({ frame, size: rest.size }) };
}

export function equation(input: EquationInput): Equation {
  const { frame, ...rest } = input;
  return { ...rest, kind: "equation", ...frameFields({ frame, size: rest.size }) };
}

export function cell(input: CellInput): Cell {
  return { ...input, kind: "cell" };
}

export function table(input: TableInput): Table {
  const { frame, ...rest } = input;
  return { ...rest, kind: "table", ...frameFields({ frame, size: rest.size }) };
}

export function chart(input: ChartInput): Chart {
  const { frame, size, id, name, animation, ...spec } = input;
  const hierarchy = spec.type === "treemap" || spec.type === "sunburst";
  return {
    kind: "chart",
    ...(id !== undefined ? { id } : {}),
    ...(!hierarchy && name !== undefined ? { name } : {}),
    ...(animation !== undefined ? { animation } : {}),
    ...frameFields({ frame, size }),
    spec: hierarchy && name !== undefined ? { ...spec, name } : spec,
  };
}

export function group(input: GroupInput): Group {
  const { frame, children, ...rest } = input;
  return { ...rest, kind: "group", ...frameFields({ frame, size: rest.size }), children: children ?? [] };
}

export function container(input: ContainerInput): Container {
  const { frame, size, children, ...rest } = input;
  return { ...rest, kind: "container", ...frameFields({ frame, size }), children: children ?? [] };
}

export function Section(input: SectionInput): Section {
  return { ...input, kind: "section", slides: [...input.slides] };
}

export function Slide(input: SlideInput): Slide {
  return { ...input, kind: "slide", children: input.children ?? [] };
}

export function Presentation(input: PresentationInput): Presentation {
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
