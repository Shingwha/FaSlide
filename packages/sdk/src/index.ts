import {
  boxToRect,
  pt,
  type ArrowType,
  type BackgroundDef,
  type BackgroundLayerDef,
  type ChartNodeDef,
  type ChartSpecDef,
  type DeckDefaults,
  type DeckDoc,
  type DocNode,
  type FormulaRunDef,
  type FormulaNodeDef,
  type GradientStopDef,
  type ImageNodeDef,
  type ImageMaskDef,
  type Insets,
  type GridNodeDef,
  type GroupChildNode,
  type GroupNodeDef,
  type MotionDirection,
  type MotionEdge,
  type MotionEffectName,
  type MotionPathDef,
  type MotionSpec,
  type MotionStart,
  type PaintDef,
  type ParagraphDef,
  type Rect,
  type RowNodeDef,
  type RunDef,
  type ShapeNodeDef,
  type ShadowDef,
  type SlideDoc,
  type SlideTransitionType,
  type SectionDoc,
  type StackNodeDef,
  type StrokeDef,
  type TableCellDef,
  type TableCellBordersDef,
  type TableBorderDef,
  type TableLineDash,
  type TableColumnDef,
  type TableNodeDef,
  type TextBodyDef,
  type Theme,
  type ThemeColorsInput,
  type ThemeFontsInput,
  type ThemeFontRole,
  type ThemeColorToken,
  type ThemePalette,
  type HexColor,
  type ColorRole,
  type GeometryDef,
  type PathCommand,
} from "@faslide/core";
import { defineTheme } from "@faslide/core";

export { defineTheme, pt };
export type {
  DefineThemeOptions,
  Theme,
  ThemeColorsInput,
  ThemeFontsInput,
  ThemeFontRole,
  ThemeColorToken,
  ThemePalette,
  HexColor,
} from "@faslide/core";

export type BoxInput = [number, number, number, number] | Rect;
export type BackgroundInput =
  | ColorRole
  | BackgroundLayerDef
  | BackgroundDef;
export type FillInput = ColorRole | PaintDef | null;
export type StrokeInput = StrokeDef | null;

function box(value: BoxInput): Rect {
  return Array.isArray(value) ? boxToRect(value) : { ...value };
}

function normFill(value: FillInput | undefined): PaintDef | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return typeof value === "string" ? { kind: "solid", color: value } : value;
}

export function solid(color: ColorRole, opacity?: number): PaintDef {
  if (typeof color !== "string" || !color.trim()) {
    throw new Error(`solid() 的 color 必须是主题颜色 token（如 "primary"、"accent"）或 #RRGGBB：${JSON.stringify(color)}`);
  }
  return { kind: "solid", color, ...(opacity !== undefined ? { opacity } : {}) };
}

export function gradient(angle: number, stops: GradientStopDef[]): PaintDef {
  if (!Number.isFinite(angle)) throw new Error("gradient() 的 angle 必须是有限数字");
  if (!Array.isArray(stops) || stops.length < 2) throw new Error("gradient() 至少需要两个色标");
  for (const stop of stops) {
    if (typeof stop.color !== "string" || !stop.color.trim()) {
      throw new Error(`gradient() 的色标颜色必须是主题颜色 token（如 "primary"）或 #RRGGBB：${JSON.stringify(stop.color)}`);
    }
    if (!Number.isFinite(stop.position) || stop.position < 0 || stop.position > 1) {
      throw new Error(`gradient() 的色标 position 必须在 0–1 之间：${String(stop.position)}`);
    }
  }
  return { kind: "linearGradient", angle, stops: stops.map((stop) => ({ ...stop })) };
}

export function stroke(
  color: ColorRole,
  width = 1,
  options: { dash?: "solid" | "dash" | "dot"; opacity?: number; startArrow?: ArrowType; endArrow?: ArrowType } = {},
): StrokeDef {
  return {
    color,
    width,
    dash: options.dash ?? "solid",
    ...(options.opacity !== undefined ? { opacity: options.opacity } : {}),
    ...(options.startArrow ? { startArrow: options.startArrow } : {}),
    ...(options.endArrow ? { endArrow: options.endArrow } : {}),
  };
}

export function shadow(
  color: ColorRole,
  options: { blur: number; offsetX?: number; offsetY?: number; opacity?: number },
): ShadowDef {
  return {
    color,
    blur: options.blur,
    offsetX: options.offsetX ?? 0,
    offsetY: options.offsetY ?? 0,
    ...(options.opacity !== undefined ? { opacity: options.opacity } : {}),
  };
}

export function background(input: BackgroundInput): BackgroundDef {
  if (typeof input === "string") return { layers: [{ kind: "solid", color: input }] };
  if ("layers" in input) return { layers: [{ ...input.layers[0]! }, ...input.layers.slice(1).map((l) => ({ ...l }))] };
  return { layers: [{ ...input }] };
}

/* ----------------------------- inline text --------------------------------- */

export function run(text: string, marks: string[] = [], color?: ColorRole): RunDef {
  return { text, ...(marks.length ? { marks } : {}), ...(color !== undefined ? { color } : {}) };
}

/**
 * 行内公式 run：与正文在同一个段落、同一个文本 Shape / 表格单元格中混排。
 * ```ts
 * p("质能方程 ", formulaRun("E = mc^2"), " 与分式 ", formulaRun("\\frac{a}{b}"))
 * ```
 * 普通文本 run 里的 `\\(...\\)` 也会被布局层识别为同样的行内公式。
 */
export function formulaRun(latex: string, marks: string[] = []): FormulaRunDef {
  return { kind: "formula", latex, text: "", ...(marks.length ? { marks } : {}) };
}

/** `formulaRun` 的别名，便于按 `inlineFormula("\\sqrt{x}")` 书写。 */
export const inlineFormula = formulaRun;

export function strong(text: string): RunDef {
  return run(text, ["strong"]);
}

export function em(text: string): RunDef {
  return run(text, ["em"]);
}

export function accent(text: string): RunDef {
  return run(text, ["accent"]);
}

export function muted(text: string): RunDef {
  return run(text, ["muted"]);
}

export function code(text: string): RunDef {
  return run(text, ["code"]);
}

export type InlinePart = string | RunDef | RunDef[] | false | null | undefined;
export type ParagraphOptions = Omit<ParagraphDef, "runs">;

export function p(...parts: Array<InlinePart | ParagraphOptions>): ParagraphDef {
  let options: ParagraphOptions = {};
  const last = parts[parts.length - 1];
  const lastIsRun =
    last && typeof last === "object" && !Array.isArray(last) && ("text" in last || ("kind" in last && (last as { kind?: unknown }).kind === "formula"));
  if (last && typeof last === "object" && !Array.isArray(last) && !lastIsRun) {
    options = parts.pop() as ParagraphOptions;
  }
  const runs: RunDef[] = [];
  for (const part of parts) {
    if (part == null || part === false) continue;
    if (typeof part === "string") runs.push({ text: part });
    else if (Array.isArray(part)) runs.push(...part);
    else runs.push(part as RunDef);
  }
  if (!runs.length) runs.push({ text: "" });
  return { ...options, runs };
}

export const paragraph = p;

export interface TextBodyOptions {
  role?: string;
  align?: "start" | "center" | "end";
  /** Default color override for every run in this text body: a theme token or #RRGGBB. */
  color?: ColorRole;
  verticalAlign?: "top" | "middle" | "bottom";
  inset?: number | Partial<Insets>;
  fit?: "fixed" | "growShape";
}

function normalizeInset(value?: number | Partial<Insets>): Partial<Insets> | undefined {
  if (value == null) return undefined;
  if (typeof value === "number") return { top: value, right: value, bottom: value, left: value };
  return { ...value };
}

export function textBody(
  content: string | ParagraphDef | Array<string | ParagraphDef>,
  options: TextBodyOptions = {},
): TextBodyDef {
  const paragraphs: ParagraphDef[] = [];
  const items = Array.isArray(content) ? content : [content];
  for (const item of items) {
    if (typeof item === "string") {
      for (const line of item.split("\n")) paragraphs.push({ runs: [{ text: line }] });
    } else {
      paragraphs.push(item);
    }
  }
  if (!paragraphs.length) paragraphs.push({ runs: [{ text: "" }] });
  const inset = normalizeInset(options.inset);
  return {
    paragraphs,
    ...(options.role ? { role: options.role } : {}),
    ...(options.align ? { align: options.align } : {}),
    ...(options.color !== undefined ? { color: options.color } : {}),
    ...(options.verticalAlign ? { verticalAlign: options.verticalAlign } : {}),
    ...(inset ? { inset } : {}),
    ...(options.fit ? { fit: options.fit } : {}),
  };
}

