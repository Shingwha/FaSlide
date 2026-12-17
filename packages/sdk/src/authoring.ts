/* Public authoring values and pure builders. Semantic validation belongs to the compiler. */
import type {
  MotionSpec as CoreMotionSpec,
  PathCommand as CorePathCommand,
  SlideTransitionType,
} from "@faslide/core";
import { AUTHOR_BRAND, LINE_ARROWS } from "./theme-defaults";
import type {
  ArrowType,
  ChartStyleLike,
  ColorValue,
  FillValue,
  FontRef,
  InsetsInput as ThemeInsetsInput,
  RadiusRef,
  ShadowValue,
  SpacingRef,
  StrokeValue,
  StrokeWidthRef,
  SurfaceStyleLike,
  TableStyleLike,
  TextStyleInput,
  TextStyleLike,
  Theme,
} from "./theme";
import {
  isPresetShapeName,
  type PresetShapeName as PresetName,
  type PresetAdjustmentValues,
} from "./presets";

export type { ArrowType, ChartStyleLike, ChartStyleRef, ColorRef, ColorValue, FillValue, FontRef, Insets, RadiusRef, ShadowRef, ShadowValue, SpacingRef, StrokeValue, StrokeWidthRef, SurfaceStyleLike, SurfaceStyleRef, TableStyleLike, TableStyleRef, TextStyleInput, TextStyleLike, TextStyleRef } from "./theme";
export type { PresetAdjustmentName, PresetAdjustmentValues } from "./presets";

export type PathCommand = CorePathCommand;
export type GeometryInput =
  | { kind: "rect" }
  | { kind: "roundRect"; radius?: number | RadiusRef }
  | { kind: "ellipse" }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: { width: number; height: number }; commands: readonly PathCommand[] }
  | { kind: "line"; flipH?: boolean; flipV?: boolean };

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export type BoxInput = [number, number, number, number] | Box;
export type PointInput = [number, number] | { x: number; y: number };
export type PageSizeInput = "16:9" | "4:3" | { width: number; height: number };
export type TextAlign = "start" | "center" | "end";
export type VerticalAlign = "top" | "middle" | "bottom";
export type TextFit = "fixed" | "growShape";

export type SizeInput = number | SpacingRef;
export type RadiusInput = number | RadiusRef;
export type StrokeWidthInput = number | StrokeWidthRef;
export type InsetsInput = ThemeInsetsInput;

export type MotionSpec = CoreMotionSpec extends infer M ? (M extends { target: string } ? Omit<M, "target"> : never) : never;
export type SlideTransition = SlideTransitionType;

/* -------------------------------------------------------------------------- */
/* Shared node traits                                                         */
/* -------------------------------------------------------------------------- */

export interface Identified {
  id?: string;
}
export interface Animated extends Identified {
  motion?: MotionSpec | readonly MotionSpec[];
}
export interface VisualProps extends Animated {
  opacity?: number;
}

/* -------------------------------------------------------------------------- */
/* Background and text values                                                 */
/* -------------------------------------------------------------------------- */

export interface BackgroundImage {
  image: string;
  fit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  opacity?: number;
}
export type BackgroundInput = Exclude<FillValue, null> | BackgroundImage;

export interface SpanProps {
  font?: FontRef;
  color?: ColorValue;
  italic?: boolean;
  underline?: boolean;
}
export interface InlineSpan extends SpanProps {
  readonly text: string;
}
export interface InlineMath {
  readonly latex: string;
}
export type InlinePart = string | InlineSpan | InlineMath;

export interface ListInput {
  kind: "bullet" | "number";
  level?: number;
  start?: number;
}
export interface Paragraph extends TextStyleInput {
  style?: TextStyleLike;
  parts: readonly InlinePart[];
  align?: TextAlign;
  list?: ListInput;
  spaceBefore?: number;
  spaceAfter?: number;
}
export type TextContent = string | Paragraph | readonly (string | Paragraph)[];

export interface TextSpec extends TextStyleInput, Animated {
  box?: BoxInput;
  text: TextContent;
  style?: TextStyleLike;
  align?: TextAlign;
  verticalAlign?: VerticalAlign;
  inset?: InsetsInput;
  fit?: TextFit;
  opacity?: number;
}

/* -------------------------------------------------------------------------- */
/* Shapes, images, formulas                                                   */
/* -------------------------------------------------------------------------- */

