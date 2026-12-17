/* Public authoring values and pure builders. Semantic validation belongs to the compiler. */
import type {
  GeometryDef as CoreGeometry,
  Insets as CoreInsets,
  MotionSpec as CoreMotionSpec,
  PathCommand as CorePathCommand,
  SlideTransitionType,
} from "@faslide/core";
import {
  defineChartStyle,
  defineSurfaceStyle,
  defineTableStyle,
  defineTextStyle,
  type ChartStyle,
  type ChartStyleInput,
  type ChartStyleRef,
  type ColorRef,
  type ColorValue,
  type FontRef,
  type NumberRef,
  type PaintValue,
  type ShadowRef,
  type ShadowValue,
  type StrokeValue,
  type SurfaceStyle,
  type SurfaceStyleRef,
  type TableStyle,
  type TableStyleRef,
  type TextStyle,
  type TextStyleRef,
  type Theme,
} from "./theme";
import { PRESET_SHAPE_GROUPS as PRESET_GROUPS, PRESET_SHAPE_NAMES as PRESET_NAMES, presetPathCommands, type PresetShapeGroupId as PresetGroup, type PresetShapeName as PresetName } from "./presets";

export { defineChartStyle, defineSurfaceStyle, defineTableStyle, defineTextStyle } from "./theme";

export type HexColor = `#${string}`;
export type PathCommand = CorePathCommand;
export type GeometryInput = CoreGeometry;
export type InsetsInput = number | Partial<CoreInsets> | { all?: NumberRef<"spacing"> };
export type SizeInput = number | NumberRef<"spacing">;
export type RadiusInput = number | NumberRef<"radius">;
export type StrokeWidthInput = number | NumberRef<"strokeWidth">;
export type TextAlign = "start" | "center" | "end";
export type VerticalAlign = "top" | "middle" | "bottom";
export type PointInput = [number, number] | { x: number; y: number };
export type PageSizeInput = "16:9" | "4:3" | { width: number; height: number };
export type MotionSpec = CoreMotionSpec extends infer M ? (M extends { target: string } ? Omit<M, "target"> : never) : never;
export type SlideTransition = SlideTransitionType;
export type TextStyleLike = TextStyle | TextStyleRef;
export type SurfaceStyleLike = SurfaceStyle | SurfaceStyleRef;
export type TableStyleLike = TableStyle | TableStyleRef;
export type ChartStyleLike = ChartStyle | ChartStyleRef;

export interface CommonProps {
  id?: string;
  motion?: MotionSpec | MotionSpec[];
  opacity?: number;
}

export interface BackgroundImage {
  image: string;
  fit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  opacity?: number;
}
export type BackgroundInput = ColorValue | PaintValue | { __type: "linearGradient" } | BackgroundImage;

export interface TextOverrides {
  style?: TextStyleLike;
  font?: FontRef;
  size?: number;
  lineHeight?: number;
  tracking?: number;
  color?: ColorValue;
  italic?: boolean;
  underline?: boolean;
}

export interface SpanProps {
  font?: FontRef;
  color?: ColorValue;
  italic?: boolean;
  underline?: boolean;
}

export interface InlineSpan extends SpanProps {
  readonly __author: "span";
  readonly text: string;
}
export interface InlineMath {
  readonly __author: "inlineMath";
  readonly latex: string;
}
export type InlinePart = string | InlineSpan | InlineMath;

export interface Paragraph extends TextOverrides {
  readonly __author: "paragraph";
  readonly parts: InlinePart[];
  align?: TextAlign;
  list?: { kind: "bullet" | "number"; level?: number };
  spaceBefore?: number;
  spaceAfter?: number;
}
export type TextContent = string | Paragraph | Array<string | Paragraph>;

export interface TextBodyOptions extends TextOverrides {
  align?: TextAlign;
  verticalAlign?: VerticalAlign;
  inset?: InsetsInput;
  fit?: "fixed" | "growShape";
}

export interface TextSpec extends CommonProps, TextBodyOptions {
  readonly __author: "text";
  readonly text: TextContent;
  box?: BoxInput;
}

export interface ShapeSpec extends CommonProps {
  readonly __author: "shape";
  readonly geometry: GeometryInput;
  box?: BoxInput;
  /** Optional reusable appearance recipe; explicit fields override its values. */
  appearance?: SurfaceStyleLike;
  fill?: PaintValue;
  stroke?: StrokeValue | null;
  shadow?: ShadowValue;
  radius?: RadiusInput;
  text?: TextContent;
  textStyle?: TextStyleLike;
  textColor?: ColorValue;
  textAlign?: TextAlign;
  verticalAlign?: VerticalAlign;
  inset?: InsetsInput;
  fit?: "fixed" | "growShape";
}