/* ------------------------------ text & shape ------------------------------- */

export interface TextOptions extends TextBodyOptions {
  id?: string;
  box?: BoxInput;
  marks?: string[];
  opacity?: number;
  name?: string;
  tags?: string[];
  layer?: "chrome" | "content";
  locked?: boolean;
}

export function text(content: string | ParagraphDef | Array<string | ParagraphDef>, options: TextOptions = {}): ShapeNodeDef {
  const { id, box: boxInput, marks, opacity, name, tags, layer, locked, ...bodyOptions } = options;
  const body = textBody(content, bodyOptions);
  if (marks?.length) {
    for (const paragraph of body.paragraphs) {
      for (const runItem of paragraph.runs) runItem.marks = [...new Set([...(runItem.marks ?? []), ...marks])];
    }
  }
  return {
    kind: "shape",
    ...(id ? { id } : {}),
    ...(boxInput !== undefined ? { frame: box(boxInput) } : {}),
    ...(name ? { name } : {}),
    ...(tags ? { tags } : {}),
    ...(layer ? { layer } : {}),
    ...(locked !== undefined ? { locked } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    geometry: { kind: "rect" },
    text: body,
  };
}

export interface ShapeOptions {
  id?: string;
  box?: BoxInput;
  geometry: GeometryDef;
  fill?: FillInput;
  stroke?: StrokeInput;
  shadow?: ShadowDef | string | null;
  text?: TextBodyDef | string;
  textOptions?: TextBodyOptions;
  opacity?: number;
  name?: string;
  tags?: string[];
  layer?: "chrome" | "content";
  locked?: boolean;
}

/** 扩展 Lucide 图标（`libraryIcon`）的绘制选项：统一 24×24 viewBox、仅描边、可编辑原生路径。 */
export interface IconOptions {
  box?: BoxInput;
  color?: ColorRole;
  strokeWidth?: number;
  opacity?: number;
  id?: string;
  name?: string;
}

export function shape(options: ShapeOptions): ShapeNodeDef {
  const { box: boxInput, fill, stroke: strokeInput, text: textInput, textOptions, ...rest } = options;
  const textBodyValue =
    typeof textInput === "string" ? textBody(textInput, textOptions) : textInput;
  return {
    kind: "shape",
    ...(rest.id ? { id: rest.id } : {}),
    ...(boxInput !== undefined ? { frame: box(boxInput) } : {}),
    ...(rest.name ? { name: rest.name } : {}),
    ...(rest.tags ? { tags: rest.tags } : {}),
    ...(rest.layer ? { layer: rest.layer } : {}),
    ...(rest.locked !== undefined ? { locked: rest.locked } : {}),
    ...(rest.opacity !== undefined ? { opacity: rest.opacity } : {}),
    geometry: rest.geometry,
    ...(fill !== undefined ? { fill: normFill(fill) } : {}),
    ...(strokeInput !== undefined ? { stroke: strokeInput } : {}),
    ...(rest.shadow !== undefined ? { shadow: rest.shadow } : {}),
    ...(textBodyValue ? { text: textBodyValue } : {}),
  };
}

export function roundRect(options: Omit<ShapeOptions, "geometry"> & { radius: number }): ShapeNodeDef {
  const { radius, ...rest } = options;
  return shape({ ...rest, geometry: { kind: "roundRect", radius } });
}

export function rect(options: Omit<ShapeOptions, "geometry">): ShapeNodeDef {
  return shape({ ...options, geometry: { kind: "rect" } });
}

export function ellipse(options: Omit<ShapeOptions, "geometry">): ShapeNodeDef {
  return shape({ ...options, geometry: { kind: "ellipse" } });
}

export function path(
  viewBox: { width: number; height: number },
  commands: PathCommand[],
  options: Omit<ShapeOptions, "geometry"> & { fillRule?: "nonzero" | "evenodd" } = {} as never,
): ShapeNodeDef {
  const { fillRule, ...rest } = options;
  return shape({ ...rest, geometry: { kind: "path", viewBox, commands, ...(fillRule ? { fillRule } : {}) } });
}

export type PointInput = [number, number] | { x: number; y: number };

export interface LineOptions
  extends Omit<ShapeOptions, "geometry" | "box" | "fill" | "text" | "textOptions" | "stroke" | "shadow"> {
  /** 起点（幻灯片绝对坐标 px）。 */
  from: PointInput;
  /** 终点（幻灯片绝对坐标 px）。 */
  to: PointInput;
  /** 线条描边；缺省为 text 颜色、1px 实线。 */
  stroke?: StrokeInput;
  /** 起点箭头快捷写法，覆盖 stroke.startArrow。 */
  startArrow?: ArrowType;
  /** 终点箭头快捷写法，覆盖 stroke.endArrow。 */
  endArrow?: ArrowType;
  shadow?: ShadowDef | null;
}

function pointOf(value: PointInput): { x: number; y: number } {
  return Array.isArray(value) ? { x: value[0], y: value[1] } : { x: value.x, y: value.y };
}

/**
 * 原生直线/箭头连接线（Scene 中为 shape + geometry.kind="line"；PPTX 输出原生 p:cxnSp）。
 * 仅支持直线；由 from/to 的包围盒生成至少 1px 的 frame，并用 flipH/flipV 表达方向。
 */
export function line(options: LineOptions): ShapeNodeDef {
  const { from, to, stroke: strokeInput, startArrow, endArrow, shadow, ...rest } = options;
  const a = pointOf(from);
  const b = pointOf(to);
  if (![a.x, a.y, b.x, b.y].every(Number.isFinite)) throw new Error("line() 的 from/to 必须是有限坐标");
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const frame: Rect = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.max(1, Math.abs(dx)), height: Math.max(1, Math.abs(dy)) };
  const base: StrokeDef = strokeInput ?? { color: "text", width: 1, dash: "solid" };
  const resolvedStroke: StrokeDef = {
    ...base,
    dash: base.dash ?? "solid",
    ...(startArrow !== undefined ? { startArrow } : {}),
    ...(endArrow !== undefined ? { endArrow } : {}),
  };
  return {
    kind: "shape",
    ...(rest.id ? { id: rest.id } : {}),
    ...(rest.name ? { name: rest.name } : {}),
    ...(rest.tags ? { tags: rest.tags } : {}),
    ...(rest.layer ? { layer: rest.layer } : {}),
    ...(rest.locked !== undefined ? { locked: rest.locked } : {}),
    ...(rest.opacity !== undefined ? { opacity: rest.opacity } : {}),
    frame,
    geometry: { kind: "line", ...(dx < 0 ? { flipH: true } : {}), ...(dy < 0 ? { flipV: true } : {}) },
    fill: null,
    stroke: resolvedStroke,
    ...(shadow ? { shadow } : {}),
  };
}

/** 直线连接线语义别名。 */
export const connector = line;

/* ------------------------------- images etc -------------------------------- */

export interface ImageOptions {
  id?: string;
  box?: BoxInput;
  fit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  alt?: string;
  /** 圆角裁剪半径（px）；等价于 mask: roundRect。 */
  radius?: number;
  /** 预设裁剪蒙版：基础形状名、PRESET_SHAPES 名称或自定义蒙版对象。 */
  shape?: ImageShapeInput;
  /** 直接指定裁剪蒙版（优先于 radius/shape）。 */
  mask?: ImageMaskDef;
  /** 图片边框；仅作用于图片外轮廓。 */
  border?: StrokeInput;
  /** 图片投影：ShadowDef 或 Theme.shadows token 名。 */
  shadow?: ShadowDef | string | null;
  opacity?: number;
  name?: string;
  tags?: string[];
  layer?: "chrome" | "content";
  locked?: boolean;
}

export type ImageShapeInput = "rect" | "roundRect" | "ellipse" | "circle" | PresetShapeName | ImageMaskDef;

function imageMaskOf(options: ImageOptions): ImageMaskDef | undefined {
  if (options.mask) return JSON.parse(JSON.stringify(options.mask)) as ImageMaskDef;
  const shape = options.shape;
  if (shape && typeof shape === "object") return JSON.parse(JSON.stringify(shape)) as ImageMaskDef;
  if (shape === "rect") return { kind: "rect" };
  if (shape === "ellipse" || shape === "circle") return { kind: "ellipse" };
  if (shape === "roundRect") return { kind: "roundRect", radius: Math.max(0, options.radius ?? 24) };
  if (typeof shape === "string") {
    const commands = (PRESET_SHAPES as Record<string, PathCommand[] | undefined>)[shape];
    if (!commands) throw new Error(`未知图片裁剪蒙版：${shape}`);
    return { kind: "path", viewBox: { width: 100, height: 100 }, commands: commands.map((command) => ({ ...command })), fillRule: "nonzero" };
  }
  if (options.radius !== undefined) return { kind: "roundRect", radius: Math.max(0, options.radius) };
  return undefined;
}

