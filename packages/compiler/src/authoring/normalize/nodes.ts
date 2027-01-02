import type { StyleLocation } from "../context";
import {
  booleanPath,
  frameRuleForGeometry,
  type BooleanGeometry,
  type BooleanOperand,
  type BooleanOperation,
  type NodeOrigin,
  type Rect,
} from "@faslide/contracts";
import type { BackgroundDef, ChartNodeDef, ContainerNodeDef, DocNode, EquationNodeDef, GeometryDef, GroupNodeDef, ImageMaskDef, PictureNodeDef, ShapeNodeDef, TableCellDef, TableColumnDef, TableNodeDef } from "@faslide/ir";
import { applyRolePatch, completeRole, neutralBaseline, neutralTableStyle, type AuthorThemeContext, type CompleteTypeStyle } from "../theme";
import {
  ALIGN_VALUES,
  NODE_KINDS,
  enumValue,
  frameFromNode,
  isFiniteNumber,
  isRecord,
  kindOf,
  normalizeCrop,
  reportUnknown,
  resolveBodyBase,
  storeAnimations,
  validateGeometryContext,
  validateId,
  validateOpacity,
  type PlacementContext,
} from "./common";
import { normalizeTextBody, normalizeTextFrame } from "./text";
import { normalizeGeometry } from "./geometry";
import { chartSpecAllowedKeys, normalizeChartSpec } from "./chart";

function applyCommon(ctx: AuthorThemeContext, input: Record<string, any>, out: Record<string, any>, where: string, at?: StyleLocation): void {
  const id = validateId(ctx, input.id, where, at);
  if (id !== undefined) out.id = id;
  if (typeof input.name === "string") out.name = input.name;
  else if (input.name !== undefined) ctx.diag("VALUE_INVALID", `${where}.name must be a string.`, at, where);
  const opacity = validateOpacity(ctx, input.opacity, where, at);
  if (opacity !== undefined) out.opacity = opacity;
  storeAnimations(input, out);
}

function booleanOperandGeometry(shape: ShapeNodeDef, ctx: AuthorThemeContext, where: string, at?: StyleLocation): BooleanGeometry | undefined {
  const geometry = shape.geometry;
  switch (geometry.kind) {
    case "rect": return { kind: "rect" };
    case "roundRect": return { kind: "roundRect", radius: geometry.radius };
    case "ellipse": return { kind: "ellipse" };
    case "preset": return { kind: "preset", name: geometry.name, ...(geometry.adjustments ? { adjustments: geometry.adjustments } : {}) };
    case "path": return { kind: "path", viewBox: geometry.viewBox, commands: geometry.commands };
    default:
      ctx.diag("VALUE_INVALID", `${where} cannot be used in a boolean operation: ${geometry.kind} geometry is not a closed shape.`, at, where);
      return undefined;
  }
}

function normalizeBooleanGeometry(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: StyleLocation): { geometry: GeometryDef; frame: Rect } | undefined {
  reportUnknown(ctx, input, ["kind", "op", "shapes"], where, at);
  const op = enumValue(ctx, input.op, new Set(["union", "subtract", "intersect", "combine"]), `${where}.op`, at);
  if (!op) return undefined;
  if (!Array.isArray(input.shapes) || input.shapes.length < 2) {
    ctx.diag("VALUE_INVALID", `${where}.shapes must contain at least two shapes.`, at, where);
    return undefined;
  }
  const operands: BooleanOperand[] = [];
  for (let index = 0; index < input.shapes.length; index++) {
    const operandInput = input.shapes[index];
    const operandWhere = `${where}.shapes[${index}]`;
    if (!isRecord(operandInput) || operandInput.kind !== "shape") {
      ctx.diag("VALUE_INVALID", `${operandWhere} must be a shape node.`, at, where);
      return undefined;
    }
    const nested = isRecord(operandInput.geometry) && operandInput.geometry.kind === "boolean";
    if (operandInput.frame === undefined && !nested) {
      ctx.diag("VALUE_INVALID", `${operandWhere} requires an explicit frame for boolean operations.`, at, where);
      return undefined;
    }
    const operand = normalizeShape(ctx, operandInput, operandWhere, at);
    if (!operand) return undefined;
    if (!operand.frame) {
      ctx.diag("VALUE_INVALID", `${operandWhere} requires an explicit frame for boolean operations.`, at, where);
      return undefined;
    }
    const geometry = booleanOperandGeometry(operand, ctx, operandWhere, at);
    if (!geometry) return undefined;
    operands.push({ frame: operand.frame, geometry });
  }
  try {
    const result = booleanPath(op as BooleanOperation, operands);
    return {
      geometry: { kind: "path", viewBox: result.viewBox, commands: result.commands },
      frame: result.frame,
    };
  } catch (error) {
    ctx.diag("VALUE_INVALID", `${where}: ${error instanceof Error ? error.message : String(error)}`, at, where);
    return undefined;
  }
}