export interface ImageSpec extends CommonProps {
  readonly __author: "image";
  readonly src: string;
  box?: BoxInput;
  fit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  alt?: string;
  radius?: number | NumberRef<"radius">;
  shape?: "rect" | "roundRect" | "ellipse" | "circle" | string;
  mask?: unknown;
  border?: StrokeValue | null;
  shadow?: ShadowValue;
}

export interface FormulaSpec extends CommonProps {
  readonly __author: "formula";
  readonly latex: string;
  box?: BoxInput;
  fontSize?: number;
  color?: ColorValue;
  align?: TextAlign;
}

export interface TableColumnInput {
  width?: number;
  align?: TextAlign;
}
export interface TableCellBordersInput {
  top?: TableBorderInput | null;
  right?: TableBorderInput | null;
  bottom?: TableBorderInput | null;
  left?: TableBorderInput | null;
}
export interface TableBorderInput {
  color?: ColorValue;
  width?: number | NumberRef<"strokeWidth">;
  dash?: "solid" | "dash" | "dot";
}
export interface CellSpec {
  readonly __author: "cell";
  text: TextContent;
  style?: TextStyleLike;
  font?: FontRef;
  size?: number;
  color?: ColorValue;
  align?: TextAlign;
  verticalAlign?: VerticalAlign;
  fill?: PaintValue;
  colSpan?: number;
  rowSpan?: number;
  borders?: TableCellBordersInput | null;
  padding?: InsetsInput;
}
export interface TableSpec extends CommonProps {
  readonly __author: "table";
  box?: BoxInput;
  columns: Array<TableColumnInput | number>;
  rows: CellSpec[][];
  style?: TableStyleLike;
  headerRows?: number;
  rowHeights?: number[];
  border?: TableBorderInput | null;
  padding?: InsetsInput;
  headerFill?: PaintValue;
  headerStyle?: TextStyleLike;
  headerColor?: ColorValue;
  bodyFill?: PaintValue;
  bodyStyle?: TextStyleLike;
  bodyColor?: ColorValue;
  stripeFill?: PaintValue;
  stripeRows?: boolean;
}

export interface ValueSeries {
  name: string;
  values: number[];
  color?: ColorValue;
}
export interface XYSeries extends ValueSeries {
  xValues: number[];
}
export interface BubbleSeries extends XYSeries {
  sizeValues: number[];
}
export interface OHLCSeries extends ValueSeries {
  openValues?: number[];
  highValues: number[];
  lowValues: number[];
}
export interface ComboSeries extends ValueSeries {
  type: "column" | "line" | "area";
  axis?: "primary" | "secondary";
}
export interface ChartYAxis {
  title?: string;
  min?: number;
  max?: number;
  numberFormat?: "number" | "percent" | "integer";
}
export interface ChartCommon extends CommonProps {
  categories: string[];
  box?: BoxInput;
  title?: string;
  showLegend?: boolean;
  legendPosition?: "top" | "bottom" | "right";
  showDataLabels?: boolean;
  style?: ChartStyleLike;
  yAxis?: ChartYAxis;
}
export type ClassicChartType = "column" | "bar" | "line" | "area" | "pie" | "doughnut" | "scatter" | "bubble" | "radar" | "candlestick" | "waterfall" | "combo";
export type ChartType = ClassicChartType | "treemap" | "sunburst";
export type ClassicChartSpec = ChartCommon & (
  | { readonly __author: "chart"; type: "column" | "bar" | "line" | "area" | "waterfall"; series: ValueSeries[] }
  | { readonly __author: "chart"; type: "pie" | "doughnut"; series: [ValueSeries] }
  | { readonly __author: "chart"; type: "scatter"; series: XYSeries[] }
  | { readonly __author: "chart"; type: "bubble"; series: BubbleSeries[] }
  | { readonly __author: "chart"; type: "radar"; series: ValueSeries[]; radarStyle?: "standard" | "marker" | "filled" }
  | { readonly __author: "chart"; type: "candlestick"; series: OHLCSeries[] }
  | { readonly __author: "chart"; type: "combo"; series: ComboSeries[] }
);