export function image(asset: string, options: ImageOptions = {}): ImageNodeDef {
  const { box: boxInput, crop, fit = "cover", radius: _radius, shape: _shape, mask: _mask, border, shadow, ...rest } = options;
  const mask = imageMaskOf(options);
  return {
    kind: "image",
    ...(rest.id ? { id: rest.id } : {}),
    ...(boxInput !== undefined ? { frame: box(boxInput) } : {}),
    ...(rest.name ? { name: rest.name } : {}),
    ...(rest.tags ? { tags: rest.tags } : {}),
    ...(rest.layer ? { layer: rest.layer } : {}),
    ...(rest.locked !== undefined ? { locked: rest.locked } : {}),
    ...(rest.opacity !== undefined ? { opacity: rest.opacity } : {}),
    asset,
    fit,
    ...(crop
      ? {
          crop: {
            left: crop.left ?? 0,
            top: crop.top ?? 0,
            right: crop.right ?? 0,
            bottom: crop.bottom ?? 0,
          },
        }
      : {}),
    ...(rest.alt ? { alt: rest.alt } : {}),
    ...(mask ? { mask } : {}),
    ...(border !== undefined ? { border } : {}),
    ...(shadow !== undefined ? { shadow } : {}),
  };
}

export interface TableOptions {
  id?: string;
  box?: BoxInput;
  columns?: Array<TableColumnDef | number>;
  headerRows?: number;
  /** Optional minimum row heights in px; content can still grow rows taller. */
  rowHeights?: number[];
  /** 整表默认边框；null 表示无边框。 */
  border?: TableBorderDef | null;
  /** 默认单元格内边距（px）。 */
  padding?: number | Partial<Insets>;
  headerFill?: FillInput;
  bodyFill?: FillInput;
  stripeFill?: FillInput;
  stripeRows?: boolean;
  opacity?: number;
  name?: string;
  tags?: string[];
  layer?: "chrome" | "content";
  locked?: boolean;
}

/** 表格边框 helper：颜色角色 + 宽度(px) + 实线/虚线/点线。 */
export function tableBorder(color: ColorRole, width = 1, dash: TableLineDash = "solid"): TableBorderDef {
  return { color, width, dash };
}

function cloneCellBorders(borders: TableCellBordersDef | null): TableCellBordersDef | null {
  if (borders === null) return null;
  const out: TableCellBordersDef = {};
  for (const side of ["top", "right", "bottom", "left"] as const) {
    const value = borders[side];
    if (value !== undefined) out[side] = value === null ? null : { ...value };
  }
  return out;
}

export function cell(
  content: string | ParagraphDef | Array<string | ParagraphDef>,
  options: {
    role?: string;
    align?: "start" | "center" | "end";
    colSpan?: number;
    rowSpan?: number;
    fill?: FillInput;
    borders?: TableCellBordersDef | null;
    padding?: number | Partial<Insets>;
    verticalAlign?: "top" | "middle" | "bottom";
  } = {},
): TableCellDef {
  const normalizedFill = options.fill !== undefined ? normFill(options.fill) : undefined;
  return {
    text: textBody(content, {
      ...(options.role ? { role: options.role } : {}),
      ...(options.align ? { align: options.align } : {}),
      ...(options.verticalAlign ? { verticalAlign: options.verticalAlign } : {}),
    }),
    ...(options.colSpan ? { colSpan: options.colSpan } : {}),
    ...(options.rowSpan ? { rowSpan: options.rowSpan } : {}),
    ...(options.align ? { align: options.align } : {}),
    ...(normalizedFill !== undefined ? { fill: normalizedFill } : {}),
    ...(options.borders !== undefined ? { borders: cloneCellBorders(options.borders) } : {}),
    ...(options.padding !== undefined ? { padding: typeof options.padding === "number" ? options.padding : { ...options.padding } } : {}),
  };
}

