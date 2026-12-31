import {
  booleanPath,
  frameRuleForGeometry,
  isPresetShapeName,
  PRESET_SHAPES,
  resolvePresetAdjustments,
  type BooleanGeometry,
  type BooleanOperand,
  type BooleanOperation,
  type Rect,
} from "@faslide/contracts";
import type { ArrowType, BackgroundDef, ChartExSpecDef, ChartNodeDef, ChartSeriesDef, ChartSpecDef, ChartYAxisDef, ConnectorAnchorDef, ConnectorRouting, ConnectorSide, ContainerNodeDef, DocNode, EquationNodeDef, GeometryDef, GroupNodeDef, ImageMaskDef, PictureNodeDef, PathCommand, ShapeNodeDef, TableCellDef, TableColumnDef, TableNodeDef } from "@faslide/ir";
import { applyRolePatch, completeRole, neutralBaseline, neutralTableStyle, type AuthorThemeContext, type CompleteTypeStyle } from "../theme";
import {
  ALIGN_VALUES,
  ARROW_VALUES,
  NODE_KINDS,
  enumValue,
  frameFromNode,
  isFiniteNumber,
  isRecord,
  kindOf,
  normalizeCrop,
  reportUnknown,
  storeAnimations,
  validateGeometryContext,
  validateId,
  validateOpacity,
  type PlacementContext,
} from "./common";
import { normalizeTextBody, normalizeTextFrame } from "./text";