export interface HierarchyNode {
  id?: string;
  name: string;
  value?: number;
  color?: ColorValue;
  children?: HierarchyNode[];
}
export interface HierarchyChartSpec extends CommonProps {
  readonly __author: "chart";
  type: "treemap" | "sunburst";
  nodes: HierarchyNode[];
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

export type AuthorNode = TextSpec | ShapeSpec | ImageSpec | FormulaSpec | TableSpec | ChartSpec | StackSpec | RowSpec | GridSpec | GroupSpec;

export interface StackSpec extends CommonProps {
  readonly __author: "stack";
  box: BoxInput;
  gap?: SizeInput;
  padding?: InsetsInput;
  align?: "start" | "center" | "end" | "stretch";
  children: AuthorNode[];
}
export interface RowSpec extends Omit<StackSpec, "__author"> {
  readonly __author: "row";
}
export interface GridSpec extends Omit<StackSpec, "__author" | "gap"> {
  readonly __author: "grid";
  columns: number;
  gap?: SizeInput;
  columnGap?: SizeInput;
  rowGap?: SizeInput;
}
export interface GroupSpec extends CommonProps {
  readonly __author: "group";
  box?: BoxInput;
  children: AuthorNode[];
}

type BoxInput = [number, number, number, number] | { x: number; y: number; width: number; height: number };
export type { BoxInput };
export type Box = { x: number; y: number; width: number; height: number };

/** Builders deliberately do not validate semantic values; see compiler normalization. */
export function paragraph(input: Omit<Paragraph, "__author">): Paragraph {
  return { ...input, parts: [...(input.parts ?? [])], __author: "paragraph" };
}
export function span(text: string, props: SpanProps = {}): InlineSpan {
  return { ...props, text, __author: "span" };
}
export function inlineMath(latex: string): InlineMath {
  return { latex, __author: "inlineMath" };
}
export function text(input: Omit<TextSpec, "__author">): TextSpec {
  return { ...input, __author: "text" };
}
export function shape(input: Omit<ShapeSpec, "__author">): ShapeSpec {
  return { ...input, __author: "shape" };
}
export function rect(input: Omit<ShapeSpec, "__author" | "geometry"> = {}): ShapeSpec {
  return shape({ ...input, geometry: { kind: "rect" } });
}
export function roundRect(input: Omit<ShapeSpec, "__author" | "geometry"> = {}): ShapeSpec {
  return shape({ ...input, geometry: { kind: "roundRect", radius: input.radius as any } });
}
export function ellipse(input: Omit<ShapeSpec, "__author" | "geometry"> = {}): ShapeSpec {
  return shape({ ...input, geometry: { kind: "ellipse" } });
}
export function path(input: Omit<ShapeSpec, "__author" | "geometry"> & {
  viewBox: { width: number; height: number };
  commands: PathCommand[];
  fillRule?: "nonzero" | "evenodd";
}): ShapeSpec {
  const { viewBox, commands, fillRule, ...rest } = input;
  return shape({ ...rest, geometry: { kind: "path", viewBox, commands, ...(fillRule ? { fillRule } : {}) } });
}
export type PresetShapeName = PresetName;
export type PresetShapeGroupId = PresetGroup;
export const PRESET_SHAPE_NAMES: PresetShapeName[] = PRESET_NAMES;
export const PRESET_SHAPE_GROUPS: Array<{ id: string; names: string[] }> = PRESET_GROUPS;
export function presetShape(input: Omit<ShapeSpec, "__author" | "geometry"> & { name: PresetShapeName }): ShapeSpec {
  const { name, ...rest } = input;
  const commands = presetPathCommands(name);
  if (!commands) throw new TypeError(`Unknown preset shape: ${name}`);
  return path({
    ...rest,
    id: rest.id ?? `shape-${name}`,
    box: rest.box ?? [0, 0, 80, 80],
    viewBox: { width: 100, height: 100 },
    commands: commands.map((command) => ({ ...command })),
    fill: rest.fill !== undefined ? rest.fill : undefined,
    stroke: rest.stroke !== undefined ? rest.stroke : undefined,
  });
}
export function line(input: CommonProps & {
  from: PointInput;
  to: PointInput;
  stroke?: StrokeValue | null;
  startArrow?: "none" | "triangle" | "stealth" | "diamond" | "oval";
  endArrow?: "none" | "triangle" | "stealth" | "diamond" | "oval";
  shadow?: ShadowValue;
}): ShapeSpec {
  const { from, to, stroke: strokeValue, startArrow, endArrow, shadow: shadowValue, ...rest } = input;
  const point = (p: PointInput) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p);
  const a = point(from);
  const b = point(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    ...rest,
    __author: "shape",
    box: [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(1, Math.abs(dx)), Math.max(1, Math.abs(dy))],
    geometry: { kind: "line", ...(dx < 0 ? { flipH: true } : {}), ...(dy < 0 ? { flipV: true } : {}) },
    fill: null,
    stroke: strokeValue === undefined
      ? { __type: "stroke", color: "text" as unknown as ColorValue, width: 1, dash: "solid", ...(startArrow ? { startArrow } : {}), ...(endArrow ? { endArrow } : {}) }
      : strokeValue
        ? { ...strokeValue, ...(startArrow !== undefined ? { startArrow } : {}), ...(endArrow !== undefined ? { endArrow } : {}) }
        : null,
    ...(shadowValue !== undefined ? { shadow: shadowValue } : {}),
  };
}
export function image(input: Omit<ImageSpec, "__author">): ImageSpec {
  return { ...input, __author: "image" };
}
export function cell(input: Omit<CellSpec, "__author">): CellSpec {
  return { ...input, __author: "cell" };
}
export function table(input: Omit<TableSpec, "__author">): TableSpec {
  return { ...input, __author: "table" };
}
export function formula(input: Omit<FormulaSpec, "__author">): FormulaSpec {
  return { ...input, __author: "formula" };
}
type WithoutAuthor<T> = T extends unknown ? Omit<T, "__author"> : never;
export function chart(input: WithoutAuthor<ChartSpec>): ChartSpec {
  return { ...input, __author: "chart" } as ChartSpec;
}
export function stack(input: Omit<StackSpec, "__author">): StackSpec {
  return { ...input, __author: "stack", children: [...(input.children ?? [])] };
}
export function row(input: Omit<RowSpec, "__author">): RowSpec {
  return { ...input, __author: "row", children: [...(input.children ?? [])] };
}
export function grid(input: Omit<GridSpec, "__author">): GridSpec {
  return { ...input, __author: "grid", children: [...(input.children ?? [])] };
}
export function group(input: Omit<GroupSpec, "__author">): GroupSpec {
  return { ...input, __author: "group", children: [...(input.children ?? [])] };
}