export interface ShapeSpec extends VisualProps {
  geometry: GeometryInput;
  box?: BoxInput;
  style?: SurfaceStyleLike;
  fill?: FillValue;
  stroke?: StrokeValue;
  shadow?: ShadowValue;
  radius?: RadiusInput;
  text?: TextContent;
  textStyle?: TextStyleLike;
  textColor?: ColorValue;
  textAlign?: TextAlign;
  verticalAlign?: VerticalAlign;
  inset?: InsetsInput;
  fit?: TextFit;
}
export type ShapeProps = Omit<ShapeSpec, "geometry">;

export interface ImageSpec extends VisualProps {
  src: string;
  box?: BoxInput;
  fit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  alt?: string;
  radius?: number | RadiusRef;
  stroke?: StrokeValue;
  shadow?: ShadowValue;
}

export interface FormulaSpec extends Identified {
  latex: string;
  box?: BoxInput;
  fontSize?: number;
  color?: ColorValue;
  align?: TextAlign;
  opacity?: number;
}

/* -------------------------------------------------------------------------- */
/* Tables                                                                     */
/* -------------------------------------------------------------------------- */

export interface TableColumnInput {
  width?: number;
  align?: TextAlign;
}
export interface TableCellBordersInput {
  top?: StrokeValue;
  right?: StrokeValue;
  bottom?: StrokeValue;
  left?: StrokeValue;
}
export interface CellInput {
  text: TextContent;
  style?: TextStyleLike;
  align?: TextAlign;
  verticalAlign?: VerticalAlign;
  fill?: FillValue;
  colSpan?: number;
  rowSpan?: number;
  borders?: TableCellBordersInput | null;
  padding?: InsetsInput;
}
export interface TableSpec extends Animated {
  box?: BoxInput;
  columns: readonly (number | TableColumnInput)[];
  rows: readonly (readonly CellInput[])[];
  style?: TableStyleLike;
  headerRows?: number;
  rowHeights?: readonly number[];
  border?: StrokeValue;
}

/* -------------------------------------------------------------------------- */
/* Charts                                                                     */
/* -------------------------------------------------------------------------- */

export interface ValueSeries {
  name: string;
  values: readonly number[];
  color?: ColorValue;
}
export interface XYSeries extends ValueSeries {
  xValues: readonly number[];
}
export interface BubbleSeries extends XYSeries {
  sizeValues: readonly number[];
}
export interface OHLCSeries extends ValueSeries {
  openValues?: readonly number[];
  highValues: readonly number[];
  lowValues: readonly number[];
}
export interface ComboSeries extends ValueSeries {
  type: "column" | "line" | "area";
}

export interface ChartYAxis {
  title?: string;
  min?: number;
  max?: number;
  numberFormat?: "number" | "percent" | "integer";
}