function normalizeTextNode(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: StyleLocation): ShapeNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "text", "textStyle", "padding", "textAlign", "verticalAnchor", "autoSize", "style", "id", "name", "animation", "opacity"], where, at);
  const style = ctx.resolveShapeStyle(input.style, `${where}.style`, at) ?? {};
  const geometry: GeometryDef = style.borderRadius !== undefined
    ? { kind: "roundRect", radius: style.borderRadius }
    : { kind: "rect" };
  const out: Record<string, any> = { kind: "shape", geometry };
  const frame = frameFromNode(ctx, input, where, at, frameRuleForGeometry(geometry.kind));
  if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
  if (frame) out.frame = frame;
  applyCommon(ctx, input, out, where, at);
  if (style.fill !== undefined) out.fill = style.fill;
  if (style.stroke !== undefined) out.stroke = style.stroke;
  if (style.boxShadow !== undefined) out.shadow = style.boxShadow;
  if (style.glow !== undefined) out.glow = style.glow;
  const base = resolveBodyBase(ctx, input.textStyle, where, at);
  out.text = normalizeTextBody(ctx, input.text, base.def, base.key, {
    textAlign: input.textAlign,
    verticalAnchor: input.verticalAnchor,
    autoSize: input.autoSize,
    padding: input.padding,
  }, { content: `${where}.text`, options: where }, at);
  return out as ShapeNodeDef;
}

function normalizeShape(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: StyleLocation): ShapeNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "geometry", "style", "textFrame", "id", "name", "animation", "opacity"], where, at);
  let geometry: GeometryDef;
  let computedFrame: Rect | undefined;
  let geometryFrame: Rect | undefined;
  if (isRecord(input.geometry) && input.geometry.kind === "boolean") {
    const result = normalizeBooleanGeometry(ctx, input.geometry, `${where}.geometry`, at);
    if (!result) return undefined;
    geometry = result.geometry;
    computedFrame = result.frame;
  } else {
    const normalized = normalizeGeometry(ctx, input.geometry, `${where}.geometry`, at);
    if (!normalized) return undefined;
    geometry = normalized.geometry;
    geometryFrame = normalized.frame;
  }
  const out: Record<string, any> = { kind: "shape", geometry };
  if (geometry.kind === "connector") {
    if (input.frame !== undefined || input.size !== undefined) {
      ctx.diag("VALUE_INVALID", `${where}: connector frames are computed from their anchors; remove frame/size.`, at, where);
    }
    if (input.textFrame !== undefined) ctx.diag("VALUE_INVALID", `${where}: connectors cannot carry text.`, at, `${where}.textFrame`);
  } else if (computedFrame) {
    if (input.frame !== undefined || input.size !== undefined) {
      ctx.diag("VALUE_INVALID", `${where}: boolean frames are computed from their shapes; remove frame/size.`, at, where);
    }
    out.frame = computedFrame;
  } else if (geometry.kind === "line") {
    if (input.frame !== undefined || input.size !== undefined) {
      ctx.diag("VALUE_INVALID", `${where}: line frames are computed from from/to; remove frame/size.`, at, where);
    }
    out.frame = geometryFrame!;
  } else {
    const frame = frameFromNode(ctx, input, where, at, frameRuleForGeometry(geometry.kind));
    if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
    if (frame) out.frame = frame;
  }
  applyCommon(ctx, input, out, where, at);
  const style = ctx.resolveShapeStyle(input.style, `${where}.style`, at) ?? {};
  if (style.fill !== undefined) out.fill = style.fill;
  if (style.stroke !== undefined) out.stroke = style.stroke;
  if ((geometry.kind === "line" || geometry.kind === "connector") && out.stroke === undefined) out.stroke = { color: "#111827", width: 1, dash: "solid" };
  if (style.boxShadow !== undefined) out.shadow = style.boxShadow;
  if (style.glow !== undefined) out.glow = style.glow;
  if (geometry.kind === "roundRect") geometry.radius = style.borderRadius ?? 12;
  if ((geometry.kind === "line" || geometry.kind === "connector") && out.stroke) {
    if (geometry.startArrow && geometry.startArrow !== "none") out.stroke.startArrow = geometry.startArrow;
    if (geometry.endArrow && geometry.endArrow !== "none") out.stroke.endArrow = geometry.endArrow;
  }
  if (input.textFrame !== undefined && geometry.kind !== "connector") {
    if (!isRecord(input.textFrame)) ctx.diag("VALUE_INVALID", `${where}.textFrame must be an object.`, at, `${where}.textFrame`, { received: input.textFrame });
    else out.text = normalizeTextFrame(ctx, input.textFrame, `${where}.textFrame`, at);
  }
  return out as ShapeNodeDef;
}