export function table(
  columns: Array<TableColumnDef | number>,
  rows: TableCellDef[][],
  options: Omit<TableOptions, "columns"> = {},
): TableNodeDef {
  const { box: boxInput, border, padding, headerFill, bodyFill, stripeFill, stripeRows, id, headerRows, rowHeights, opacity, name, tags, layer, locked } = options;
  const normalizedHeader = headerFill !== undefined ? normFill(headerFill) : undefined;
  const normalizedBody = bodyFill !== undefined ? normFill(bodyFill) : undefined;
  const normalizedStripe = stripeFill !== undefined ? normFill(stripeFill) : undefined;
  return {
    kind: "table",
    ...(id ? { id } : {}),
    ...(boxInput !== undefined ? { frame: box(boxInput) } : {}),
    ...(name ? { name } : {}),
    ...(tags ? { tags: [...tags] } : {}),
    ...(layer ? { layer } : {}),
    ...(locked !== undefined ? { locked } : {}),
    ...(headerRows !== undefined ? { headerRows } : {}),
    ...(rowHeights !== undefined ? { rowHeights: [...rowHeights] } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(border !== undefined ? { border: border === null ? null : { ...border } } : {}),
    ...(padding !== undefined ? { padding: typeof padding === "number" ? padding : { ...padding } } : {}),
    ...(normalizedHeader !== undefined ? { headerFill: normalizedHeader } : {}),
    ...(normalizedBody !== undefined ? { bodyFill: normalizedBody } : {}),
    ...(normalizedStripe !== undefined ? { stripeFill: normalizedStripe } : {}),
    ...(stripeRows !== undefined ? { stripeRows } : {}),
    columns: columns.map((column) => (typeof column === "number" ? { width: column } : column)),
    rows,
  };
}

export interface ChartOptions {
  id?: string;
  box?: BoxInput;
  title?: string;
  showLegend?: boolean;
  legendPosition?: "top" | "bottom" | "right";
  showDataLabels?: boolean;
  yAxis?: ChartSpecDef["yAxis"];
  opacity?: number;
  name?: string;
  tags?: string[];
}

export function chart(spec: ChartSpecDef, options: ChartOptions = {}): ChartNodeDef {
  const { id, box: boxInput, opacity, name, tags, ...overrides } = options;
  return {
    kind: "chart",
    ...(id ? { id } : {}),
    ...(boxInput !== undefined ? { frame: box(boxInput) } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(name ? { name } : {}),
    ...(tags ? { tags } : {}),
    spec: { ...spec, ...overrides },
  };
}

export interface FormulaOptions {
  id?: string;
  box?: BoxInput;
  fontSize?: number;
  color?: ColorRole;
  align?: "start" | "center" | "end";
  name?: string;
  tags?: string[];
}

/** Native formula: LaTeX source compiled to MathML for preview and OMML for editable PPTX equations. */
export function formula(latex: string, options: FormulaOptions = {}): FormulaNodeDef {
  const { id, box: boxInput, fontSize, color, align, name, tags } = options;
  return {
    kind: "formula",
    ...(id ? { id } : {}),
    ...(boxInput !== undefined ? { frame: box(boxInput) } : {}),
    latex,
    ...(fontSize !== undefined ? { fontSize } : {}),
    ...(color ? { color } : {}),
    ...(align ? { align } : {}),
    ...(name ? { name } : {}),
    ...(tags ? { tags } : {}),
  };
}

/* ------------------------------- layout ------------------------------------ */

export interface StackOptions {
  id?: string;
  box: BoxInput;
  gap?: number;
  padding?: number | Partial<Insets>;
  align?: "start" | "center" | "end" | "stretch";
  name?: string;
  tags?: string[];
}

export function stack(options: StackOptions, children: DocNode[]): StackNodeDef {
  const { box: boxInput, ...rest } = options;
  return { kind: "stack", frame: box(boxInput), children, ...rest };
}

export interface RowOptions extends StackOptions {}

export function row(options: RowOptions, children: DocNode[]): RowNodeDef {
  const { box: boxInput, ...rest } = options;
  return { kind: "row", frame: box(boxInput), children, ...rest };
}

export interface GridOptions extends StackOptions {
  columns: number;
  columnGap?: number;
  rowGap?: number;
}

export function grid(options: GridOptions, children: DocNode[]): GridNodeDef {
  const { box: boxInput, columns, ...rest } = options;
  return { kind: "grid", frame: box(boxInput), columns, children, ...rest };
}

export interface GroupOptions {
  name?: string;
  tags?: string[];
  layer?: "chrome" | "content";
  locked?: boolean;
  opacity?: number;
}

/**
 * 原生组合（PPTX 输出 <p:grpSp>）：children 为自由定位子节点，坐标相对组合左上角（局部坐标），
 * 不参与流式排版；与 Stack/Row/Grid 透明布局容器不同，组合本身是一个可选中的对象。
 */
export function group(id: string, boxInput: BoxInput, children: GroupChildNode[], options: GroupOptions = {}): GroupNodeDef {
  return { kind: "group", id, frame: box(boxInput), children, ...options };
}

/* ------------------------------- motion ------------------------------------ */

/** A node id or a node object carrying an id (e.g. the result of text()/shape()). */
export type MotionTarget = string | { id?: string };

/** Options accepted by motion()/animate(); only the fields relevant to the effect are serialized. */
export interface MotionOptions {
  /** Default "onClick". "withPrevious"/"afterPrevious" chain on the same click beat. */
  start?: MotionStart;
  /** Play duration in ms. */
  duration?: number;
  /** Start delay in ms inside the effect's beat. Default 0. */
  delay?: number;
  /** flyIn only: edge the object enters from. Default "bottom". */
  from?: MotionEdge;
  /** flyOut only: edge the object leaves toward. Default "bottom". */
  to?: MotionEdge;
  /** wipe / wipeOut only: boundary travel direction. Default "down". */
  direction?: MotionDirection;
  /** pulse (default 1.08, peak multiplier > 1) or grow (default 1.5, target multiplier). */
  scale?: number;
  /** spin only: rotation in degrees; positive = clockwise. Default 360. */
  degrees?: number;
  /** motionPath only: relative path (slide fractions, y grows downward). */
  path?: MotionPathDef;
}

/**
 * Author an object-level animation for one node on the enclosing slide.
 * Returns plain serializable data; pass the specs to slide({ animations: [...] }) in playback order.
 *
 * @example motion(title, "fadeIn", { duration: 600 })
 * @example animate(card, "flyIn", { start: "afterPrevious", from: "left" })
 * @example motion("dot", "motionPath", { path: { segments: [{ type: "L", x: 0.25, y: 0 }] } })
 */
export function motion(target: MotionTarget, effect: MotionEffectName, options: MotionOptions = {}): MotionSpec {
  const id = typeof target === "string" ? target : target?.id;
  if (typeof id !== "string" || !id.trim()) throw new Error("motion(): target 必须是非空节点 id 或带 id 的节点");
  if (typeof effect !== "string" || !effect.trim()) throw new Error("motion(): effect 不能为空");
  const spec: Record<string, unknown> = { target: id, effect };
  for (const key of ["start", "duration", "delay", "from", "to", "direction", "scale", "degrees", "path"] as const) {
    if (options[key] !== undefined) spec[key] = options[key];
  }
  return spec as unknown as MotionSpec;
}

/** Alias of motion() for call sites that read like a timeline sentence. */
export const animate = motion;

/* ------------------------------ document ----------------------------------- */

export type PageSizeInput = "16:9" | "4:3" | { width: number; height: number };

export interface DeckOptions {
  title: string;
  theme: Theme;
  size?: PageSizeInput;
  language?: string;
  author?: string;
  subject?: string;
  defaults?: DeckDefaults;
}

function normalizeSize(size: PageSizeInput | undefined): { width: number; height: number } {
  if (!size || size === "16:9") return { width: 1280, height: 720 };
  if (size === "4:3") return { width: 1024, height: 768 };
  return { width: size.width, height: size.height };
}

export function defineDeck(options: DeckOptions, sections: SectionDoc[]): DeckDoc {
  const { title, theme, size, language, author, subject, defaults } = options;
  const normalizedSize = normalizeSize(size);
  const normalizedSections = sections.map((sec, sIndex) => ({
    ...sec,
    id: sec.id || `section-${sIndex + 1}`,
    slides: sec.slides.map((slide, pIndex) => normalizeSlide(slide, `s${sIndex + 1}-p${pIndex + 1}`)),
  }));
  return {
    schema: 1,
    meta: {
      title,
      ...(language ? { language } : {}),
      ...(author ? { author } : {}),
      ...(subject ? { subject } : {}),
    },
    size: normalizedSize,
    theme,
    ...(defaults ? { defaults: normalizeDefaults(defaults) } : {}),
    sections: normalizedSections,
  };
}

function normalizeDefaults(defaults: DeckDefaults): DeckDefaults {
  return {
    ...(defaults.background ? { background: background(defaults.background as BackgroundInput) } : {}),
  };
}

export interface SectionOptions {
  title?: string;
  background?: BackgroundInput;
}

export function section(id: string, options: SectionOptions, slides: SlideDoc[]): SectionDoc {
  return {
    id,
    ...(options.title ? { title: options.title } : {}),
    ...(options.background ? { background: background(options.background) } : {}),
    slides,
  };
}

export interface SlideOptions {
  id: string;
  name?: string;
  background?: BackgroundInput;
  notes?: string;
  /** Native full-page transition exported as p:transition and previewed by Studio. */
  transition?: SlideTransitionType;
  /** Object-level animations in playback order; each target must be a visual node on this slide. */
  animations?: MotionSpec[];
}

export const defineSlide = slide;

export function slide(options: SlideOptions, nodes: DocNode[], animations?: MotionSpec[]): SlideDoc {
  const motionSpecs = animations ?? options.animations;
  return {
    id: options.id,
    ...(options.name ? { name: options.name } : {}),
    ...(options.background ? { background: background(options.background) } : {}),
    ...(options.notes ? { notes: options.notes } : {}),
    ...(options.transition ? { transition: options.transition } : {}),
    ...(motionSpecs ? { animations: motionSpecs.map((spec) => ({ ...spec })) } : {}),
    nodes: normalizeNodes(nodes, `slide:${options.id}`),
  };
}

function normalizeSlide(slideDoc: SlideDoc, fallbackId: string): SlideDoc {
  const id = slideDoc.id || fallbackId;
  return {
    ...slideDoc,
    id,
    ...(slideDoc.background ? { background: background(slideDoc.background as BackgroundInput) } : {}),
    nodes: normalizeNodes(slideDoc.nodes, `slide:${id}`),
  };
}

export function normalizeNodes(nodes: DocNode[], prefix: string): DocNode[] {
  const used = new Set<string>();
  const visit = (node: DocNode, fallbackId: string): DocNode => {
    const next: any = { ...node };
    if (!next.id) next.id = fallbackId;
    if (used.has(next.id)) throw new Error(`重复的节点 id：${next.id}`);
    used.add(next.id);
    if (next.kind === "stack" || next.kind === "row" || next.kind === "grid" || next.kind === "group") {
      next.children = next.children.map((child: DocNode, index: number) => visit(child, `${next.id}:n${index}`));
    }
    return next;
  };
  return nodes.map((node, index) => visit(node, `${prefix}:n${index}`));
}

/* --------------------------- starter components ---------------------------- */

export interface MetricCardProps {
  id?: string;
  box?: BoxInput;
  label: string;
  value: string;
  detail?: string;
  fill?: FillInput;
}

/**
 * A single native roundRect Shape with its label/value/detail as embedded paragraphs.
 * It demonstrates the Phase 1 "text belongs to the Shape" model rather than overlay text boxes.
 */
export function metricCard(props: MetricCardProps): ShapeNodeDef {
  const paragraphs: ParagraphDef[] = [
    { role: "eyebrow", runs: [{ text: props.label }] },
    { role: "metric", runs: [{ text: props.value }] },
  ];
  if (props.detail) paragraphs.push({ role: "small", runs: [{ text: props.detail }] });
  return roundRect({
    ...(props.id ? { id: props.id } : {}),
    ...(props.box !== undefined ? { box: props.box } : {}),
    radius: 18,
    fill: props.fill !== undefined ? props.fill : "surface",
    stroke: stroke("border", 1),
    shadow: "soft",
    text: {
      paragraphs,
      verticalAlign: "middle",
      inset: { top: 20, right: 20, bottom: 18, left: 20 },
    },
  });
}

export interface FooterProps {
  box?: BoxInput;
  text: string;
  page?: number;
  total?: number;
}

/** Minimal footer; page number is a plain right-aligned native Text Shape. */
export function footer(props: FooterProps): DocNode[] {
  const lineColor: ColorRole = "border";
  const frame = props.box ? box(props.box) : { x: 72, y: 648, width: 1136, height: 32 };
  const nodes: DocNode[] = [
    rect({
      box: [frame.x, frame.y, frame.width, 1],
      fill: lineColor,
      opacity: 0.35,
      layer: "chrome",
      locked: true,
      tags: ["chrome", "footer-rule"],
    }),
    text(props.text, {
      box: [frame.x, frame.y + 12, frame.width - 100, 24],
      role: "caption",
      marks: [],
      layer: "chrome",
      locked: true,
      tags: ["chrome", "footer-text"],
      verticalAlign: "middle",
    }),
  ];
  // Text inherits the role color; inverse footers override via compiler scheme in examples when needed.
  if (props.page !== undefined) {
    const label = props.total ? `${String(props.page).padStart(2, "0")} / ${String(props.total).padStart(2, "0")}` : String(props.page).padStart(2, "0");
    nodes.push(
      text(label, {
        box: [frame.x + frame.width - 96, frame.y + 12, 96, 24],
        role: "caption",
        align: "end",
        layer: "chrome",
        locked: true,
        tags: ["chrome", "page-number"],
        verticalAlign: "middle",
      }),
    );
  }
  return nodes;
}

/** Helpers for readable theme color tokens in source code. */
export const tone = {
  text: "text",
  muted: "muted",
  accent: "accent",
  primary: "primary",
  onPrimary: "onPrimary",
  onAccent: "onAccent",
  canvas: "background",
  raised: "surface",
  surface: "surface",
  border: "border",
  positive: "positive",
  warning: "warning",
  danger: "danger",
  info: "info",
} as const;

/**
 * A small, fully native starter deck used by Studio's "new managed document" flow.
 * Everything is a top-level visual node (no layout containers) so the P3 editor can
 * move/resize/edit it directly through stable ids.
 */
export function createStarterDeck(title = "未命名演示"): DeckDoc {
  const theme = defineTheme({
    name: "Deck theme",
    colors: {
      background: "#F6F7FB",
      surface: "#FFFFFF",
      text: "#111827",
      muted: "#5B6472",
      primary: "#2456D6",
      onPrimary: "#FFFFFF",
      border: "#D7DDE8",
    },
  });
  const cards = [
    { id: "content-card-1", x: 88, kicker: "01 / 起点", copy: "先写下你真正想证明的事。", fill: "surface" as ColorRole },
    { id: "content-card-2", x: 478, kicker: "02 / 结构", copy: "再决定用什么顺序让人相信。", fill: "surface" as ColorRole },
    { id: "content-card-3", x: 868, kicker: "03 / 呈现", copy: "最后，让每一页只承担一个判断。", fill: "background" as ColorRole },
  ];
  return defineDeck(
    { title, theme, language: "zh-CN", author: "FaSlide", subject: "Studio 托管演示" },
    [
      section("opening", {}, [
        slide({ id: "cover", name: "封面" }, [
          text("FASLIDE / NEW DECK", { id: "cover-eyebrow", box: [88, 116, 700, 36], role: "eyebrow", name: "眉标" }),
          text("把想法，\n讲成一场演示。", { id: "cover-title", box: [88, 180, 760, 230], role: "display", name: "封面标题" }),
          text("这是你的第一份 FaSlide 托管演示。双击文字编辑，拖动元素重新安排版面，右侧设计面板可以调整主题与颜色。", {
            id: "cover-lead",
            box: [88, 436, 700, 120],
            role: "lead",
            name: "封面说明",
          }),
          rect({ id: "cover-rule", box: [88, 586, 120, 6], fill: "primary", name: "强调线" }),
          roundRect({
            id: "cover-orbit",
            box: [956, 118, 240, 240],
            radius: 54,
            fill: "primary",
            opacity: 0.12,
            name: "装饰形状",
            tags: ["decoration"],
          }),
          ellipse({ id: "cover-dot", box: [1120, 392, 88, 88], fill: "accent", name: "装饰圆点", tags: ["decoration"] }),
        ]),
      ]),
      section("content", {}, [
        slide({ id: "content-1", name: "内容页" }, [
          text("SECTION / 01", { id: "content-eyebrow", box: [88, 92, 600, 36], role: "eyebrow", name: "眉标" }),
          text("把复杂的事，讲清楚。", { id: "content-title", box: [88, 138, 980, 100], role: "h1", name: "页面标题" }),
          text("一页只说一个判断。其余文字、数据和证据，都用来支撑它。", {
            id: "content-lead",
            box: [88, 252, 900, 56],
            role: "lead",
            name: "页面导语",
          }),
          ...cards.map((card) =>
            roundRect({
              id: card.id,
              box: [card.x, 350, 330, 220],
              radius: 22,
              fill: card.fill,
              stroke: stroke("border", 1),
              shadow: "soft",
              name: card.kicker,
              text: textBody([p(card.kicker, { role: "eyebrow" }), p(card.copy, { role: "h3", spaceBefore: 14 })], {
                inset: 26,
                verticalAlign: "middle",
              }),
            }),
          ),
        ]),
      ]),
    ],
  );
}

export type { DocNode, FormulaRunDef, ParagraphDef, RunDef, TextBodyDef };
export type {
  MotionDirection,
  MotionEdge,
  MotionEffectName,
  MotionPathDef,
  MotionSpec,
  MotionStart,
  SlideTransitionType,
} from "@faslide/core";


/* ------------------------- native vector presets ------------------------- */

export type PresetShapeName =
  | "triangle" | "diamond" | "pentagon" | "hexagon" | "octagon" | "star" | "sparkle" | "burst" | "arrowRight" | "arrowLeft" | "arrowUp" | "arrowDown" | "doubleArrow" | "chevronRight" | "chevronLeft" | "chevronUp" | "chevronDown" | "plus" | "lightning" | "trapezoid" | "parallelogram" | "heart" | "shield" | "speechBubble"
  | "rightTriangle" | "moon" | "teardrop" | "donut" | "foldedCorner" | "plaque" | "homePlate" | "cube" | "sun"
  | "flowProcess" | "flowAlternateProcess" | "flowDecision" | "flowTerminator" | "flowData" | "flowDocument" | "document" | "flowPredefinedProcess" | "flowManualOperation" | "flowPreparation" | "flowConnector" | "flowOffpageConnector" | "flowMagneticDisk" | "flowMerge" | "flowExtract" | "flowDisplay" | "flowDelay" | "flowCollate" | "flowManualInput" | "flowPunchedCard"
  | "notchedRightArrow" | "upDownArrow" | "quadArrow" | "bentArrow" | "bentUpArrow" | "curvedRightArrow" | "curvedLeftArrow" | "curvedUpArrow" | "curvedDownArrow" | "uturnArrow"
  | "rectCallout" | "roundRectCallout" | "ellipseCallout" | "cloudCallout" | "cloud" | "thoughtBubble" | "wave" | "doubleWave" | "ribbon"
  | "star4" | "star6" | "star7" | "star8" | "star10" | "star12" | "star16" | "star24" | "star32";

const r2 = (value: number): number => Math.round(value * 100) / 100;
const pM = (x: number, y: number): PathCommand => ({ type: "M", x: r2(x), y: r2(y) });
const pL = (x: number, y: number): PathCommand => ({ type: "L", x: r2(x), y: r2(y) });
const pQ = (cx: number, cy: number, x: number, y: number): PathCommand => ({ type: "Q", cx: r2(cx), cy: r2(cy), x: r2(x), y: r2(y) });
const pC = (c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): PathCommand => ({ type: "C", c1x: r2(c1x), c1y: r2(c1y), c2x: r2(c2x), c2y: r2(c2y), x: r2(x), y: r2(y) });
const pZ: PathCommand = { type: "Z" };

function polygonPath(points: Array<[number, number]>): PathCommand[] {
  return [...points.map(([x, y], index) => (index === 0 ? pM(x, y) : pL(x, y))), pZ];
}

function starPathCommands(points: number, innerRatio: number): PathCommand[] {
  const commands: PathCommand[] = [];
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? 48 : 48 * innerRatio;
    const angle = (-90 + (i * 180) / points) * (Math.PI / 180);
    const x = 50 + Math.cos(angle) * radius;
    const y = 50 + Math.sin(angle) * radius;
    commands.push(i === 0 ? pM(x, y) : pL(x, y));
  }
  commands.push(pZ);
  return commands;
}

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): PathCommand[] {
  return [
    pM(x + r, y), pL(x + w - r, y), pQ(x + w, y, x + w, y + r),
    pL(x + w, y + h - r), pQ(x + w, y + h, x + w - r, y + h),
    pL(x + r, y + h), pQ(x, y + h, x, y + h - r),
    pL(x, y + r), pQ(x, y, x + r, y), pZ,
  ];
}