export interface ChartCommon extends Animated {
  categories: readonly string[];
  box?: BoxInput;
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
export type ChartType = ClassicChartType | "treemap" | "sunburst";

export type ClassicChartSpec = ChartCommon &
  (
    | { type: "column" | "bar" | "line" | "area" | "waterfall"; series: readonly ValueSeries[] }
    | { type: "pie" | "doughnut"; series: readonly [ValueSeries] }
    | { type: "scatter"; series: readonly XYSeries[] }
    | { type: "bubble"; series: readonly BubbleSeries[] }
    | { type: "radar"; series: readonly ValueSeries[]; radarStyle?: "standard" | "marker" | "filled" }
    | { type: "candlestick"; series: readonly OHLCSeries[] }
    | { type: "combo"; series: readonly ComboSeries[] }
  );

export interface HierarchyNode {
  id?: string;
  name: string;
  value?: number;
  color?: ColorValue;
  children?: readonly HierarchyNode[];
}

export interface HierarchyChartSpec extends Animated {
  type: "treemap" | "sunburst";
  nodes: readonly HierarchyNode[];
  name?: string;
  box?: BoxInput;
  title?: string;
  style?: ChartStyleLike;
  showLegend?: boolean;
  legendPosition?: "top" | "bottom" | "right";
  showDataLabels?: boolean;
  labelContent?: "category" | "value";
  levels?: number;
}
export type ChartSpec = ClassicChartSpec | HierarchyChartSpec;

/* -------------------------------------------------------------------------- */
/* Layouts, native groups and children                                        */
/* -------------------------------------------------------------------------- */

export type StackAlign = "start" | "center" | "end" | "stretch";

export interface StackSpec extends Identified {
  readonly box: BoxInput;
  gap?: SizeInput;
  padding?: InsetsInput;
  align?: StackAlign;
  children: AuthorChildren;
}
export interface RowSpec extends Identified {
  readonly box: BoxInput;
  gap?: SizeInput;
  padding?: InsetsInput;
  align?: StackAlign;
  children: AuthorChildren;
}
export interface GridSpec extends Identified {
  readonly box: BoxInput;
  columns: number;
  gap?: SizeInput;
  columnGap?: SizeInput;
  rowGap?: SizeInput;
  padding?: InsetsInput;
  align?: StackAlign;
  children: AuthorChildren;
}
export interface GroupSpec extends VisualProps {
  box?: BoxInput;
  children: AuthorChildren;
}

export type AuthorNode =
  | TextSpec | ShapeSpec | ImageSpec | FormulaSpec | TableSpec | ChartSpec
  | StackSpec | RowSpec | GridSpec | GroupSpec;
export type AuthorChild = AuthorNode | false | null | undefined | readonly AuthorChild[];
export type AuthorChildren = AuthorChild | readonly AuthorChildren[];
export type Component<Props = Record<string, never>> = (props: Props) => AuthorChildren;

/* -------------------------------------------------------------------------- */
/* Deck, sections and slides                                                  */
/* -------------------------------------------------------------------------- */

export interface DeckDefaults {
  background?: BackgroundInput;
}
export interface DeckInput {
  title: string;
  theme: Theme;
  size?: PageSizeInput;
  language?: string;
  author?: string;
  subject?: string;
  fontEmbedding?: "none" | "subset" | "full";
  defaults?: DeckDefaults;
  sections: readonly SectionSpec[];
}
export interface DeckSpec extends Omit<DeckInput, "sections"> {
  readonly sections: readonly SectionSpec[];
}
export interface SectionInput {
  id?: string;
  title?: string;
  background?: BackgroundInput;
  slides: readonly SlideSpec[];
}
export interface SectionSpec extends Omit<SectionInput, "slides"> {
  readonly slides: readonly SlideSpec[];
}
export interface SlideInput {
  id?: string;
  background?: BackgroundInput;
  notes?: string;
  transition?: SlideTransition;
  children?: AuthorChildren;
}
export interface SlideSpec extends Omit<SlideInput, "children"> {
  readonly children: AuthorChildren;
}

/* -------------------------------------------------------------------------- */
/* Pure constructors                                                          */
/* -------------------------------------------------------------------------- */

export type PresetShapeName = PresetName;

function branded<T extends object>(value: T, kind: string): T {
  Object.defineProperty(value, AUTHOR_BRAND, { value: kind, enumerable: false, configurable: true });
  return value;
}

/** Builders preserve author fields and never flatten children or fill style defaults. */
export function paragraph(input: Omit<Paragraph, never>): Paragraph {
  const { parts, ...rest } = input;
  return branded({ ...rest, parts: Array.isArray(parts) ? [...parts] : parts } as Paragraph, "paragraph");
}
export function span(text: string, props: SpanProps = {}): InlineSpan {
  return branded({ ...props, text } as InlineSpan, "span");
}
export function inlineMath(latex: string): InlineMath {
  return branded({ latex } as InlineMath, "inlineMath");
}
export function text(input: Omit<TextSpec, never>): TextSpec {
  return branded({ ...input }, "text");
}
export function shape(input: ShapeSpec): ShapeSpec {
  return branded({ ...input }, "shape");
}
export function rect(input: ShapeProps = {}): ShapeSpec {
  return shape({ ...input, geometry: { kind: "rect" } });
}
export function roundRect(input: ShapeProps = {}): ShapeSpec {
  return shape({ ...input, geometry: { kind: "roundRect", radius: input.radius } });
}
export function ellipse(input: ShapeProps = {}): ShapeSpec {
  return shape({ ...input, geometry: { kind: "ellipse" } });
}
export function path(input: ShapeProps & {
  viewBox: { width: number; height: number };
  commands: readonly PathCommand[];
}): ShapeSpec {
  const { viewBox, commands, ...rest } = input;
  return shape({ ...rest, geometry: { kind: "path", viewBox, commands } });
}
export function presetShape<N extends PresetShapeName>(input: ShapeProps & {
  name: N;
  adjustments?: PresetAdjustmentValues<N>;
}): ShapeSpec {
  const { name, adjustments, ...rest } = input;
  if (!isPresetShapeName(name)) throw new TypeError(`Unknown preset shape: ${String(name)}`);
  const normalizedAdjustments = adjustments
    ? Object.fromEntries(Object.entries(adjustments).filter((entry): entry is [string, number] => entry[1] !== undefined))
    : undefined;
  return shape({
    ...rest,
    box: rest.box ?? [0, 0, 80, 80],
    geometry: { kind: "preset", name, ...(normalizedAdjustments ? { adjustments: normalizedAdjustments } : {}) },
  });
}
export interface LineInput extends VisualProps {
  from: PointInput;
  to: PointInput;
  stroke?: StrokeValue;
  startArrow?: ArrowType;
  endArrow?: ArrowType;
  shadow?: ShadowValue;
}
export function line(input: LineInput): ShapeSpec {
  const { from, to, stroke: strokeValue, startArrow, endArrow, shadow: shadowValue, ...rest } = input;
  const point = (p: PointInput) => (Array.isArray(p) ? { x: p[0], y: p[1] } : { x: p.x, y: p.y });
  const a = point(from);
  const b = point(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const result = shape({
    ...rest,
    box: [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(1, Math.abs(dx)), Math.max(1, Math.abs(dy))],
    geometry: { kind: "line", ...(dx < 0 ? { flipH: true } : {}), ...(dy < 0 ? { flipV: true } : {}) },
    fill: null,
    stroke: strokeValue === undefined ? { color: "#111827", width: 1, dash: "solid" } : strokeValue,
    ...(shadowValue !== undefined ? { shadow: shadowValue } : {}),
  });
  if (startArrow !== undefined || endArrow !== undefined) {
    const arrows: { startArrow?: ArrowType; endArrow?: ArrowType } = {};
    if (startArrow !== undefined) arrows.startArrow = startArrow;
    if (endArrow !== undefined) arrows.endArrow = endArrow;
    Object.defineProperty(result, LINE_ARROWS, { value: Object.freeze(arrows), enumerable: false });
  }
  return result;
}
export function image(input: ImageSpec): ImageSpec {
  return branded({ ...input }, "image");
}
export function cell(input: CellInput): CellInput {
  return branded({ ...input }, "cell");
}
export function table(input: TableSpec): TableSpec {
  return branded({ ...input }, "table");
}
export function formula(input: FormulaSpec): FormulaSpec {
  return branded({ ...input }, "formula");
}
export function chart(input: ChartSpec): ChartSpec {
  return branded({ ...input } as ChartSpec, "chart");
}

function childrenOf(value: unknown): AuthorChildren {
  return (value === undefined ? [] : value) as AuthorChildren;
}
export function stack(input: Omit<StackSpec, "children"> & { children: AuthorChildren }): StackSpec {
  const { children, ...rest } = input;
  return branded({ ...rest, children: childrenOf(children) }, "stack");
}
export function row(input: Omit<RowSpec, "children"> & { children: AuthorChildren }): RowSpec {
  const { children, ...rest } = input;
  return branded({ ...rest, children: childrenOf(children) }, "row");
}
export function grid(input: Omit<GridSpec, "children"> & { children: AuthorChildren }): GridSpec {
  const { children, ...rest } = input;
  return branded({ ...rest, children: childrenOf(children) }, "grid");
}
export function group(input: Omit<GroupSpec, "children"> & { children: AuthorChildren }): GroupSpec {
  const { children, ...rest } = input;
  return branded({ ...rest, children: childrenOf(children) }, "group");
}

export function defineDeck(input: DeckInput): DeckSpec {
  const source = (input ?? {}) as DeckInput;
  const sections = source.sections;
  return branded(
    { ...source, sections: Array.isArray(sections) ? [...sections] : sections } as DeckSpec,
    "deck",
  );
}
export function section(input: SectionInput): SectionSpec {
  const source = (input ?? {}) as SectionInput;
  const slides = source.slides;
  return branded(
    { ...source, slides: Array.isArray(slides) ? [...slides] : slides } as SectionSpec,
    "section",
  );
}
export function slide(input: SlideInput): SlideSpec {
  const source = (input ?? {}) as SlideInput;
  return branded({ ...source, children: childrenOf(source.children) } as SlideSpec, "slide");
}