function normalizeGeometry(ctx: AuthorThemeContext, input: unknown, where: string, at?: { pageId?: string; nodeId?: string }): GeometryDef | undefined {
  if (!isRecord(input) || typeof input.kind !== "string") {
    ctx.diag("VALUE_INVALID", `${where} must be a geometry object.`, at);
    return undefined;
  }
  switch (input.kind) {
    case "rect":
      reportUnknown(ctx, input, ["kind"], where, at);
      return { kind: "rect" };
    case "ellipse":
      reportUnknown(ctx, input, ["kind"], where, at);
      return { kind: "ellipse" };
    case "roundRect":
      reportUnknown(ctx, input, ["kind"], where, at);
      return { kind: "roundRect", radius: 12 };
    case "preset": {
      reportUnknown(ctx, input, ["kind", "name", "adjustments"], where, at);
      if (!isPresetShapeName(input.name)) {
        ctx.diag("VALUE_INVALID", `${where}.name is not a known preset shape.`, at);
        return undefined;
      }
      if (input.adjustments !== undefined && !isRecord(input.adjustments)) {
        ctx.diag("VALUE_INVALID", `${where}.adjustments must be an object.`, at);
        return undefined;
      }
      let invalidAdjustment = false;
      const authoredAdjustments: Record<string, number> = {};
      if (input.adjustments) {
        const definition = PRESET_SHAPES[input.name];
        for (const [key, value] of Object.entries(input.adjustments)) {
          if (!Object.prototype.hasOwnProperty.call(definition.adjustmentDefaults, key)) {
            ctx.diag("DOC_INVALID", `${where}.adjustments.${key} is not valid for preset ${input.name}.`, at);
            invalidAdjustment = true;
            continue;
          }
          if (!isFiniteNumber(value)) {
            ctx.diag("VALUE_INVALID", `${where}.adjustments.${key} must be finite.`, at);
            invalidAdjustment = true;
            continue;
          }
          authoredAdjustments[key] = value;
        }
      }
      const adjustments = invalidAdjustment ? undefined : resolvePresetAdjustments(input.name, authoredAdjustments);
      return { kind: "preset", name: input.name, ...(adjustments ? { adjustments } : {}) };
    }
    case "path": {
      reportUnknown(ctx, input, ["kind", "viewBox", "commands"], where, at);
      if (!isRecord(input.viewBox) || !isFiniteNumber(input.viewBox.width) || !isFiniteNumber(input.viewBox.height) || input.viewBox.width <= 0 || input.viewBox.height <= 0) {
        ctx.diag("VALUE_INVALID", `${where}.viewBox must have positive finite width and height.`, at);
        return undefined;
      }
      if (!Array.isArray(input.commands)) {
        ctx.diag("VALUE_INVALID", `${where}.commands must be an array.`, at);
        return undefined;
      }
      const commands: PathCommand[] = [];
      for (let index = 0; index < input.commands.length; index++) {
        const command = input.commands[index];
        const commandWhere = `${where}.commands[${index}]`;
        if (!isRecord(command)) {
          ctx.diag("VALUE_INVALID", `${commandWhere} must be an object.`, at);
          return undefined;
        }
        if (command.type === "Z") {
          reportUnknown(ctx, command, ["type"], commandWhere, at);
          commands.push({ type: "Z" });
        } else if (command.type === "M" || command.type === "L") {
          reportUnknown(ctx, command, ["type", "x", "y"], commandWhere, at);
          if (!isFiniteNumber(command.x) || !isFiniteNumber(command.y)) {
            ctx.diag("VALUE_INVALID", `${commandWhere} requires finite x and y.`, at);
            return undefined;
          }
          commands.push({ type: command.type, x: command.x, y: command.y });
        } else if (command.type === "Q") {
          reportUnknown(ctx, command, ["type", "cx", "cy", "x", "y"], commandWhere, at);
          if (![command.cx, command.cy, command.x, command.y].every(isFiniteNumber)) {
            ctx.diag("VALUE_INVALID", `${commandWhere} requires finite control and end points.`, at);
            return undefined;
          }
          commands.push({ type: "Q", cx: command.cx, cy: command.cy, x: command.x, y: command.y });
        } else if (command.type === "C") {
          reportUnknown(ctx, command, ["type", "c1x", "c1y", "c2x", "c2y", "x", "y"], commandWhere, at);
          if (![command.c1x, command.c1y, command.c2x, command.c2y, command.x, command.y].every(isFiniteNumber)) {
            ctx.diag("VALUE_INVALID", `${commandWhere} requires finite control and end points.`, at);
            return undefined;
          }
          commands.push({ type: "C", c1x: command.c1x, c1y: command.c1y, c2x: command.c2x, c2y: command.c2y, x: command.x, y: command.y });
        } else {
          ctx.diag("VALUE_INVALID", `${commandWhere}.type is not supported.`, at);
          return undefined;
        }
      }
      return { kind: "path", viewBox: { width: input.viewBox.width, height: input.viewBox.height }, commands };
    }
    case "line": {
      reportUnknown(ctx, input, ["kind", "flipH", "flipV", "startArrow", "endArrow"], where, at);
      const out: GeometryDef = { kind: "line" };
      if (typeof input.flipH === "boolean") out.flipH = input.flipH;
      if (typeof input.flipV === "boolean") out.flipV = input.flipV;
      for (const key of ["startArrow", "endArrow"] as const) {
        if (input[key] === undefined) continue;
        if (typeof input[key] !== "string" || !ARROW_VALUES.has(input[key])) {
          ctx.diag("VALUE_INVALID", `${where}.${key} is not a supported arrow type.`, at);
          continue;
        }
        out[key] = input[key] as ArrowType;
      }
      return out;
    }
    case "connector": {
      reportUnknown(ctx, input, ["kind", "routing", "from", "to", "startArrow", "endArrow"], where, at);
      const routing = input.routing === undefined
        ? "straight"
        : enumValue(ctx, input.routing, new Set(["straight", "elbow", "curved"]), `${where}.routing`, at);
      if (!routing) return undefined;
      const from = normalizeConnectorAnchor(ctx, input.from, `${where}.from`, at);
      const to = normalizeConnectorAnchor(ctx, input.to, `${where}.to`, at);
      if (!from || !to) return undefined;
      const out: GeometryDef = { kind: "connector", routing: routing as ConnectorRouting, from, to };
      for (const key of ["startArrow", "endArrow"] as const) {
        if (input[key] === undefined) continue;
        if (typeof input[key] !== "string" || !ARROW_VALUES.has(input[key])) {
          ctx.diag("VALUE_INVALID", `${where}.${key} is not a supported arrow type.`, at);
          continue;
        }
        out[key] = input[key] as ArrowType;
      }
      return out;
    }
    default:
      ctx.diag("VALUE_INVALID", `${where}.kind is not supported.`, at);
      return undefined;
  }
}

function normalizeConnectorAnchor(ctx: AuthorThemeContext, input: unknown, where: string, at?: { pageId?: string; nodeId?: string }): ConnectorAnchorDef | undefined {
  if (!isRecord(input)) {
    ctx.diag("VALUE_INVALID", `${where} must be an anchor point or { node, side? } object.`, at);
    return undefined;
  }
  if (typeof input.node === "string" && input.node) {
    reportUnknown(ctx, input, ["node", "side", "site"], where, at);
    const out: { node: string; side?: ConnectorSide; site?: number } = { node: input.node };
    if (input.side !== undefined) {
      const side = enumValue(ctx, input.side, new Set(["top", "right", "bottom", "left"]), `${where}.side`, at);
      if (!side) return undefined;
      out.side = side as ConnectorSide;
    }
    if (input.site !== undefined) {
      if (!Number.isInteger(input.site) || input.site < 0) {
        ctx.diag("VALUE_INVALID", `${where}.site must be a non-negative integer.`, at);
        return undefined;
      }
      out.site = input.site;
    }
    return out;
  }
  reportUnknown(ctx, input, ["x", "y"], where, at);
  if (!isFiniteNumber(input.x) || !isFiniteNumber(input.y)) {
    ctx.diag("VALUE_INVALID", `${where} requires finite x and y.`, at);
    return undefined;
  }
  return { x: input.x, y: input.y };
}