/** Elliptical four-cubic outline; reverse=true 用于 evenodd 以外的非零环绕挖孔（donut）。 */
function ellipsePath(cx: number, cy: number, rx: number, ry: number, reverse = false): PathCommand[] {
  const k = 0.5522848;
  if (!reverse) {
    return [
      pM(cx + rx, cy),
      pC(cx + rx, cy + k * ry, cx + k * rx, cy + ry, cx, cy + ry),
      pC(cx - k * rx, cy + ry, cx - rx, cy + k * ry, cx - rx, cy),
      pC(cx - rx, cy - k * ry, cx - k * rx, cy - ry, cx, cy - ry),
      pC(cx + k * rx, cy - ry, cx + rx, cy - k * ry, cx + rx, cy),
      pZ,
    ];
  }
  return [
    pM(cx + rx, cy),
    pC(cx + rx, cy - k * ry, cx + k * rx, cy - ry, cx, cy - ry),
    pC(cx - k * rx, cy - ry, cx - rx, cy - k * ry, cx - rx, cy),
    pC(cx - rx, cy + k * ry, cx - k * rx, cy + ry, cx, cy + ry),
    pC(cx + k * rx, cy + ry, cx + rx, cy + k * ry, cx + rx, cy),
    pZ,
  ];
}

function transformPath(commands: PathCommand[], map: (x: number, y: number) => [number, number]): PathCommand[] {
  return commands.map((command) => {
    switch (command.type) {
      case "M":
      case "L": {
        const [x, y] = map(command.x, command.y);
        return command.type === "M" ? pM(x, y) : pL(x, y);
      }
      case "Q": {
        const [cx, cy] = map(command.cx, command.cy);
        const [x, y] = map(command.x, command.y);
        return pQ(cx, cy, x, y);
      }
      case "C": {
        const [c1x, c1y] = map(command.c1x, command.c1y);
        const [c2x, c2y] = map(command.c2x, command.c2y);
        const [x, y] = map(command.x, command.y);
        return pC(c1x, c1y, c2x, c2y, x, y);
      }
      default:
        return pZ;
    }
  });
}