function normalizePictureClip(ctx: AuthorThemeContext, input: unknown, where: string, at?: StyleLocation): ImageMaskDef | undefined {
  if (!isRecord(input) || typeof input.kind !== "string") {
    ctx.diag("VALUE_INVALID", `${where} must be a clip geometry object.`, at, where, { received: input });
    return undefined;
  }
  if (input.kind === "roundRect") {
    reportUnknown(ctx, input, ["kind", "radius"], where, at);
    const radius = input.radius === undefined ? 12 : ctx.resolveNumber(input.radius, "radii", `${where}.radius`, "local", at);
    return radius === undefined ? undefined : { kind: "roundRect", radius };
  }
  const normalized = normalizeGeometry(ctx, input, where, at);
  if (!normalized) return undefined;
  if (normalized.geometry.kind === "line" || normalized.geometry.kind === "connector") {
    ctx.diag("VALUE_INVALID", `${where}.kind "${normalized.geometry.kind}" is not a picture clip.`, at, `${where}.kind`);
    return undefined;
  }
  return normalized.geometry as ImageMaskDef;
}

function normalizePicture(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: StyleLocation): PictureNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "src", "frame", "size", "objectFit", "crop", "alt", "style", "id", "name", "animation", "opacity"], where, at);
  if (typeof input.src !== "string" || !input.src.trim()) {
    ctx.diag("ASSET_MISSING", `${where}.src must be a non-empty project-relative image path.`, at, where);
    return undefined;
  }
  const out: Record<string, any> = { kind: "picture", asset: input.src, fit: "cover" };
  const frame = frameFromNode(ctx, input, where, at);
  if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
  if (frame) out.frame = frame;
  applyCommon(ctx, input, out, where, at);
  if (input.objectFit !== undefined) {
    const fit = enumValue(ctx, input.objectFit, new Set(["cover", "contain"]), `${where}.objectFit`, at);
    if (fit) out.fit = fit;
  }
  if (typeof input.alt === "string") out.alt = input.alt;
  else if (input.alt !== undefined) ctx.diag("VALUE_INVALID", `${where}.alt must be a string.`, at, where);
  const crop = normalizeCrop(ctx, input.crop, `${where}.crop`, at);
  if (crop) out.crop = crop;
  if (input.style !== undefined) {
    if (!isRecord(input.style)) ctx.diag("VALUE_INVALID", `${where}.style must be an object.`, at, where);
    else {
      reportUnknown(ctx, input.style, ["stroke", "boxShadow", "clip"], `${where}.style`, at);
      if (input.style.stroke !== undefined) {
        const stroke = ctx.normalizeStroke(input.style.stroke, `${where}.style.stroke`, "local", at);
        if (stroke !== undefined) out.border = stroke;
      }
      if (input.style.boxShadow !== undefined) {
        const shadow = ctx.normalizeShadow(input.style.boxShadow, `${where}.style.boxShadow`, "local", at);
        if (shadow !== undefined) out.shadow = shadow;
      }
      if (input.style.clip !== undefined) {
        const mask = normalizePictureClip(ctx, input.style.clip, `${where}.style.clip`, at);
        if (mask !== undefined) out.mask = mask;
      }
    }
  }
  return out as PictureNodeDef;
}