function applyCommon(ctx: AuthorThemeContext, input: Record<string, any>, out: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): void {
  const id = validateId(ctx, input.id, where, at);
  if (id !== undefined) out.id = id;
  if (typeof input.name === "string") out.name = input.name;
  else if (input.name !== undefined) ctx.diag("VALUE_INVALID", `${where}.name must be a string.`, at);
  const opacity = validateOpacity(ctx, input.opacity, where, at);
  if (opacity !== undefined) out.opacity = opacity;
  storeAnimations(input, out);
}

function booleanOperandGeometry(shape: ShapeNodeDef, ctx: AuthorThemeContext, where: string, at?: { pageId?: string; nodeId?: string }): BooleanGeometry | undefined {
  const geometry = shape.geometry;
  switch (geometry.kind) {
    case "rect": return { kind: "rect" };
    case "roundRect": return { kind: "roundRect", radius: geometry.radius };
    case "ellipse": return { kind: "ellipse" };
    case "preset": return { kind: "preset", name: geometry.name, ...(geometry.adjustments ? { adjustments: geometry.adjustments } : {}) };
    case "path": return { kind: "path", viewBox: geometry.viewBox, commands: geometry.commands };
    default:
      ctx.diag("VALUE_INVALID", `${where} cannot be used in a boolean operation: ${geometry.kind} geometry is not a closed shape.`, at);
      return undefined;
  }
}

function normalizeBooleanGeometry(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): { geometry: GeometryDef; frame: Rect } | undefined {
  reportUnknown(ctx, input, ["kind", "op", "shapes"], where, at);
  const op = enumValue(ctx, input.op, new Set(["union", "subtract", "intersect", "combine"]), `${where}.op`, at);
  if (!op) return undefined;
  if (!Array.isArray(input.shapes) || input.shapes.length < 2) {
    ctx.diag("VALUE_INVALID", `${where}.shapes must contain at least two shapes.`, at);
    return undefined;
  }
  const operands: BooleanOperand[] = [];
  for (let index = 0; index < input.shapes.length; index++) {
    const operandInput = input.shapes[index];
    const operandWhere = `${where}.shapes[${index}]`;
    if (!isRecord(operandInput) || operandInput.kind !== "shape") {
      ctx.diag("VALUE_INVALID", `${operandWhere} must be a shape node.`, at);
      return undefined;
    }
    const nested = isRecord(operandInput.geometry) && operandInput.geometry.kind === "boolean";
    if (operandInput.frame === undefined && !nested) {
      ctx.diag("VALUE_INVALID", `${operandWhere} requires an explicit frame for boolean operations.`, at);
      return undefined;
    }
    const operand = normalizeShape(ctx, operandInput, operandWhere, at);
    if (!operand) return undefined;
    if (!operand.frame) {
      ctx.diag("VALUE_INVALID", `${operandWhere} requires an explicit frame for boolean operations.`, at);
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
    ctx.diag("VALUE_INVALID", `${where}: ${error instanceof Error ? error.message : String(error)}`, at);
    return undefined;
  }
}

function normalizeShape(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): ShapeNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "geometry", "style", "textFrame", "id", "name", "animation", "opacity", "stroke"], where, at);
  if (input.stroke !== undefined) ctx.diag("UNKNOWN_OPTION", `${where}.stroke is not supported; use ${where}.style.stroke.`, at);
  let geometry: GeometryDef | undefined;
  let computedFrame: Rect | undefined;
  if (isRecord(input.geometry) && input.geometry.kind === "boolean") {
    const result = normalizeBooleanGeometry(ctx, input.geometry, `${where}.geometry`, at);
    if (!result) return undefined;
    geometry = result.geometry;
    computedFrame = result.frame;
  } else {
    geometry = normalizeGeometry(ctx, input.geometry, `${where}.geometry`, at);
    if (!geometry) return undefined;
  }
  const out: Record<string, any> = { kind: "shape", geometry };
  if (geometry.kind === "connector") {
    if (input.frame !== undefined || input.size !== undefined) {
      ctx.diag("VALUE_INVALID", `${where}: connector frames are computed from their anchors; remove frame/size.`, at);
    }
    if (input.textFrame !== undefined) ctx.diag("VALUE_INVALID", `${where}: connectors cannot carry text.`, at);
  } else if (computedFrame) {
    if (input.frame !== undefined || input.size !== undefined) {
      ctx.diag("VALUE_INVALID", `${where}: boolean frames are computed from their shapes; remove frame/size.`, at);
    }
    out.frame = computedFrame;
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
    if (!isRecord(input.textFrame)) ctx.diag("VALUE_INVALID", `${where}.textFrame must be an object.`, at);
    else out.text = normalizeTextFrame(ctx, input.textFrame, `${where}.textFrame`, at, style.padding);
  }
  return out as ShapeNodeDef;
}