const FLOW_DOCUMENT_PATH: PathCommand[] = [pM(8, 12), pL(92, 12), pL(92, 78), pC(80, 92, 64, 76, 48, 86), pC(32, 96, 18, 92, 8, 84), pZ];
const CLOUD_BODY_PATH: PathCommand[] = [
  pM(26, 78), pC(10, 78, 4, 64, 10, 54), pC(4, 42, 16, 30, 28, 32), pC(32, 18, 52, 12, 64, 22),
  pC(78, 14, 94, 24, 92, 40), pC(100, 48, 96, 62, 86, 66), pC(86, 76, 74, 82, 64, 78), pC(54, 86, 36, 86, 26, 78), pZ,
];
const CURVED_RIGHT_ARROW_PATH: PathCommand[] = [
  pM(8, 94), pC(8, 48, 28, 18, 67, 10), pL(96, 36), pL(67, 62), pC(40, 68, 28, 80, 28, 94), pZ,
];
const WAVE_TOP: PathCommand[] = [pM(4, 58), pC(18, 34, 38, 30, 52, 48), pC(66, 66, 82, 66, 96, 44)];
const WAVE_PATH: PathCommand[] = [
  ...WAVE_TOP, pL(96, 60), pC(82, 82, 66, 82, 52, 64), pC(38, 46, 18, 50, 4, 74), pZ,
];
const SUN_RAYS: PathCommand[] = (() => {
  const commands: PathCommand[] = [...ellipsePath(50, 50, 22, 22)];
  for (let i = 0; i < 12; i++) {
    const angle = ((-90 + i * 30) * Math.PI) / 180;
    const half = (7 * Math.PI) / 180;
    commands.push(
      pM(50 + Math.cos(angle) * 48, 50 + Math.sin(angle) * 48),
      pL(50 + Math.cos(angle - half) * 30, 50 + Math.sin(angle - half) * 30),
      pL(50 + Math.cos(angle + half) * 30, 50 + Math.sin(angle + half) * 30),
      pZ,
    );
  }
  return commands;
})();

