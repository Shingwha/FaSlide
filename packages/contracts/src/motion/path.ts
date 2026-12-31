import type { Size } from "../units";
import type { MotionDirection, MotionPathDef, MotionPathSegment, MotionPoint } from "./types";

/** Maximum number of straight / cubic segments in one custom path. */
export const MOTION_MAX_PATH_SEGMENTS = 32;
/** Path coordinates may travel up to this many slide widths / heights from the layout position. */
export const MOTION_PATH_SLIDE_LIMIT = 4;

const DIRECTION_VECTORS: Record<MotionDirection, MotionPoint> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/** Bezier constant for approximating a 90 degree circular arc with one cubic segment. */
const ARC_KAPPA = 0.5522847498307936;

export type MotionPathResult = { path: MotionPathDef } | { error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isDirection(value: unknown): value is MotionDirection {
  return value === "up" || value === "right" || value === "down" || value === "left";
}

function rejectUnknown(raw: Record<string, unknown>, allowed: readonly string[], label: string): string | undefined {
  for (const key of Object.keys(raw)) {
    if (!allowed.includes(key)) return `${label} contains unknown field "${key}".`;
  }
  return undefined;
}

function parsePoint(raw: unknown, label: string, limitX: number, limitY: number): MotionPoint | string {
  if (!isRecord(raw)) return `${label} must be a coordinate object { x, y }.`;
  const unknown = rejectUnknown(raw, ["x", "y"], label);
  if (unknown) return unknown;
  if (!isFiniteNumber(raw.x) || Math.abs(raw.x) > limitX || !isFiniteNumber(raw.y) || Math.abs(raw.y) > limitY) {
    return `${label}.x and ${label}.y must be finite pixel offsets within ±${limitX}px horizontally and ±${limitY}px vertically.`;
  }
  return { x: raw.x, y: raw.y };
}

function parseCustomPath(raw: Record<string, unknown>, limitX: number, limitY: number): MotionPathResult {
  const unknown = rejectUnknown(raw, ["type", "origin", "segments"], "path");
  if (unknown) return { error: unknown };
  let origin: MotionPoint = { x: 0, y: 0 };
  if (raw.origin !== undefined) {
    const parsed = parsePoint(raw.origin, "path.origin", limitX, limitY);
    if (typeof parsed === "string") return { error: parsed };
    origin = parsed;
  }
  if (!Array.isArray(raw.segments) || raw.segments.length === 0) {
    return { error: "path.segments must be a non-empty array of L (line) or C (cubic Bezier) segments." };
  }
  if (raw.segments.length > MOTION_MAX_PATH_SEGMENTS) {
    return { error: `path.segments allows at most ${MOTION_MAX_PATH_SEGMENTS} segments (received ${raw.segments.length}).` };
  }
  const segments: MotionPathSegment[] = [];
  for (let index = 0; index < raw.segments.length; index++) {
    const segment: unknown = raw.segments[index];
    const label = `path.segments[${index}]`;
    if (!isRecord(segment)) return { error: `${label} must be an object.` };
    if (segment.type === "L") {
      const extra = rejectUnknown(segment, ["type", "x", "y"], `${label} (L)`);
      if (extra) return { error: extra };
      if (!isFiniteNumber(segment.x) || Math.abs(segment.x) > limitX || !isFiniteNumber(segment.y) || Math.abs(segment.y) > limitY) {
        return { error: `${label}.x and ${label}.y must be finite pixel offsets within ±${limitX}px horizontally and ±${limitY}px vertically.` };
      }
      segments.push({ type: "L", x: segment.x, y: segment.y });
    } else if (segment.type === "C") {
      const extra = rejectUnknown(segment, ["type", "c1x", "c1y", "c2x", "c2y", "x", "y"], `${label} (C)`);
      if (extra) return { error: extra };
      for (const key of ["c1x", "c1y", "c2x", "c2y", "x", "y"] as const) {
        const limit = key.endsWith("x") ? limitX : limitY;
        if (!isFiniteNumber(segment[key]) || Math.abs(segment[key]) > limit) {
          return { error: `${label}.${key} must be a finite pixel offset within ±${limit}px.` };
        }
      }
      segments.push({
        type: "C",
        c1x: segment.c1x as number,
        c1y: segment.c1y as number,
        c2x: segment.c2x as number,
        c2y: segment.c2y as number,
        x: segment.x as number,
        y: segment.y as number,
      });
    } else {
      return { error: `${label}.type must be "L" (straight line) or "C" (cubic Bezier).` };
    }
  }
  return { path: { origin, segments } };
}

function parseDistance(raw: Record<string, unknown>, axis: "x" | "y" | "both", limitX: number, limitY: number): number | string {
  if (!isFiniteNumber(raw.distance) || raw.distance <= 0) return "path.distance must be a positive finite number.";
  const limit = axis === "x" ? limitX : axis === "y" ? limitY : Math.max(limitX, limitY);
  if (raw.distance > limit) return `path.distance must be at most ${limit}.`;
  return raw.distance;
}

function withinBounds(point: MotionPoint, limitX: number, limitY: number): boolean {
  return Math.abs(point.x) <= limitX && Math.abs(point.y) <= limitY;
}

function linePath(raw: Record<string, unknown>, limitX: number, limitY: number): MotionPathResult {
  const unknown = rejectUnknown(raw, ["type", "direction", "distance"], "line path");
  if (unknown) return { error: unknown };
  if (!isDirection(raw.direction)) return { error: "line path direction must be one of up / right / down / left." };
  const axis = raw.direction === "up" || raw.direction === "down" ? "y" : "x";
  const distance = parseDistance(raw, axis, limitX, limitY);
  if (typeof distance === "string") return { error: distance };
  const vector = DIRECTION_VECTORS[raw.direction];
  return { path: { origin: { x: 0, y: 0 }, segments: [{ type: "L", x: vector.x * distance, y: vector.y * distance }] } };
}

function arcPath(raw: Record<string, unknown>, limitX: number, limitY: number): MotionPathResult {
  const unknown = rejectUnknown(raw, ["type", "width", "height", "direction"], "arc path");
  if (unknown) return { error: unknown };
  if (!isFiniteNumber(raw.width) || raw.width <= 0 || raw.width > limitX) {
    return { error: `arc path width must be a positive finite number at most ${limitX}.` };
  }
  if (!isFiniteNumber(raw.height) || raw.height <= 0 || raw.height > limitY) {
    return { error: `arc path height must be a positive finite number at most ${limitY}.` };
  }
  const direction = raw.direction ?? "clockwise";
  if (direction !== "clockwise" && direction !== "counterclockwise") {
    return { error: 'arc path direction must be "clockwise" or "counterclockwise".' };
  }
  const w = raw.width;
  const h = direction === "clockwise" ? -raw.height : raw.height;
  const k = ARC_KAPPA;
  return {
    path: {
      origin: { x: 0, y: 0 },
      segments: [
        { type: "C", c1x: 0, c1y: h * k, c2x: w / 2 - (w / 2) * k, c2y: h, x: w / 2, y: h },
        { type: "C", c1x: w / 2 + (w / 2) * k, c1y: h, c2x: w, c2y: h * k, x: w, y: 0 },
      ],
    },
  };
}

function turnPath(raw: Record<string, unknown>, limitX: number, limitY: number): MotionPathResult {
  const unknown = rejectUnknown(raw, ["type", "direction", "turn", "distance"], "turn path");
  if (unknown) return { error: unknown };
  if (!isDirection(raw.direction)) return { error: "turn path direction must be one of up / right / down / left." };
  const turn = raw.turn ?? "right";
  if (turn !== "left" && turn !== "right") return { error: 'turn path turn must be "left" or "right".' };
  const distance = parseDistance(raw, "both", limitX, limitY);
  if (typeof distance === "string") return { error: distance };
  const first = DIRECTION_VECTORS[raw.direction];
  const second = turn === "right" ? { x: -first.y, y: first.x } : { x: first.y, y: -first.x };
  const corner: MotionPoint = { x: first.x * distance, y: first.y * distance };
  const end: MotionPoint = { x: corner.x + second.x * distance, y: corner.y + second.y * distance };
  if (!withinBounds(corner, limitX, limitY) || !withinBounds(end, limitX, limitY)) {
    return { error: `turn path distance must keep both legs within ±${limitX}px horizontally and ±${limitY}px vertically.` };
  }
  return {
    path: {
      origin: { x: 0, y: 0 },
      segments: [
        { type: "L", x: corner.x, y: corner.y },
        { type: "L", x: end.x, y: end.y },
      ],
    },
  };
}

/** Collapse floating-point noise such as -0 or 1e-16 so resolved paths stay deterministic. */
function clean(value: number): number {
  return Math.abs(value) < 1e-9 ? 0 : value;
}

/** Approximate a circular arc from angle `start` (radians) sweeping `sweep` (radians) with cubic segments. */
function circularSegments(center: MotionPoint, radius: number, start: number, sweep: number): MotionPathSegment[] {
  const pieces = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2)));
  const step = sweep / pieces;
  const k = (4 / 3) * Math.tan(step / 4);
  const segments: MotionPathSegment[] = [];
  let angle = start;
  let from = { x: clean(center.x + radius * Math.cos(angle)), y: clean(center.y + radius * Math.sin(angle)) };
  for (let index = 0; index < pieces; index++) {
    const next = angle + step;
    const to = { x: clean(center.x + radius * Math.cos(next)), y: clean(center.y + radius * Math.sin(next)) };
    segments.push({
      type: "C",
      c1x: from.x - k * radius * Math.sin(angle),
      c1y: from.y + k * radius * Math.cos(angle),
      c2x: to.x + k * radius * Math.sin(next),
      c2y: to.y - k * radius * Math.cos(next),
      x: to.x,
      y: to.y,
    });
    angle = next;
    from = to;
  }
  return segments;
}

