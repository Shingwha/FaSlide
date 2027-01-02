import type { StyleLocation } from "../context";
import {
  isPresetShapeName,
  PRESET_SHAPES,
  resolvePresetAdjustments,
  type ArrowType,
  type ConnectorRouting,
  type ConnectorSide,
  type Rect,
} from "@faslide/contracts";
import type { ConnectorAnchorDef, GeometryDef, PathCommand } from "@faslide/ir";
import type { AuthorThemeContext } from "../theme";
import { ARROW_VALUES, enumValue, isFiniteNumber, isRecord, reportUnknown } from "./common";

export interface NormalizedGeometry {
  geometry: GeometryDef;
  /** Present for geometry whose frame is derived from its own data (lines). */
  frame?: Rect;
}

export type ConnectorAnchorNormalized = ConnectorAnchorDef;

function normalizePoint(ctx: AuthorThemeContext, input: unknown, where: string, at?: StyleLocation): { x: number; y: number } | undefined {
  let x: unknown;
  let y: unknown;
  if (Array.isArray(input) && input.length === 2) {
    [x, y] = input;
  } else if (isRecord(input)) {
    reportUnknown(ctx, input, ["x", "y"], where, at);
    x = input.x;
    y = input.y;
  } else {
    ctx.diag("VALUE_INVALID", `${where} must be a point [x, y] or { x, y }.`, at, where, { received: input });
    return undefined;
  }
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
    ctx.diag("VALUE_INVALID", `${where} requires finite x and y.`, at, where, { received: input });
    return undefined;
  }
  return { x, y };
}

function arrowValue(ctx: AuthorThemeContext, input: Record<string, any>, where: string, key: "startArrow" | "endArrow", at?: StyleLocation): ArrowType | undefined {
  const value = input[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !ARROW_VALUES.has(value)) {
    ctx.diag("VALUE_INVALID", `${where}.${key} is not a supported arrow type.`, at, `${where}.${key}`, { received: value, expected: "none | triangle | stealth | diamond | oval" });
    return undefined;
  }
  return value as ArrowType;
}

export function normalizeConnectorAnchor(ctx: AuthorThemeContext, input: unknown, where: string, at?: StyleLocation): ConnectorAnchorNormalized | undefined {
  if (Array.isArray(input) && input.length === 2) {
    const x = input[0];
    const y = input[1];
    if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
      ctx.diag("VALUE_INVALID", `${where} requires finite x and y.`, at, where, { received: input });
      return undefined;
    }
    return { x, y };
  }
  if (!isRecord(input)) {
    ctx.diag("VALUE_INVALID", `${where} must be an anchor point [x, y], { x, y } or { node, side? }.`, at, where, { received: input });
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
        ctx.diag("VALUE_INVALID", `${where}.site must be a non-negative integer.`, at, `${where}.site`, { received: input.site });
        return undefined;
      }
      out.site = input.site;
    }
    return out;
  }
  const point = normalizePoint(ctx, input, where, at);
  return point;
}

function normalizePathCommands(ctx: AuthorThemeContext, input: unknown, where: string, at?: StyleLocation): PathCommand[] | undefined {
  if (!Array.isArray(input)) {
    ctx.diag("VALUE_INVALID", `${where}.commands must be an array.`, at, `${where}.commands`, { received: input });
    return undefined;
  }
  const commands: PathCommand[] = [];
  for (let index = 0; index < input.length; index++) {
    const command = input[index];
    const commandWhere = `${where}.commands[${index}]`;
    if (!isRecord(command)) {
      ctx.diag("VALUE_INVALID", `${commandWhere} must be an object.`, at, commandWhere, { received: command });
      return undefined;
    }
    if (command.type === "Z") {
      reportUnknown(ctx, command, ["type"], commandWhere, at);
      commands.push({ type: "Z" });
    } else if (command.type === "M" || command.type === "L") {
      reportUnknown(ctx, command, ["type", "x", "y"], commandWhere, at);
      if (!isFiniteNumber(command.x) || !isFiniteNumber(command.y)) {
        ctx.diag("VALUE_INVALID", `${commandWhere} requires finite x and y.`, at, commandWhere, { received: command });
        return undefined;
      }
      commands.push({ type: command.type, x: command.x, y: command.y });
    } else if (command.type === "Q") {
      reportUnknown(ctx, command, ["type", "cx", "cy", "x", "y"], commandWhere, at);
      if (![command.cx, command.cy, command.x, command.y].every(isFiniteNumber)) {
        ctx.diag("VALUE_INVALID", `${commandWhere} requires finite control and end points.`, at, commandWhere, { received: command });
        return undefined;
      }
      commands.push({ type: "Q", cx: command.cx, cy: command.cy, x: command.x, y: command.y });
    } else if (command.type === "C") {
      reportUnknown(ctx, command, ["type", "c1x", "c1y", "c2x", "c2y", "x", "y"], commandWhere, at);
      if (![command.c1x, command.c1y, command.c2x, command.c2y, command.x, command.y].every(isFiniteNumber)) {
        ctx.diag("VALUE_INVALID", `${commandWhere} requires finite control and end points.`, at, commandWhere, { received: command });
        return undefined;
      }
      commands.push({ type: "C", c1x: command.c1x, c1y: command.c1y, c2x: command.c2x, c2y: command.c2y, x: command.x, y: command.y });
    } else {
      ctx.diag("VALUE_INVALID", `${commandWhere}.type is not supported.`, at, `${commandWhere}.type`, { received: command.type, expected: '"M" | "L" | "Q" | "C" | "Z"' });
      return undefined;
    }
  }
  return commands;
}