function normalizePictureClip(ctx: AuthorThemeContext, input: unknown, where: string, at?: { pageId?: string; nodeId?: string }): ImageMaskDef | undefined {
  if (!isRecord(input) || typeof input.kind !== "string") {
    ctx.diag("VALUE_INVALID", `${where} must be a clip geometry object.`, at);
    return undefined;
  }
  if (input.kind === "roundRect") {
    reportUnknown(ctx, input, ["kind", "radius"], where, at);
    const radius = input.radius === undefined ? 12 : ctx.resolveNumber(input.radius, "radii", `${where}.radius`, "local", at);
    return radius === undefined ? undefined : { kind: "roundRect", radius };
  }
  const geometry = normalizeGeometry(ctx, input, where, at);
  if (!geometry) return undefined;
  if (geometry.kind === "line" || geometry.kind === "connector") {
    ctx.diag("VALUE_INVALID", `${where}.kind "${geometry.kind}" is not a picture clip.`, at);
    return undefined;
  }
  return geometry;
}

function normalizePicture(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): PictureNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "src", "frame", "size", "objectFit", "crop", "alt", "style", "id", "name", "animation", "opacity"], where, at);
  if (typeof input.src !== "string" || !input.src.trim()) {
    ctx.diag("ASSET_MISSING", `${where}.src must be a non-empty project-relative image path.`, at);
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
  else if (input.alt !== undefined) ctx.diag("VALUE_INVALID", `${where}.alt must be a string.`, at);
  const crop = normalizeCrop(ctx, input.crop, `${where}.crop`, at);
  if (crop) out.crop = crop;
  if (input.style !== undefined) {
    if (!isRecord(input.style)) ctx.diag("VALUE_INVALID", `${where}.style must be an object.`, at);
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

function normalizeEquation(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): EquationNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "latex", "frame", "size", "fontSize", "color", "textAlign", "opacity", "id", "name", "animation"], where, at);
  if (input.animation !== undefined) ctx.diag("MOTION_TARGET_UNSUPPORTED", `${where}: equations cannot be animation targets.`, at);
  if (typeof input.latex !== "string") {
    ctx.diag("VALUE_INVALID", `${where}.latex must be a string.`, at);
    return undefined;
  }
  const out: Record<string, any> = { kind: "equation", latex: input.latex };
  const frame = frameFromNode(ctx, input, where, at);
  if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
  if (frame) out.frame = frame;
  applyCommon(ctx, input, out, where, at);
  if (input.fontSize !== undefined) {
    if (!isFiniteNumber(input.fontSize) || input.fontSize < 8 || input.fontSize > 200) ctx.diag("VALUE_INVALID", `${where}.fontSize must be between 8 and 200.`, at);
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

function normalizeTableCell(ctx: AuthorThemeContext, input: unknown, where: string, at: { pageId?: string; nodeId?: string } | undefined, baseDef: CompleteTypeStyle): TableCellDef {
  if (!isRecord(input) || input.kind !== "cell") {
    ctx.diag("DOC_INVALID", `${where} must be a cell(...) value.`, at);
    return { text: { paragraphs: [{ runs: [{ text: "" }] }] } };
  }
  reportUnknown(ctx, input, ["kind", "text", "style", "align", "verticalAnchor", "fill", "colSpan", "rowSpan", "borders", "padding"], where, at);
  let role = completeRole(baseDef);
  if (input.style !== undefined) {
    const patch = ctx.resolveTextStyle(input.style, `${where}.style`, at);
    if (patch) role = applyRolePatch(role, patch);
  }
  const roleKey = ctx.registerRole(role);
  if (input.text === undefined) ctx.diag("DOC_INVALID", `${where}.text is required.`, at);
  const out: Record<string, any> = {
    text: normalizeTextBody(ctx, input.text, role, roleKey, {
      textAlign: input.align,
      verticalAnchor: input.verticalAnchor,
      padding: input.padding,
    }, `${where}.text`, at),
  };
  if (input.align !== undefined) {
    const align = enumValue(ctx, input.align, ALIGN_VALUES, `${where}.align`, at);
    if (align) out.align = align;
  }
  for (const key of ["colSpan", "rowSpan"] as const) {
    if (input[key] === undefined) continue;
    if (!Number.isInteger(input[key]) || input[key] < 1) ctx.diag("VALUE_INVALID", `${where}.${key} must be a positive integer.`, at);
    else out[key] = input[key];
  }
  if (input.fill !== undefined) {
    const fill = ctx.normalizeFill(input.fill, `${where}.fill`, "local", at);
    if (fill !== undefined) out.fill = fill;
  }
  if (input.padding !== undefined) {
    const padding = ctx.resolveInsets(input.padding, `${where}.padding`, "local", at);
    if (padding !== undefined) out.padding = padding;
  }
  if (input.borders !== undefined) {
    if (input.borders === "none") out.borders = null;
    else if (!isRecord(input.borders)) ctx.diag("VALUE_INVALID", `${where}.borders must be an object or "none".`, at);
    else {
      reportUnknown(ctx, input.borders, ["top", "right", "bottom", "left"], `${where}.borders`, at);
      const borders: Record<string, any> = {};
      for (const side of ["top", "right", "bottom", "left"] as const) {
        if (input.borders[side] === undefined) continue;
        if (input.borders[side] === "none") {
          borders[side] = null;
          continue;
        }
        const stroke = ctx.normalizeStroke(input.borders[side], `${where}.borders.${side}`, "local", at);
        if (stroke !== undefined && stroke !== null) borders[side] = stroke;
      }
      out.borders = borders;
    }
  }
  return out as TableCellDef;
}

function normalizeTable(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): TableNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "columns", "rows", "style", "headerRows", "rowHeights", "border", "id", "name", "animation", "opacity"], where, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: native tables do not support whole-object opacity.`, at);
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
    ctx.diag("VALUE_INVALID", `${where}.columns must be a non-empty array.`, at);
    out.columns = [];
  } else {
    const columns: TableColumnDef[] = [];
    for (let index = 0; index < input.columns.length; index++) {
      const column = input.columns[index];
      const columnWhere = `${where}.columns[${index}]`;
      if (isFiniteNumber(column)) {
        if (column <= 0) ctx.diag("VALUE_INVALID", `${columnWhere} must be positive.`, at);
        else columns.push({ width: column });
      } else if (isRecord(column)) {
        reportUnknown(ctx, column, ["width", "align"], columnWhere, at);
        const item: TableColumnDef = {};
        if (column.width !== undefined) {
          if (!isFiniteNumber(column.width) || column.width <= 0) ctx.diag("VALUE_INVALID", `${columnWhere}.width must be positive.`, at);
          else item.width = column.width;
        }
        if (column.align !== undefined) {
          const align = enumValue(ctx, column.align, ALIGN_VALUES, `${columnWhere}.align`, at);
          if (align) item.align = align as TableColumnDef["align"];
        }
        columns.push(item);
      } else ctx.diag("VALUE_INVALID", `${columnWhere} must be a width or column object.`, at);
    }
    out.columns = columns;
  }
  if (input.headerRows !== undefined) {
    if (!Number.isInteger(input.headerRows) || input.headerRows < 0) ctx.diag("VALUE_INVALID", `${where}.headerRows must be a non-negative integer.`, at);
    else out.headerRows = input.headerRows;
  }
  if (input.rowHeights !== undefined) {
    if (!Array.isArray(input.rowHeights)) ctx.diag("VALUE_INVALID", `${where}.rowHeights must be an array.`, at);
    else out.rowHeights = input.rowHeights;
  }
  if (input.border !== undefined) {
    const border = ctx.normalizeStroke(input.border, `${where}.border`, "local", at);
    if (border !== undefined) out.border = border ? { color: border.color, width: border.width, dash: border.dash, ...(border.opacity !== undefined ? { opacity: border.opacity } : {}) } : null;
  }
  const headerRows = out.headerRows ?? 1;
  const rows: TableCellDef[][] = [];
  if (!Array.isArray(input.rows)) ctx.diag("VALUE_INVALID", `${where}.rows must be an array.`, at);
  else {
    for (let rowIndex = 0; rowIndex < input.rows.length; rowIndex++) {
      const row = input.rows[rowIndex];
      if (!Array.isArray(row)) {
        ctx.diag("VALUE_INVALID", `${where}.rows[${rowIndex}] must be an array.`, at);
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

function normalizeSeriesColor(ctx: AuthorThemeContext, value: unknown, where: string, at?: { pageId?: string; nodeId?: string }): string | undefined {
  return ctx.resolveColor(value, where, "local", at);
}

function normalizeChartSpec(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): ChartSpecDef | ChartExSpecDef | undefined {
  if (input.type === "treemap" || input.type === "sunburst") {
    reportUnknown(ctx, input, ["type", "nodes", "name", "title", "style", "showLegend", "legendPosition", "showDataLabels", "labelContent", "maxDepth"], where, at);
    if (!Array.isArray(input.nodes)) {
      ctx.diag("CHART_INVALID_DATA", `${where}.nodes must be an array.`, at);
      return undefined;
    }
    let counter = 0;
    const normalizeHierarchyNode = (node: unknown, nodeWhere: string): ChartExSpecDef["nodes"][number] | undefined => {
      if (!isRecord(node)) {
        ctx.diag("CHART_INVALID_DATA", `${nodeWhere} must be an object.`, at);
        return undefined;
      }
      reportUnknown(ctx, node, ["id", "name", "value", "color", "children"], nodeWhere, at);
      const id = typeof node.id === "string" && node.id ? node.id : `node-${counter++}`;
      if (typeof node.name !== "string") {
        ctx.diag("CHART_INVALID_DATA", `${nodeWhere}.name must be a string.`, at);
        return undefined;
      }
      const color = node.color === undefined ? undefined : normalizeSeriesColor(ctx, node.color, `${nodeWhere}.color`, at);
      return {
        id,
        name: node.name,
        ...(node.value !== undefined ? { value: node.value } : {}),
        ...(color ? { color } : {}),
        ...(Array.isArray(node.children) ? { children: node.children.map((child: unknown, index: number) => normalizeHierarchyNode(child, `${nodeWhere}.children[${index}]`)).filter((child): child is ChartExSpecDef["nodes"][number] => child !== undefined) } : {}),
      };
    };
    const nodes = input.nodes.map((node: unknown, index: number) => normalizeHierarchyNode(node, `${where}.nodes[${index}]`)).filter((node): node is ChartExSpecDef["nodes"][number] => node !== undefined);
    return {
      type: input.type,
      ...(typeof input.name === "string" ? { name: input.name } : {}),
      nodes: nodes as ChartExSpecDef["nodes"],
      ...(typeof input.title === "string" ? { title: input.title } : {}),
      ...(typeof input.showLegend === "boolean" ? { showLegend: input.showLegend } : {}),
      ...(typeof input.legendPosition === "string" ? { legendPosition: input.legendPosition as ChartExSpecDef["legendPosition"] } : {}),
      ...(typeof input.showDataLabels === "boolean" ? { showDataLabels: input.showDataLabels } : {}),
      ...(typeof input.labelContent === "string" ? { labelContent: input.labelContent as ChartExSpecDef["labelContent"] } : {}),
      ...(typeof input.maxDepth === "number" ? { maxDepth: input.maxDepth } : {}),
    };
  }

  const isXY = input.type === "scatter" || input.type === "bubble";
  const circular = input.type === "pie" || input.type === "doughnut";
  const allowed = ["type", "series", "title", "showLegend", "legendPosition", "showDataLabels", "style", "yAxis", "radarStyle", "opacity", ...(isXY ? [] : ["categories"]), ...(circular ? ["pointColors"] : [])];
  reportUnknown(ctx, input, allowed, where, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: native charts do not support whole-object opacity.`, at);
  if (!Array.isArray(input.series)) {
    ctx.diag("CHART_INVALID_DATA", `${where}.series must be an array.`, at);
    return undefined;
  }
  const categories = isXY ? [] : Array.isArray(input.categories) ? input.categories.map(String) : [];
  const pointColors = circular && Array.isArray(input.pointColors)
    ? input.pointColors.map((color: unknown, index: number) => normalizeSeriesColor(ctx, color, `${where}.pointColors[${index}]`, at)).filter((color: string | undefined): color is string => color !== undefined)
    : undefined;
  const series = input.series.map((item: unknown, index: number) => {
    if (!isRecord(item)) {
      ctx.diag("CHART_INVALID_DATA", `${where}.series[${index}] must be an object.`, at);
      return undefined;
    }
    reportUnknown(ctx, item, ["name", "values", "color", "type", "xValues", "sizeValues", "openValues", "highValues", "lowValues"], `${where}.series[${index}]`, at);
    if (typeof item.name !== "string" || !Array.isArray(item.values)) {
      ctx.diag("CHART_INVALID_DATA", `${where}.series[${index}] requires a name and values array.`, at);
      return undefined;
    }
    const color = item.color === undefined ? undefined : normalizeSeriesColor(ctx, item.color, `${where}.series[${index}].color`, at);
    return {
      name: item.name,
      values: item.values,
      ...(color ? { color } : {}),
      ...(item.type !== undefined ? { type: item.type } : {}),
      ...(Array.isArray(item.xValues) ? { xValues: item.xValues } : {}),
      ...(Array.isArray(item.sizeValues) ? { sizeValues: item.sizeValues } : {}),
      ...(Array.isArray(item.openValues) ? { openValues: item.openValues } : {}),
      ...(Array.isArray(item.highValues) ? { highValues: item.highValues } : {}),
      ...(Array.isArray(item.lowValues) ? { lowValues: item.lowValues } : {}),
    };
  }).filter(Boolean);
  return {
    type: input.type,
    ...(isXY ? {} : { categories }),
    ...(pointColors ? { pointColors } : {}),
    series: series as ChartSeriesDef[],
    ...(typeof input.title === "string" ? { title: input.title } : {}),
    ...(typeof input.showLegend === "boolean" ? { showLegend: input.showLegend } : {}),
    ...(typeof input.legendPosition === "string" ? { legendPosition: input.legendPosition as "top" | "bottom" | "right" } : {}),
    ...(typeof input.showDataLabels === "boolean" ? { showDataLabels: input.showDataLabels } : {}),
    ...(input.yAxis && isRecord(input.yAxis) ? { yAxis: input.yAxis as ChartYAxisDef } : {}),
    ...(typeof input.radarStyle === "string" ? { radarStyle: input.radarStyle as "standard" | "marker" | "filled" } : {}),
  };
}