function circlePath(raw: Record<string, unknown>, limitX: number, limitY: number): MotionPathResult {
  const unknown = rejectUnknown(raw, ["type", "radius", "startAngle", "sweep"], "circle path");
  if (unknown) return { error: unknown };
  const maxRadius = Math.min(limitX, limitY);
  if (!isFiniteNumber(raw.radius) || raw.radius <= 0 || raw.radius > maxRadius) {
    return { error: `circle path radius must be a positive finite number at most ${maxRadius}.` };
  }
  const startAngle = raw.startAngle ?? 0;
  const sweep = raw.sweep ?? 360;
  if (!isFiniteNumber(startAngle) || Math.abs(startAngle) > 3600) {
    return { error: "circle path startAngle must be a finite number of degrees within ±3600." };
  }
  if (!isFiniteNumber(sweep) || sweep === 0 || Math.abs(sweep) > 360) {
    return { error: "circle path sweep must be a non-zero finite number of degrees within ±360." };
  }
  const start = (startAngle * Math.PI) / 180;
  const center: MotionPoint = { x: -raw.radius * Math.cos(start), y: -raw.radius * Math.sin(start) };
  return { path: { origin: { x: 0, y: 0 }, segments: circularSegments(center, raw.radius, start, (sweep * Math.PI) / 180) } };
}

/** Validate and expand authoring `motionPath.path` into resolved L/C segments in slide pixels. */
export function resolveMotionPathInput(raw: unknown, slideSize: Size): MotionPathResult {
  const limitX = slideSize.width * MOTION_PATH_SLIDE_LIMIT;
  const limitY = slideSize.height * MOTION_PATH_SLIDE_LIMIT;
  if (!isRecord(raw)) return { error: "path must be an object with a type." };
  switch (raw.type) {
    case "custom":
      return parseCustomPath(raw, limitX, limitY);
    case "line":
      return linePath(raw, limitX, limitY);
    case "arc":
      return arcPath(raw, limitX, limitY);
    case "turn":
      return turnPath(raw, limitX, limitY);
    case "circle":
      return circlePath(raw, limitX, limitY);
    default:
      return { error: `Unknown path type ${JSON.stringify(raw.type)}; use custom, line, arc, turn, or circle.` };
  }
}