const PRESET_SHAPES: Record<PresetShapeName, PathCommand[]> = {
  triangle: [
    { type: "M", x: 50, y: 8 },
    { type: "L", x: 94, y: 90 },
    { type: "L", x: 6, y: 90 },
    { type: "Z" },
  ],
  diamond: [
    { type: "M", x: 50, y: 5 },
    { type: "L", x: 95, y: 50 },
    { type: "L", x: 50, y: 95 },
    { type: "L", x: 5, y: 50 },
    { type: "Z" },
  ],
  pentagon: [
    { type: "M", x: 50, y: 6 },
    { type: "L", x: 96, y: 40 },
    { type: "L", x: 80, y: 93 },
    { type: "L", x: 20, y: 93 },
    { type: "L", x: 4, y: 40 },
    { type: "Z" },
  ],
  hexagon: [
    { type: "M", x: 25, y: 8 },
    { type: "L", x: 75, y: 8 },
    { type: "L", x: 96, y: 50 },
    { type: "L", x: 75, y: 92 },
    { type: "L", x: 25, y: 92 },
    { type: "L", x: 4, y: 50 },
    { type: "Z" },
  ],
  star: (() => {
    const points: PathCommand[] = [];
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 48 : 20;
      const angle = (-90 + i * 36) * (Math.PI / 180);
      const point = { type: i === 0 ? ("M" as const) : ("L" as const), x: 50 + Math.cos(angle) * radius, y: 50 + Math.sin(angle) * radius };
      points.push({ type: point.type, x: Math.round(point.x * 100) / 100, y: Math.round(point.y * 100) / 100 });
    }
    points.push({ type: "Z" });
    return points;
  })(),
  arrowRight: [
    { type: "M", x: 8, y: 38 },
    { type: "L", x: 58, y: 38 },
    { type: "L", x: 58, y: 16 },
    { type: "L", x: 94, y: 50 },
    { type: "L", x: 58, y: 84 },
    { type: "L", x: 58, y: 62 },
    { type: "L", x: 8, y: 62 },
    { type: "Z" },
  ],
  chevronRight: [
    { type: "M", x: 30, y: 10 },
    { type: "L", x: 70, y: 50 },
    { type: "L", x: 30, y: 90 },
    { type: "L", x: 18, y: 78 },
    { type: "L", x: 46, y: 50 },
    { type: "L", x: 18, y: 22 },
    { type: "Z" },
  ],
  plus: [
    { type: "M", x: 42, y: 6 },
    { type: "L", x: 58, y: 6 },
    { type: "L", x: 58, y: 42 },
    { type: "L", x: 94, y: 42 },
    { type: "L", x: 94, y: 58 },
    { type: "L", x: 58, y: 58 },
    { type: "L", x: 58, y: 94 },
    { type: "L", x: 42, y: 94 },
    { type: "L", x: 42, y: 58 },
    { type: "L", x: 6, y: 58 },
    { type: "L", x: 6, y: 42 },
    { type: "L", x: 42, y: 42 },
    { type: "Z" },
  ],
  lightning: [
    { type: "M", x: 60, y: 4 },
    { type: "L", x: 18, y: 56 },
    { type: "L", x: 44, y: 56 },
    { type: "L", x: 36, y: 96 },
    { type: "L", x: 84, y: 40 },
    { type: "L", x: 54, y: 40 },
    { type: "Z" },
  ],
  octagon: (() => {
    const points: PathCommand[] = [];
    for (let i = 0; i < 8; i++) {
      const angle = (-90 + i * 45 + 22.5) * (Math.PI / 180);
      points.push({ type: i === 0 ? "M" : "L", x: Math.round((50 + Math.cos(angle) * 48) * 100) / 100, y: Math.round((50 + Math.sin(angle) * 48) * 100) / 100 });
    }
    points.push({ type: "Z" });
    return points;
  })(),
  sparkle: [
    { type: "M", x: 50, y: 4 },
    { type: "Q", cx: 56, cy: 40, x: 96, y: 50 },
    { type: "Q", cx: 56, cy: 60, x: 50, y: 96 },
    { type: "Q", cx: 44, cy: 60, x: 4, y: 50 },
    { type: "Q", cx: 44, cy: 40, x: 50, y: 4 },
    { type: "Z" },
  ],
  burst: (() => {
    const points: PathCommand[] = [];
    for (let i = 0; i < 16; i++) {
      const radius = i % 2 === 0 ? 48 : 31;
      const angle = (-90 + i * 22.5) * (Math.PI / 180);
      points.push({ type: i === 0 ? "M" : "L", x: Math.round((50 + Math.cos(angle) * radius) * 100) / 100, y: Math.round((50 + Math.sin(angle) * radius) * 100) / 100 });
    }
    points.push({ type: "Z" });
    return points;
  })(),
  arrowLeft: [
    { type: "M", x: 92, y: 38 }, { type: "L", x: 42, y: 38 }, { type: "L", x: 42, y: 16 }, { type: "L", x: 6, y: 50 },
    { type: "L", x: 42, y: 84 }, { type: "L", x: 42, y: 62 }, { type: "L", x: 92, y: 62 }, { type: "Z" },
  ],
  arrowUp: [
    { type: "M", x: 38, y: 92 }, { type: "L", x: 38, y: 42 }, { type: "L", x: 16, y: 42 }, { type: "L", x: 50, y: 6 },
    { type: "L", x: 84, y: 42 }, { type: "L", x: 62, y: 42 }, { type: "L", x: 62, y: 92 }, { type: "Z" },
  ],
  arrowDown: [
    { type: "M", x: 38, y: 8 }, { type: "L", x: 38, y: 58 }, { type: "L", x: 16, y: 58 }, { type: "L", x: 50, y: 94 },
    { type: "L", x: 84, y: 58 }, { type: "L", x: 62, y: 58 }, { type: "L", x: 62, y: 8 }, { type: "Z" },
  ],
  doubleArrow: [
    { type: "M", x: 6, y: 50 }, { type: "L", x: 28, y: 22 }, { type: "L", x: 28, y: 38 }, { type: "L", x: 72, y: 38 },
    { type: "L", x: 72, y: 22 }, { type: "L", x: 94, y: 50 }, { type: "L", x: 72, y: 78 }, { type: "L", x: 72, y: 62 },
    { type: "L", x: 28, y: 62 }, { type: "L", x: 28, y: 78 }, { type: "Z" },
  ],
  chevronLeft: [
    { type: "M", x: 70, y: 10 }, { type: "L", x: 82, y: 22 }, { type: "L", x: 54, y: 50 }, { type: "L", x: 82, y: 78 },
    { type: "L", x: 70, y: 90 }, { type: "L", x: 30, y: 50 }, { type: "Z" },
  ],
  chevronUp: [
    { type: "M", x: 10, y: 70 }, { type: "L", x: 50, y: 30 }, { type: "L", x: 90, y: 70 }, { type: "L", x: 78, y: 82 },
    { type: "L", x: 50, y: 54 }, { type: "L", x: 22, y: 82 }, { type: "Z" },
  ],
  chevronDown: [
    { type: "M", x: 10, y: 30 }, { type: "L", x: 22, y: 18 }, { type: "L", x: 50, y: 46 }, { type: "L", x: 78, y: 18 },
    { type: "L", x: 90, y: 30 }, { type: "L", x: 50, y: 70 }, { type: "Z" },
  ],
  trapezoid: [
    { type: "M", x: 22, y: 12 }, { type: "L", x: 78, y: 12 }, { type: "L", x: 96, y: 88 }, { type: "L", x: 4, y: 88 }, { type: "Z" },
  ],
  parallelogram: [
    { type: "M", x: 24, y: 12 }, { type: "L", x: 96, y: 12 }, { type: "L", x: 76, y: 88 }, { type: "L", x: 4, y: 88 }, { type: "Z" },
  ],
  heart: [
    { type: "M", x: 50, y: 92 },
    { type: "C", c1x: 42, c1y: 84, c2x: 8, c2y: 62, x: 8, y: 34 },
    { type: "C", c1x: 8, c1y: 16, c2x: 22, c2y: 6, x: 36, y: 6 },
    { type: "C", c1x: 44, c1y: 6, c2x: 49, c2y: 11, x: 50, y: 16 },
    { type: "C", c1x: 51, c1y: 11, c2x: 56, c2y: 6, x: 64, y: 6 },
    { type: "C", c1x: 78, c1y: 6, c2x: 92, c2y: 16, x: 92, y: 34 },
    { type: "C", c1x: 92, c1y: 62, c2x: 58, c2y: 84, x: 50, y: 92 },
    { type: "Z" },
  ],
  shield: [
    { type: "M", x: 50, y: 6 }, { type: "L", x: 88, y: 20 }, { type: "L", x: 88, y: 52 },
    { type: "C", c1x: 88, c1y: 74, c2x: 70, c2y: 88, x: 50, y: 94 },
    { type: "C", c1x: 30, c1y: 88, c2x: 12, c2y: 74, x: 12, y: 52 },
    { type: "L", x: 12, y: 20 }, { type: "Z" },
  ],
  speechBubble: [
    { type: "M", x: 10, y: 12 }, { type: "L", x: 90, y: 12 }, { type: "L", x: 90, y: 68 }, { type: "L", x: 52, y: 68 },
    { type: "L", x: 32, y: 88 }, { type: "L", x: 32, y: 68 }, { type: "L", x: 10, y: 68 }, { type: "Z" },
  ],
  /* ------------------------- 常用扩展（基础/符号） ------------------------- */
  rightTriangle: polygonPath([[6, 10], [94, 90], [6, 90]]),
  moon: [
    pM(64, 6), pC(36, 14, 10, 36, 10, 58), pC(10, 80, 32, 94, 64, 96),
    pC(44, 82, 32, 68, 32, 52), pC(32, 34, 44, 16, 64, 6), pZ,
  ],
  teardrop: [
    pM(50, 4), pC(34, 24, 14, 48, 14, 66), pC(14, 86, 30, 96, 50, 96),
    pC(70, 96, 86, 86, 86, 66), pC(86, 48, 66, 24, 50, 4), pZ,
  ],
  donut: [...ellipsePath(50, 50, 46, 46), ...ellipsePath(50, 50, 24, 24, true)],
  foldedCorner: [
    ...polygonPath([[12, 8], [68, 8], [90, 30], [90, 92], [12, 92]]),
    pM(68, 8), pL(68, 30), pL(90, 30), pZ,
  ],
  plaque: polygonPath([[20, 8], [80, 8], [92, 20], [92, 80], [80, 92], [20, 92], [8, 80], [8, 20]]),
  homePlate: polygonPath([[8, 16], [68, 16], [94, 50], [68, 84], [8, 84]]),
  cube: [
    ...polygonPath([[50, 6], [94, 30], [94, 70], [50, 94], [6, 70], [6, 30]]),
    pM(6, 30), pL(50, 54), pL(94, 30), pM(50, 54), pL(50, 94), pZ,
  ],
  sun: SUN_RAYS,
  /* ------------------------------ 流程图 ------------------------------ */
  flowProcess: polygonPath([[8, 16], [92, 16], [92, 84], [8, 84]]),
  flowAlternateProcess: roundedRectPath(8, 16, 84, 68, 16),
  flowDecision: polygonPath([[50, 6], [94, 50], [50, 94], [6, 50]]),
  flowTerminator: roundedRectPath(8, 18, 84, 64, 32),
  flowData: polygonPath([[22, 14], [94, 14], [78, 86], [6, 86]]),
  flowDocument: FLOW_DOCUMENT_PATH,
  document: FLOW_DOCUMENT_PATH,
  flowPredefinedProcess: [
    ...polygonPath([[8, 14], [92, 14], [92, 86], [8, 86]]),
    ...polygonPath([[20, 14], [26, 14], [26, 86], [20, 86]]),
    ...polygonPath([[74, 14], [80, 14], [80, 86], [74, 86]]),
  ],
  flowManualOperation: polygonPath([[6, 16], [94, 16], [82, 84], [18, 84]]),
  flowPreparation: polygonPath([[96, 50], [76, 86], [24, 86], [4, 50], [24, 14], [76, 14]]),
  flowConnector: ellipsePath(50, 50, 28, 28),
  flowOffpageConnector: polygonPath([[10, 14], [90, 14], [90, 68], [50, 92], [10, 68]]),
  flowMagneticDisk: [
    pM(10, 24), pC(10, 8, 90, 8, 90, 24), pL(90, 76), pC(90, 92, 10, 92, 10, 76), pZ,
    pM(10, 24), pC(10, 38, 90, 38, 90, 24), pZ,
  ],
  flowMerge: polygonPath([[10, 16], [90, 16], [50, 90]]),
  flowExtract: polygonPath([[50, 10], [90, 84], [10, 84]]),
  flowDisplay: [
    pM(16, 16), pL(78, 16), pC(88, 34, 90, 66, 80, 84), pL(22, 84), pC(8, 66, 8, 34, 16, 16), pZ,
  ],
  flowDelay: [
    pM(10, 16), pL(54, 16), pC(78, 16, 94, 32, 94, 50), pC(94, 68, 78, 84, 54, 84), pL(10, 84), pZ,
  ],
  flowCollate: polygonPath([[14, 14], [86, 14], [86, 26], [58, 50], [86, 74], [86, 86], [14, 86], [14, 74], [42, 50], [14, 26]]),
  flowManualInput: polygonPath([[6, 28], [94, 10], [94, 86], [6, 86]]),
  flowPunchedCard: polygonPath([[22, 12], [92, 12], [92, 88], [8, 88], [8, 28]]),
  /* ------------------------------ 箭头族 ------------------------------ */
  notchedRightArrow: polygonPath([[6, 36], [58, 36], [58, 16], [94, 50], [58, 84], [58, 64], [6, 64], [20, 50]]),
  upDownArrow: polygonPath([[50, 6], [82, 28], [64, 28], [64, 72], [82, 72], [50, 94], [18, 72], [36, 72], [36, 28], [18, 28]]),
  quadArrow: polygonPath([
    [50, 4], [66, 20], [56, 20], [56, 44], [80, 44], [80, 34], [96, 50], [80, 66], [80, 56], [56, 56],
    [56, 80], [66, 80], [50, 96], [34, 80], [44, 80], [44, 56], [20, 56], [20, 66], [4, 50], [20, 34],
    [20, 44], [44, 44], [44, 20], [34, 20],
  ]),
  bentArrow: polygonPath([[10, 6], [34, 6], [34, 58], [64, 58], [64, 48], [94, 70], [64, 92], [64, 82], [10, 82]]),
  bentUpArrow: polygonPath([[6, 90], [6, 66], [58, 66], [58, 36], [48, 36], [70, 6], [92, 36], [82, 36], [82, 90]]),
  curvedRightArrow: CURVED_RIGHT_ARROW_PATH,
  curvedLeftArrow: transformPath(CURVED_RIGHT_ARROW_PATH, (x, y) => [100 - x, y]),
  curvedUpArrow: transformPath(CURVED_RIGHT_ARROW_PATH, (x, y) => [y, 100 - x]),
  curvedDownArrow: transformPath(CURVED_RIGHT_ARROW_PATH, (x, y) => [100 - y, x]),
  uturnArrow: [
    pM(8, 96), pL(8, 48), pC(8, 20, 28, 6, 50, 6), pC(72, 6, 92, 20, 92, 48), pL(92, 64), pL(98, 64),
    pL(81, 96), pL(64, 64), pL(70, 64), pL(70, 48), pC(70, 30, 62, 24, 50, 24), pC(38, 24, 30, 30, 30, 48), pL(30, 96), pZ,
  ],
  /* --------------------------- 标注 / 云 / 文档 --------------------------- */
  rectCallout: polygonPath([[8, 10], [92, 10], [92, 72], [44, 72], [18, 96], [28, 72], [8, 72]]),
  roundRectCallout: [
    pM(20, 10), pL(80, 10), pQ(92, 10, 92, 22), pL(92, 60), pQ(92, 72, 80, 72), pL(46, 72),
    pL(20, 94), pL(28, 72), pL(20, 72), pQ(8, 72, 8, 60), pL(8, 22), pQ(8, 10, 20, 10), pZ,
  ],
  ellipseCallout: [
    pM(50, 11), pC(75, 11, 92, 25, 92, 42), pC(92, 59, 75, 72, 54, 73), pL(20, 95), pL(32, 72),
    pC(18, 68, 8, 56, 8, 42), pC(8, 25, 25, 11, 50, 11), pZ,
  ],
  cloudCallout: [...CLOUD_BODY_PATH, ...ellipsePath(19, 86, 7, 6), ...ellipsePath(9, 95, 4, 3.5)],
  cloud: CLOUD_BODY_PATH,
  thoughtBubble: [...CLOUD_BODY_PATH, ...ellipsePath(19, 86, 7, 6), ...ellipsePath(9, 95, 4, 3.5)],
  wave: WAVE_PATH,
  doubleWave: [
    pM(4, 42), pC(14, 22, 30, 20, 46, 38), pC(62, 56, 80, 56, 96, 30), pL(96, 52),
    pC(80, 78, 62, 78, 46, 60), pC(30, 42, 14, 44, 4, 64), pZ,
  ],
  ribbon: polygonPath([[4, 34], [20, 34], [20, 26], [80, 26], [80, 34], [96, 34], [86, 50], [96, 66], [80, 66], [80, 74], [20, 74], [20, 66], [4, 66], [14, 50]]),
  /* ------------------------------ 星形族 ------------------------------ */
  star4: starPathCommands(4, 0.28),
  star6: starPathCommands(6, 0.46),
  star7: starPathCommands(7, 0.46),
  star8: starPathCommands(8, 0.48),
  star10: starPathCommands(10, 0.5),
  star12: starPathCommands(12, 0.52),
  star16: starPathCommands(16, 0.54),
  star24: starPathCommands(24, 0.56),
  star32: starPathCommands(32, 0.58),
};