export function normalizeGeometry(ctx: AuthorThemeContext, input: unknown, where: string, at?: StyleLocation): NormalizedGeometry | undefined {
  if (!isRecord(input) || typeof input.kind !== "string") {
    ctx.diag("VALUE_INVALID", `${where} must be a geometry object.`, at, where, { received: input });
    return undefined;
  }
  switch (input.kind) {
    case "rect":
      reportUnknown(ctx, input, ["kind"], where, at);
      return { geometry: { kind: "rect" } };
    case "ellipse":
      reportUnknown(ctx, input, ["kind"], where, at);
      return { geometry: { kind: "ellipse" } };
    case "roundRect":
      reportUnknown(ctx, input, ["kind"], where, at);
      return { geometry: { kind: "roundRect", radius: 12 } };
    case "preset": {
      reportUnknown(ctx, input, ["kind", "name", "adjustments"], where, at);
      if (!isPresetShapeName(input.name)) {
        ctx.diag("VALUE_INVALID", `${where}.name is not a known preset shape.`, at, `${where}.name`, { received: input.name });
        return undefined;
      }
      if (input.adjustments !== undefined && !isRecord(input.adjustments)) {
        ctx.diag("VALUE_INVALID", `${where}.adjustments must be an object.`, at, `${where}.adjustments`, { received: input.adjustments });
        return undefined;
      }
      let invalidAdjustment = false;
      const authoredAdjustments: Record<string, number> = {};
      if (input.adjustments) {
        const definition = PRESET_SHAPES[input.name];
        for (const [key, value] of Object.entries(input.adjustments)) {
          if (!Object.prototype.hasOwnProperty.call(definition.adjustmentDefaults, key)) {
            ctx.diag("DOC_INVALID", `${where}.adjustments.${key} is not valid for preset ${input.name}.`, at, `${where}.adjustments.${key}`, { received: value });
            invalidAdjustment = true;
            continue;
          }
          if (!isFiniteNumber(value)) {
            ctx.diag("VALUE_INVALID", `${where}.adjustments.${key} must be finite.`, at, `${where}.adjustments.${key}`, { received: value });
            invalidAdjustment = true;
            continue;
          }
          authoredAdjustments[key] = value;
        }
      }
      const adjustments = invalidAdjustment ? undefined : resolvePresetAdjustments(input.name, authoredAdjustments);
      return { geometry: { kind: "preset", name: input.name, ...(adjustments ? { adjustments } : {}) } };
    }
    case "path": {
      reportUnknown(ctx, input, ["kind", "viewBox", "commands"], where, at);
      if (!isRecord(input.viewBox) || !isFiniteNumber(input.viewBox.width) || !isFiniteNumber(input.viewBox.height) || input.viewBox.width <= 0 || input.viewBox.height <= 0) {
        ctx.diag("VALUE_INVALID", `${where}.viewBox must have positive finite width and height.`, at, `${where}.viewBox`, { received: input.viewBox });
        return undefined;
      }
      const commands = normalizePathCommands(ctx, input.commands, where, at);
      if (!commands) return undefined;
      return { geometry: { kind: "path", viewBox: { width: input.viewBox.width, height: input.viewBox.height }, commands } };
    }
    case "line": {
      reportUnknown(ctx, input, ["kind", "from", "to", "startArrow", "endArrow"], where, at);
      const a = normalizePoint(ctx, input.from, `${where}.from`, at);
      const b = normalizePoint(ctx, input.to, `${where}.to`, at);
      if (!a || !b) return undefined;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (dx === 0 && dy === 0) {
        ctx.diag("VALUE_INVALID", `${where}: a line needs two distinct points.`, at, where, { received: { from: a, to: b } });
        return undefined;
      }
      const startArrow = arrowValue(ctx, input, where, "startArrow", at);
      const endArrow = arrowValue(ctx, input, where, "endArrow", at);
      const frame: Rect = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(dx), height: Math.abs(dy) };
      return {
        geometry: {
          kind: "line",
          ...(dx < 0 ? { flipH: true } : {}),
          ...(dy < 0 ? { flipV: true } : {}),
          ...(startArrow ? { startArrow } : {}),
          ...(endArrow ? { endArrow } : {}),
        },
        frame,
      };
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
      const startArrow = arrowValue(ctx, input, where, "startArrow", at);
      const endArrow = arrowValue(ctx, input, where, "endArrow", at);
      return {
        geometry: {
          kind: "connector",
          routing: routing as ConnectorRouting,
          from,
          to,
          ...(startArrow ? { startArrow } : {}),
          ...(endArrow ? { endArrow } : {}),
        },
      };
    }
    default:
      ctx.diag("VALUE_INVALID", `${where}.kind is not supported.`, at, `${where}.kind`, { received: input.kind, expected: "rect | roundRect | ellipse | preset | path | line | connector | boolean" });
      return undefined;
  }
}