function normalizeEquation(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: StyleLocation): EquationNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "latex", "frame", "size", "fontSize", "color", "textAlign", "opacity", "id", "name", "animation"], where, at);
  if (input.animation !== undefined) ctx.diag("MOTION_TARGET_UNSUPPORTED", `${where}: equations cannot be animation targets.`, at, where);
  if (typeof input.latex !== "string") {
    ctx.diag("VALUE_INVALID", `${where}.latex must be a string.`, at, where);
    return undefined;
  }
  const out: Record<string, any> = { kind: "equation", latex: input.latex };
  const frame = frameFromNode(ctx, input, where, at);
  if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
  if (frame) out.frame = frame;
  applyCommon(ctx, input, out, where, at);
  if (input.fontSize !== undefined) {
    if (!isFiniteNumber(input.fontSize) || input.fontSize < 8 || input.fontSize > 200) ctx.diag("VALUE_INVALID", `${where}.fontSize must be between 8 and 200.`, at, where);
    else out.fontSize = input.fontSize;
  }
  if (input.color !== undefined) {
    const color = ctx.resolveColor(input.color, `${where}.color`, "local", at);
    if (color !== undefined) out.color = color;
  }
  if (input.textAlign !== undefined) {
    const align = enumValue(ctx, input.textAlign, ALIGN_VALUES, `${where}.textAlign`, at);
    if (align) out.align = align;
  }
  return out as EquationNodeDef;
}

function normalizeTableCell(ctx: AuthorThemeContext, input: unknown, where: string, at: StyleLocation | undefined, baseDef: CompleteTypeStyle): TableCellDef {
  let source: Record<string, any>;
  if (typeof input === "string") source = { text: input };
  else if (!isRecord(input)) {
    ctx.diag("DOC_INVALID", `${where} must be a string or a cell object.`, at, where, { received: input });
    return { text: { paragraphs: [{ runs: [{ text: "" }] }] } };
  } else source = input;
  reportUnknown(ctx, source, ["kind", "text", "textStyle", "textAlign", "verticalAnchor", "fill", "colSpan", "rowSpan", "borders", "padding"], where, at);
  if (source.kind !== undefined && source.kind !== "cell") {
    ctx.diag("DOC_INVALID", `${where}.kind must be "cell" when provided.`, at, `${where}.kind`, { received: source.kind });
  }
  let role = completeRole(baseDef);
  if (source.textStyle !== undefined) {
    const patch = ctx.resolveTextStyle(source.textStyle, `${where}.textStyle`, at);
    if (patch) role = applyRolePatch(role, patch);
  }
  const roleKey = ctx.registerRole(role);
  if (source.text === undefined) ctx.diag("DOC_INVALID", `${where}.text is required.`, at, `${where}.text`);
  const body = normalizeTextBody(ctx, source.text, role, roleKey, {
    textAlign: source.textAlign,
    verticalAnchor: source.verticalAnchor,
    padding: source.padding,
  }, { content: `${where}.text`, options: where }, at);
  const out: Record<string, any> = { text: body };
  if (body.align !== undefined) out.align = body.align;
  if (source.padding !== undefined && body.inset !== undefined) out.padding = body.inset;
  for (const key of ["colSpan", "rowSpan"] as const) {
    if (source[key] === undefined) continue;
    if (!Number.isInteger(source[key]) || source[key] < 1) ctx.diag("VALUE_INVALID", `${where}.${key} must be a positive integer.`, at, `${where}.${key}`, { received: source[key] });
    else out[key] = source[key];
  }
  if (source.fill !== undefined) {
    const fill = ctx.normalizeFill(source.fill, `${where}.fill`, "local", at);
    if (fill !== undefined) out.fill = fill;
  }
  if (source.borders !== undefined) {
    if (source.borders === "none") out.borders = null;
    else if (!isRecord(source.borders)) ctx.diag("VALUE_INVALID", `${where}.borders must be an object or "none".`, at, `${where}.borders`, { received: source.borders });
    else {
      reportUnknown(ctx, source.borders, ["top", "right", "bottom", "left"], `${where}.borders`, at);
      const borders: Record<string, any> = {};
      for (const side of ["top", "right", "bottom", "left"] as const) {
        if (source.borders[side] === undefined) continue;
        if (source.borders[side] === "none") {
          borders[side] = null;
          continue;
        }
        const stroke = ctx.normalizeStroke(source.borders[side], `${where}.borders.${side}`, "local", at);
        if (stroke !== undefined && stroke !== null) borders[side] = stroke;
      }
      out.borders = borders;
    }
  }
  return out as TableCellDef;
}