function normalizeChart(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): ChartNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "spec", "id", "name", "animation", "opacity"], where, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: native charts do not support whole-object opacity.`, at);
  if (!isRecord(input.spec)) {
    ctx.diag("CHART_INVALID_DATA", `${where}.spec must be an object.`, at);
    return undefined;
  }
  const spec = normalizeChartSpec(ctx, input.spec, `${where}.spec`, at);
  if (!spec) return undefined;
  const out: Record<string, any> = { kind: "chart", spec };
  const frame = frameFromNode(ctx, input, where, at);
  if ((input.frame !== undefined || input.size !== undefined) && !frame) return undefined;
  if (frame) out.frame = frame;
  applyCommon(ctx, input, out, where, at);
  const style = ctx.resolveChartStyle(input.spec.style, `${where}.spec.style`, at);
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

function normalizeGroup(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): GroupNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "children", "id", "name", "animation", "opacity"], where, at);
  const out: Record<string, any> = { kind: "group" };
  applyCommon(ctx, input, out, where, at);
  out.children = normalizeChildren(ctx, input.children, `${where}.children`, at, "group");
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
    ctx.diag("GROUP_COORDINATE_INVALID", `${where}: group children must use non-negative local coordinates.`, at);
  }
  if (input.opacity !== undefined && out.children.some(containsNativeAlphaUnsupported)) {
    ctx.diag("OPACITY_UNSUPPORTED", `${where}: group opacity cannot be applied because the group contains a native table, chart, or equation.`, at);
  }
  return out as GroupNodeDef;
}

function normalizeContainer(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: { pageId?: string; nodeId?: string }): ContainerNodeDef | undefined {
  reportUnknown(ctx, input, ["kind", "frame", "size", "display", "flexDirection", "gap", "rowGap", "columnGap", "alignItems", "justifyContent", "gridTemplateColumns", "padding", "children", "id", "name", "animation", "opacity"], where, at);
  if (input.animation !== undefined) ctx.diag("MOTION_TARGET_UNSUPPORTED", `${where}: layout containers cannot be animation targets.`, at);
  if (input.opacity !== undefined) ctx.diag("OPACITY_UNSUPPORTED", `${where}: layout containers do not support opacity.`, at);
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
    const align = enumValue(ctx, input.alignItems, new Set(["flex-start", "flex-end", "center", "stretch", "start", "end"]), `${where}.alignItems`, at);
    if (align) out.alignItems = align;
  }
  if (input.justifyContent !== undefined) {
    const justify = enumValue(ctx, input.justifyContent, new Set(["flex-start", "flex-end", "center", "space-between", "space-around", "start", "end"]), `${where}.justifyContent`, at);
    if (justify) out.justifyContent = justify;
  }
  if (input.gridTemplateColumns !== undefined) {
    if (typeof input.gridTemplateColumns !== "string" || !/^repeat\(\s*\d+\s*,\s*minmax\(0\s*,\s*1fr\)\s*\)$/.test(input.gridTemplateColumns.trim())) {
      ctx.diag("VALUE_INVALID", `${where}.gridTemplateColumns currently supports "repeat(<count>, minmax(0, 1fr))".`, at);
    } else out.gridTemplateColumns = input.gridTemplateColumns;
  }
  if (input.padding !== undefined) {
    const padding = ctx.resolveInsets(input.padding, `${where}.padding`, "local", at);
    if (padding !== undefined) out.padding = padding;
  }
  out.children = normalizeChildren(ctx, input.children, `${where}.children`, at, "container");
  return out as ContainerNodeDef;
}

function normalizeNode(ctx: AuthorThemeContext, input: unknown, where: string, at: { pageId?: string; nodeId?: string } | undefined, context: PlacementContext): DocNode | undefined {
  const kind = kindOf(input);
  if (!isRecord(input) || !kind || !NODE_KINDS.has(kind)) {
    ctx.diag("DOC_INVALID", `${where} is not a supported authoring node.`, at);
    return undefined;
  }
  validateGeometryContext(ctx, input, context, where, at);
  const nodeAt = { ...(at ?? {}), nodeId: validateId(ctx, input.id, where, at) ?? at?.nodeId };
  switch (kind) {
    case "shape": return normalizeShape(ctx, input, where, nodeAt);
    case "picture": return normalizePicture(ctx, input, where, nodeAt);
    case "equation": return normalizeEquation(ctx, input, where, nodeAt);
    case "table": return normalizeTable(ctx, input, where, nodeAt);
    case "chart": return normalizeChart(ctx, input, where, nodeAt);
    case "group": return normalizeGroup(ctx, input, where, nodeAt);
    case "container": return normalizeContainer(ctx, input, where, nodeAt);
    default: return undefined;
  }
}

export function normalizeChildren(ctx: AuthorThemeContext, input: unknown, where: string, at: { pageId?: string; nodeId?: string } | undefined, context: PlacementContext): DocNode[] {
  if (input === undefined || input === null || input === false) return [];
  if (Array.isArray(input)) {
    const out: DocNode[] = [];
    for (let index = 0; index < input.length; index++) {
      out.push(...normalizeChildren(ctx, input[index], `${where}[${index}]`, at, context));
    }
    return out;
  }
  const node = normalizeNode(ctx, input, where, at, context);
  return node ? [node] : [];
}

export function normalizeBackground(ctx: AuthorThemeContext, input: unknown, where: string, at?: { pageId?: string; nodeId?: string }): BackgroundDef | undefined {
  if (input === undefined) return undefined;
  if (typeof input === "string" || (isRecord(input) && "$theme" in input)) {
    const color = ctx.resolveColor(input, where, "local", at);
    return color ? { layers: [{ kind: "solid", color }] } : undefined;
  }
  if (!isRecord(input)) {
    ctx.diag("VALUE_INVALID", `${where} must be a color, gradient, or background picture.`, at);
    return undefined;
  }
  if (typeof input.image === "string") {
    reportUnknown(ctx, input, ["image", "objectFit", "crop", "opacity"], where, at);
    const fit = input.objectFit === undefined ? "cover" : enumValue(ctx, input.objectFit, new Set(["cover", "contain"]), `${where}.objectFit`, at);
    if (!fit) return undefined;
    const crop = normalizeCrop(ctx, input.crop, `${where}.crop`, at);
    const opacity = validateOpacity(ctx, input.opacity, `${where}.opacity`, at);
    if (input.opacity !== undefined && opacity === undefined) return undefined;
    return { layers: [{ kind: "image", asset: input.image, fit: fit as "cover" | "contain", ...(crop ? { crop } : {}), ...(opacity !== undefined ? { opacity } : {}) }] };
  }
  const fill = ctx.normalizeFill(input, where, "local", at);
  if (fill === undefined || fill === null) return undefined;
  if (fill.kind === "solid") return { layers: [{ kind: "solid", color: fill.color, ...(fill.opacity !== undefined ? { opacity: fill.opacity } : {}) }] };
  if (fill.kind === "linearGradient") return { layers: [{ kind: "linearGradient", angle: fill.angle, stops: fill.stops.map((stop) => ({ ...stop })) }] };
  ctx.diag("VALUE_INVALID", `${where}: backgrounds support solid, linearGradient, or image fills only.`, at);
  return undefined;
}