export interface DeckDefaults {
  background?: BackgroundInput;
}
export interface DeckInput {
  title: string;
  theme: Theme;
  /** Font payload policy for PPTX export: "subset" (default) embeds used-glyph MTX subsets of faces actually used by the Scene, "none" disables embedding (must be explicit), and "full" embeds complete used faces. */
  fontEmbedding?: "none" | "subset" | "full";
  size?: PageSizeInput;
  language?: string;
  author?: string;
  subject?: string;
  defaults?: DeckDefaults;
  sections: SectionSpec[];
}
export interface DeckSpec extends DeckInput {
  readonly kind: "deck";
}
export interface SectionInput {
  id?: string;
  title?: string;
  background?: BackgroundInput;
  slides: SlideSpec[];
}
export interface SectionSpec extends SectionInput {
  readonly kind: "section";
}
export interface SlideInput {
  id?: string;
  background?: BackgroundInput;
  notes?: string;
  transition?: SlideTransition;
  children: AuthorNode[];
}
export interface SlideSpec extends SlideInput {
  readonly kind: "slide";
}
export function defineDeck(input: DeckInput): DeckSpec {
  return { ...input, kind: "deck", sections: [...(input.sections ?? [])] };
}
export function section(input: SectionInput): SectionSpec {
  return { ...input, kind: "section", slides: [...(input.slides ?? [])] };
}
export function slide(input: SlideInput): SlideSpec {
  return { ...input, kind: "slide", children: [...(input.children ?? [])] };
}

export function isDeckSpec(value: unknown): value is DeckSpec {
  return !!value && typeof value === "object" && (value as any).kind === "deck" && Array.isArray((value as any).sections) && !!(value as any).theme;
}

// Re-export author style types for public type consumers without exposing internal normalized types.
export type { ChartStyle, ChartStyleInput, ChartStyleRef, ColorRef, ColorValue, FontRef, NumberRef, PaintValue, ShadowRef, ShadowValue, StrokeValue, SurfaceStyle, SurfaceStyleRef, TableStyle, TableStyleRef, TextStyle, TextStyleRef, Theme };