function normalizeTable(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: StyleLocation): TableNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "columns", "rows", "style", "headerRows", "rowHeights", "border", "id", "name", "animation", "opacity"], where, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: native tables do not support whole-object opacity.`, at, `${where}.opacity`);
  const style = input.style === undefined ? neutralTableStyle() : ctx.resolveTableStyle(input.style, `${where}.style`, at) ?? neutralTableStyle();
  const out: Record<string, any> = {
    kind: "table",
    headerFill: style.headerFill,
    bodyFill: style.bodyFill,
    stripeFill: style.stripeFill,
    stripeRows: style.stripeRows,
    padding: { ...style.padding },
  };
  const frame = frameFromNode(ctx, input, where, at);
  if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
  if (frame) out.frame = frame;
  applyCommon(ctx, input, out, where, at);
  if (!Array.isArray(input.columns) || input.columns.length === 0) {
    ctx.diag("VALUE_INVALID", `${where}.columns must be a non-empty array.`, at, `${where}.columns`, { received: input.columns });
    out.columns = [];
  } else {
    const columns: TableColumnDef[] = [];
    for (let index = 0; index < input.columns.length; index++) {
      const column = input.columns[index];
      const columnWhere = `${where}.columns[${index}]`;
      if (isFiniteNumber(column)) {
        if (column <= 0) ctx.diag("VALUE_INVALID", `${columnWhere} must be positive.`, at, columnWhere, { received: column });
        else columns.push({ width: column });
      } else if (isRecord(column)) {
        reportUnknown(ctx, column, ["width", "textAlign"], columnWhere, at);
        const item: TableColumnDef = {};
        if (column.width !== undefined) {
          if (!isFiniteNumber(column.width) || column.width <= 0) ctx.diag("VALUE_INVALID", `${columnWhere}.width must be positive.`, at, `${columnWhere}.width`, { received: column.width });
          else item.width = column.width;
        }
        if (column.textAlign !== undefined) {
          const align = enumValue(ctx, column.textAlign, ALIGN_VALUES, `${columnWhere}.textAlign`, at);
          if (align) item.align = align as TableColumnDef["align"];
        }
        columns.push(item);
      } else ctx.diag("VALUE_INVALID", `${columnWhere} must be a width or column object.`, at, columnWhere, { received: column });
    }
    out.columns = columns;
  }
  if (input.headerRows !== undefined) {
    if (!Number.isInteger(input.headerRows) || input.headerRows < 0) ctx.diag("VALUE_INVALID", `${where}.headerRows must be a non-negative integer.`, at, `${where}.headerRows`, { received: input.headerRows });
    else out.headerRows = input.headerRows;
  }
  if (input.rowHeights !== undefined) {
    if (!Array.isArray(input.rowHeights)) ctx.diag("VALUE_INVALID", `${where}.rowHeights must be an array.`, at, `${where}.rowHeights`, { received: input.rowHeights });
    else if (input.rowHeights.some((height: unknown) => !isFiniteNumber(height) || height < 0)) ctx.diag("VALUE_INVALID", `${where}.rowHeights must contain non-negative finite numbers.`, at, `${where}.rowHeights`, { received: input.rowHeights });
    else out.rowHeights = input.rowHeights;
  }
  if (input.border !== undefined) {
    const border = ctx.normalizeStroke(input.border, `${where}.border`, "local", at);
    if (border !== undefined) out.border = border ? { color: border.color, width: border.width, dash: border.dash, ...(border.opacity !== undefined ? { opacity: border.opacity } : {}) } : null;
  }
  const headerRows = out.headerRows ?? 1;
  const rows: TableCellDef[][] = [];
  if (!Array.isArray(input.rows)) ctx.diag("VALUE_INVALID", `${where}.rows must be an array.`, at, `${where}.rows`, { received: input.rows });
  else {
    for (let rowIndex = 0; rowIndex < input.rows.length; rowIndex++) {
      const row = input.rows[rowIndex];
      if (!Array.isArray(row)) {
        ctx.diag("VALUE_INVALID", `${where}.rows[${rowIndex}] must be an array.`, at, `${where}.rows[${rowIndex}]`, { received: row });
        continue;
      }
      const header = rowIndex < headerRows;
      const baseDef = completeRole(ctx.theme.type[header ? style.headerRoleKey : style.bodyRoleKey] ?? neutralBaseline());
      rows.push(row.map((cell, cellIndex) => normalizeTableCell(ctx, cell, `${where}.rows[${rowIndex}][${cellIndex}]`, at, baseDef)));
    }
  }
  out.rows = rows;
  return out as TableNodeDef;
}

function normalizeChart(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: StyleLocation): ChartNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "id", "name", "animation", "opacity", ...chartSpecAllowedKeys(input)], where, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: native charts do not support whole-object opacity.`, at, `${where}.opacity`);
  const spec = normalizeChartSpec(ctx, input, where, at);
  if (!spec) return undefined;
  const out: Record<string, any> = { kind: "chart", spec };
  const frame = frameFromNode(ctx, input, where, at);
  if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
  if (frame) out.frame = frame;
  applyCommon(ctx, input, out, where, at);
  const style = ctx.resolveChartStyle(input.style, `${where}.style`, at);
  if (style) out.chartStyle = style;
  return out as ChartNodeDef;
}