export const PRESET_SHAPE_NAMES = Object.keys(PRESET_SHAPES) as PresetShapeName[];

export type PresetShapeGroupId = "basic" | "flow" | "arrows" | "callouts" | "stars" | "decorative";

/** 常用预置形状分组（供插入面板/文档按类别展示；与 PRESET_SHAPE_NAMES 一一对应）。 */
export const PRESET_SHAPE_GROUPS: Array<{ id: PresetShapeGroupId; names: PresetShapeName[] }> = [
  { id: "basic", names: ["triangle", "diamond", "pentagon", "hexagon", "octagon", "plus", "trapezoid", "parallelogram", "rightTriangle", "teardrop", "donut", "foldedCorner", "plaque", "homePlate", "cube", "moon", "sun"] },
  { id: "flow", names: ["flowProcess", "flowAlternateProcess", "flowDecision", "flowTerminator", "flowData", "flowDocument", "document", "flowPredefinedProcess", "flowManualOperation", "flowPreparation", "flowConnector", "flowOffpageConnector", "flowMagneticDisk", "flowMerge", "flowExtract", "flowDisplay", "flowDelay", "flowCollate", "flowManualInput", "flowPunchedCard"] },
  { id: "arrows", names: ["arrowRight", "arrowLeft", "arrowUp", "arrowDown", "doubleArrow", "chevronRight", "chevronLeft", "chevronUp", "chevronDown", "notchedRightArrow", "upDownArrow", "quadArrow", "bentArrow", "bentUpArrow", "curvedRightArrow", "curvedLeftArrow", "curvedUpArrow", "curvedDownArrow", "uturnArrow"] },
  { id: "callouts", names: ["speechBubble", "rectCallout", "roundRectCallout", "ellipseCallout", "cloudCallout", "thoughtBubble"] },
  { id: "stars", names: ["star", "burst", "star4", "star6", "star7", "star8", "star10", "star12", "star16", "star24", "star32"] },
  { id: "decorative", names: ["cloud", "wave", "doubleWave", "ribbon", "heart", "shield", "lightning", "sparkle"] },
];

/** Native custom-geometry preset rendered identically by scene-web and PPTX writer (no images). */
export function presetShape(name: PresetShapeName, options: Omit<ShapeOptions, "geometry"> = {}): ShapeNodeDef {
  return path({ width: 100, height: 100 }, PRESET_SHAPES[name].map((command) => ({ ...command })), {
    ...options,
    id: options.id ?? `shape-${name}`,
    name: options.name ?? `preset:${name}`,
    box: options.box ?? [0, 0, 80, 80],
    // Preserve explicit null as "no fill / no stroke"; only undefined selects the preset defaults.
    fill: options.fill !== undefined ? options.fill : "surface",
    stroke: options.stroke !== undefined ? options.stroke : stroke("border", 1),
  });
}

/* ------------------- 扩展原生矢量图标（仅 Lucide） ------------------- */

/**
 * 仅保留 Lucide 扩展图标：394 项原生路径位于按需子入口 `@faslide/sdk/icons`
 * （`./icons-api`）。根入口按其旧实现转出同一组 libraryIcon/LIBRARY_ICON_NAMES，
 * 不再提供已删除的 20 个精选图标（ICON_NAMES / icon()）。
 */
export { LIBRARY_ICON_NAMES, libraryIcon } from "./icons-api";
export type { LibraryIconName } from "./icons-api";