function declaredFrame(node: any): Rect | undefined {
  if (!isRecord(node)) return undefined;
  if (node.kind === "group") return node.frame ?? unionFrames((node.children ?? []).map(declaredFrame).filter(Boolean) as Rect[]);
  if (node.kind === "container") return node.frame;
  return node.frame;
}

function unionFrames(frames: Rect[]): Rect | undefined {
  if (!frames.length) return undefined;
  const minX = Math.min(...frames.map((frame) => frame.x));
  const minY = Math.min(...frames.map((frame) => frame.y));
  const maxX = Math.max(...frames.map((frame) => frame.x + frame.width));
  const maxY = Math.max(...frames.map((frame) => frame.y + frame.height));
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

function containsNativeAlphaUnsupported(node: any): boolean {
  if (node.kind === "table" || node.kind === "chart" || node.kind === "equation") return true;
  if (Array.isArray(node.children)) return node.children.some(containsNativeAlphaUnsupported);
  return false;
}

/** Per-slide normalization counters shared by nested nodes. */
export interface AuthorScope {
  slideId: string;
  slideNumber: number;
  sectionId: string;
  sectionSlideIndex: number;
  counter: { value: number };
  nodeOrder: { value: number };
}

function normalizeGroup(ctx: AuthorThemeContext, input: Record<string, any>, where: string, scope: AuthorScope, at?: StyleLocation): GroupNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "children", "id", "name", "animation", "opacity"], where, at);
  const out: Record<string, any> = { kind: "group" };
  applyCommon(ctx, input, out, where, at);
  out.children = normalizeChildren(ctx, input.children, `${where}.children`, scope, "group");
  let frame = frameFromNode(ctx, input, where, at);
  if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
  if (!frame) {
    const bounds = unionFrames(out.children.map(declaredFrame).filter(Boolean) as Rect[]);
    if (bounds) {
      for (const child of out.children) {
        if (!child.frame) continue;
        child.frame = { ...child.frame, x: child.frame.x - bounds.x, y: child.frame.y - bounds.y };
      }
      frame = bounds;
    }
  }
  if (frame) out.frame = frame;
  if ((input.frame !== undefined || input.size !== undefined) && out.children.some((child: DocNode) => child.frame && (child.frame.x < 0 || child.frame.y < 0))) {
    ctx.diag("GROUP_COORDINATE_INVALID", `${where}: group children must use non-negative local coordinates.`, at, where);
  }
  if (input.opacity !== undefined && out.children.some(containsNativeAlphaUnsupported)) {
    ctx.diag("OPACITY_UNSUPPORTED", `${where}: group opacity cannot be applied because the group contains a native table, chart, or equation.`, at, `${where}.opacity`);
  }
  return out as GroupNodeDef;
}

function normalizeContainer(ctx: AuthorThemeContext, input: Record<string, any>, where: string, scope: AuthorScope, at?: StyleLocation): ContainerNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "display", "flexDirection", "gap", "rowGap", "columnGap", "alignItems", "justifyContent", "gridTemplateColumns", "padding", "children", "id", "name", "animation", "opacity"], where, at);
  if (input.animation !== undefined) ctx.diag("MOTION_TARGET_UNSUPPORTED", `${where}: layout containers cannot be animation targets.`, at, `${where}.animation`);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: layout containers do not support opacity.`, at, `${where}.opacity`);
  const out: Record<string, any> = { kind: "container" };
  const id = validateId(ctx, input.id, where, at);
  if (id !== undefined) out.id = id;
  if (typeof input.name === "string") out.name = input.name;
  const frame = frameFromNode(ctx, input, where, at);
  if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
  if (frame) out.frame = frame;
  const display = enumValue(ctx, input.display, new Set(["flex", "grid"]), `${where}.display`, at);
  if (display) out.display = display;
  if (input.flexDirection !== undefined) {
    const direction = enumValue(ctx, input.flexDirection, new Set(["row", "column"]), `${where}.flexDirection`, at);
    if (direction) out.flexDirection = direction;
  }
  for (const key of ["gap", "rowGap", "columnGap"] as const) {
    if (input[key] === undefined) continue;
    const gap = ctx.resolveNumber(input[key], "spacing", `${where}.${key}`, "local", at);
    if (gap !== undefined) out[key] = gap;
  }
  if (input.alignItems !== undefined) {
    const align = enumValue(ctx, input.alignItems, new Set(["flex-start", "flex-end", "center", "stretch"]), `${where}.alignItems`, at);
    if (align) out.alignItems = align;
  }
  if (input.justifyContent !== undefined) {
    const justify = enumValue(ctx, input.justifyContent, new Set(["flex-start", "flex-end", "center", "space-between", "space-around"]), `${where}.justifyContent`, at);
    if (justify) out.justifyContent = justify;
  }
  if (input.gridTemplateColumns !== undefined) {
    if (typeof input.gridTemplateColumns !== "string" || !/^repeat\(\s*\d+\s*,\s*minmax\(0\s*,\s*1fr\)\s*\)$/.test(input.gridTemplateColumns.trim())) {
      ctx.diag("VALUE_INVALID", `${where}.gridTemplateColumns currently supports "repeat(<count>, minmax(0, 1fr))".`, at, `${where}.gridTemplateColumns`, { received: input.gridTemplateColumns });
    } else out.gridTemplateColumns = input.gridTemplateColumns;
  }
  if (input.padding !== undefined) {
    const padding = ctx.resolveInsets(input.padding, `${where}.padding`, "local", at);
    if (padding !== undefined) out.padding = padding;
  }
  out.children = normalizeChildren(ctx, input.children, `${where}.children`, scope, "container");
  return out as ContainerNodeDef;
}

function normalizeNode(ctx: AuthorThemeContext, input: unknown, where: string, scope: AuthorScope, context: PlacementContext): DocNode | undefined {
  const kind = kindOf(input);
  const baseAt = { slideId: scope.slideId, slideNumber: scope.slideNumber, sectionId: scope.sectionId, sectionSlideIndex: scope.sectionSlideIndex };
  if (!isRecord(input) || !kind || !NODE_KINDS.has(kind)) {
    ctx.diag("DOC_INVALID", `${where} is not a supported authoring node.`, baseAt, where, { received: input });
    return undefined;
  }
  validateGeometryContext(ctx, input, context, where, baseAt);
  const explicitId = typeof input.id === "string" && input.id.length > 0 ? input.id : undefined;
  const nodeId = explicitId ?? `${scope.slideId}:n${scope.counter.value++}`;
  const nodeOrder = scope.nodeOrder.value++;
  const name = typeof input.name === "string" ? input.name : undefined;
  const origin: NodeOrigin = {
    slideId: scope.slideId,
    slideNumber: scope.slideNumber,
    sectionId: scope.sectionId,
    sectionSlideIndex: scope.sectionSlideIndex,
    path: where,
    nodeId,
    nodeOrder,
    ...(name !== undefined ? { name } : {}),
  };
  const nodeAt = { ...baseAt, nodeId, nodeOrder, ...(name !== undefined ? { name } : {}) };
  let node: DocNode | undefined;
  switch (kind) {
    case "text": node = normalizeTextNode(ctx, input, where, nodeAt); break;
    case "shape": node = normalizeShape(ctx, input, where, nodeAt); break;
    case "picture": node = normalizePicture(ctx, input, where, nodeAt); break;
    case "equation": node = normalizeEquation(ctx, input, where, nodeAt); break;
    case "table": node = normalizeTable(ctx, input, where, nodeAt); break;
    case "chart": node = normalizeChart(ctx, input, where, nodeAt); break;
    case "group": node = normalizeGroup(ctx, input, where, scope, nodeAt); break;
    case "container": node = normalizeContainer(ctx, input, where, scope, nodeAt); break;
    default: return undefined;
  }
  if (!node) return undefined;
  node.id = nodeId;
  node.origin = origin;
  return node;
}

export function normalizeChildren(ctx: AuthorThemeContext, input: unknown, where: string, scope: AuthorScope, context: PlacementContext): DocNode[] {
  if (input === undefined || input === null || input === false) return [];
  if (Array.isArray(input)) {
    const out: DocNode[] = [];
    for (let index = 0; index < input.length; index++) {
      out.push(...normalizeChildren(ctx, input[index], `${where}[${index}]`, scope, context));
    }
    return out;
  }
  const node = normalizeNode(ctx, input, where, scope, context);
  return node ? [node] : [];
}

export function normalizeBackground(ctx: AuthorThemeContext, input: unknown, where: string, at?: StyleLocation): BackgroundDef | undefined {
  if (input === undefined) return undefined;
  if (typeof input === "string" || (isRecord(input) && "$theme" in input)) {
    const color = ctx.resolveColor(input, where, "local", at);
    return color ? { layers: [{ kind: "solid", color }] } : undefined;
  }
  if (!isRecord(input)) {
    ctx.diag("VALUE_INVALID", `${where} must be a color, gradient, or background picture.`, at, where);
    return undefined;
  }
  if (typeof input.src === "string") {
    reportUnknown(ctx, input, ["src", "objectFit", "crop", "opacity"], where, at);
    const fit = input.objectFit === undefined ? "cover" : enumValue(ctx, input.objectFit, new Set(["cover", "contain"]), `${where}.objectFit`, at);
    if (!fit) return undefined;
    const crop = normalizeCrop(ctx, input.crop, `${where}.crop`, at);
    const opacity = validateOpacity(ctx, input.opacity, `${where}.opacity`, at);
    if (input.opacity !== undefined && opacity === undefined) return undefined;
    return { layers: [{ kind: "image", asset: input.src, fit: fit as "cover" | "contain", ...(crop ? { crop } : {}), ...(opacity !== undefined ? { opacity } : {}) }] };
  }
  const fill = ctx.normalizeFill(input, where, "local", at);
  if (fill === undefined || fill === null) return undefined;
  if (fill.kind === "solid") return { layers: [{ kind: "solid", color: fill.color, ...(fill.opacity !== undefined ? { opacity: fill.opacity } : {}) }] };
  if (fill.kind === "linearGradient") return { layers: [{ kind: "linearGradient", angle: fill.angle, stops: fill.stops.map((stop) => ({ ...stop })) }] };
  ctx.diag("VALUE_INVALID", `${where}: backgrounds support solid, linearGradient, or image fills only.`, at, where);
  return undefined;
}
