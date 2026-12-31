import type { ShapeStyleLike } from "./theme";
import type { PathCommand, Rect, Size } from "./primitives";
import type { Shape } from "./authoring";

export type BooleanOperation = "union" | "subtract" | "intersect" | "combine";

export interface BooleanInput {
  op: BooleanOperation;
  /** Shapes to combine; subtract removes every later shape from the first one. */
  shapes: readonly Shape[];
  style?: ShapeStyleLike;
  id?: string;
  name?: string;
  opacity?: number;
}

interface Point {
  x: number;
  y: number;
}

type Ring = Point[];

interface Edge {
  a: Point;
  b: Point;
}

interface Segment {
  a: Point;
  b: Point;
}

const FLATTEN_TOLERANCE = 0.2;
const SAMPLE_EPSILON = 0.05;
const MIN_SEGMENT = 1e-4;

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function distanceToLine(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-12) return Math.hypot(point.x - a.x, point.y - a.y);
  return Math.abs((point.x - a.x) * dy - (point.y - a.y) * dx) / length;
}

function flattenQuad(p0: Point, p1: Point, p2: Point, out: Ring, depth = 0): void {
  if (depth >= 12 || distanceToLine(p1, p0, p2) <= FLATTEN_TOLERANCE) {
    out.push(p2);
    return;
  }
  const m01 = midpoint(p0, p1);
  const m12 = midpoint(p1, p2);
  const m = midpoint(m01, m12);
  flattenQuad(p0, m01, m, out, depth + 1);
  flattenQuad(m, m12, p2, out, depth + 1);
}

function flattenCubic(p0: Point, p1: Point, p2: Point, p3: Point, out: Ring, depth = 0): void {
  const flat = Math.max(distanceToLine(p1, p0, p3), distanceToLine(p2, p0, p3));
  if (depth >= 12 || flat <= FLATTEN_TOLERANCE) {
    out.push(p3);
    return;
  }
  const p01 = midpoint(p0, p1);
  const p12 = midpoint(p1, p2);
  const p23 = midpoint(p2, p3);
  const p012 = midpoint(p01, p12);
  const p123 = midpoint(p12, p23);
  const p0123 = midpoint(p012, p123);
  flattenCubic(p0, p01, p012, p0123, out, depth + 1);
  flattenCubic(p0123, p123, p23, p3, out, depth + 1);
}

function arcRing(cx: number, cy: number, rx: number, ry: number, steps = 64): Ring {
  const ring: Ring = [];
  for (let index = 0; index < steps; index++) {
    const angle = (index / steps) * Math.PI * 2;
    ring.push({ x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) });
  }
  return ring;
}

function roundRectRing(rect: Rect, radius: number): Ring {
  const r = Math.max(0, Math.min(radius, rect.width / 2, rect.height / 2));
  if (r <= 0) {
    return [
      { x: rect.left, y: rect.top },
      { x: rect.left + rect.width, y: rect.top },
      { x: rect.left + rect.width, y: rect.top + rect.height },
      { x: rect.left, y: rect.top + rect.height },
    ];
  }
  const steps = 8;
  const corners: Array<{ cx: number; cy: number; start: number }> = [
    { cx: rect.left + rect.width - r, cy: rect.top + r, start: -Math.PI / 2 },
    { cx: rect.left + rect.width - r, cy: rect.top + rect.height - r, start: 0 },
    { cx: rect.left + r, cy: rect.top + rect.height - r, start: Math.PI / 2 },
    { cx: rect.left + r, cy: rect.top + r, start: Math.PI },
  ];
  const ring: Ring = [];
  for (const corner of corners) {
    for (let step = 0; step <= steps; step++) {
      const angle = corner.start + (step / steps) * (Math.PI / 2);
      ring.push({ x: corner.cx + r * Math.cos(angle), y: corner.cy + r * Math.sin(angle) });
    }
  }
  return ring;
}

function pathRings(commands: readonly PathCommand[], viewBox: Size, frame: Rect): Ring[] {
  const sx = frame.width / viewBox.width;
  const sy = frame.height / viewBox.height;
  const toPoint = (x: number, y: number): Point => ({ x: frame.left + x * sx, y: frame.top + y * sy });
  const rings: Ring[] = [];
  let current: Ring = [];
  let cursor: Point = { x: 0, y: 0 };
  const flush = (): void => {
    if (current.length >= 3) rings.push(current);
    current = [];
  };
  for (const command of commands) {
    switch (command.type) {
      case "M":
        flush();
        cursor = toPoint(command.x, command.y);
        current.push(cursor);
        break;
      case "L":
        cursor = toPoint(command.x, command.y);
        current.push(cursor);
        break;
      case "Q": {
        const end = toPoint(command.x, command.y);
        flattenQuad(cursor, toPoint(command.cx, command.cy), end, current);
        cursor = end;
        break;
      }
      case "C": {
        const end = toPoint(command.x, command.y);
        flattenCubic(cursor, toPoint(command.c1x, command.c1y), toPoint(command.c2x, command.c2y), end, current);
        cursor = end;
        break;
      }
      case "Z":
        flush();
        break;
    }
  }
  flush();
  return rings;
}

function shapeToRings(shape: Shape): Ring[] {
  const frame = shape.frame;
  if (!frame) throw new TypeError("boolean() requires every shape to have an explicit frame.");
  const geometry = shape.geometry;
  switch (geometry.kind) {
    case "rect":
      return [roundRectRing(frame, 0)];
    case "roundRect": {
      const style = shape.style;
      const radius = style && typeof style === "object" && !("$theme" in style) && typeof style.borderRadius === "number" ? style.borderRadius : 12;
      return [roundRectRing(frame, radius)];
    }
    case "ellipse":
      return [arcRing(frame.left + frame.width / 2, frame.top + frame.height / 2, frame.width / 2, frame.height / 2)];
    case "path":
      return pathRings(geometry.commands, geometry.viewBox, frame);
    default:
      throw new TypeError(`boolean() supports rect, roundRect, ellipse, and path shapes; got ${geometry.kind}.`);
  }
}

function pointInRings(rings: readonly Ring[], point: Point): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i]!;
      const b = ring[j]!;
      if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
  }
  return inside;
}

function resultInside(op: BooleanOperation, operands: readonly Ring[][], point: Point): boolean {
  const inside = operands.map((rings) => pointInRings(rings, point));
  switch (op) {
    case "union":
      return inside.some(Boolean);
    case "intersect":
      return inside.every(Boolean);
    case "subtract":
      return inside[0]! && !inside.slice(1).some(Boolean);
    case "combine":
      return inside.filter(Boolean).length % 2 === 1;
  }
}

function splitAtIntersections(edges: Edge[], operandOf: number[]): Map<number, number[]> {
  const params = new Map<number, number[]>();
  const add = (edgeIndex: number, value: number): void => {
    const list = params.get(edgeIndex);
    if (list) list.push(value);
    else params.set(edgeIndex, [value]);
  };
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i]!;
    const adx = a.b.x - a.a.x;
    const ady = a.b.y - a.a.y;
    for (let j = i + 1; j < edges.length; j++) {
      if (operandOf[i] === operandOf[j]) continue;
      const b = edges[j]!;
      const bdx = b.b.x - b.a.x;
      const bdy = b.b.y - b.a.y;
      const denominator = adx * bdy - ady * bdx;
      if (Math.abs(denominator) < 1e-12) continue;
      const dx = b.a.x - a.a.x;
      const dy = b.a.y - a.a.y;
      const t = (dx * bdy - dy * bdx) / denominator;
      const u = (dx * ady - dy * adx) / denominator;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      add(i, t);
      add(j, u);
    }
  }
  return params;
}

function segmentKey(segment: Segment): string {
  const round = (value: number) => Math.round(value * 100) / 100;
  return `${round(segment.a.x)},${round(segment.a.y)}>${round(segment.b.x)},${round(segment.b.y)}`;
}

function stitch(segments: Segment[]): Ring[] {
  const remaining = new Set(segments);
  const loops: Ring[] = [];
  const findNext = (point: Point): Segment | undefined => {
    let best: Segment | undefined;
    let bestDistance = SAMPLE_EPSILON;
    for (const segment of remaining) {
      const distance = Math.hypot(segment.a.x - point.x, segment.a.y - point.y);
      if (distance <= bestDistance) {
        best = segment;
        bestDistance = distance;
      }
    }
    return best;
  };
  while (remaining.size > 0) {
    let current: Segment | undefined = remaining.values().next().value;
    const ring: Ring = [];
    while (current) {
      remaining.delete(current);
      ring.push(current.a);
      current = findNext(current.b);
    }
    if (ring.length >= 3) loops.push(ring);
  }
  return loops;
}

function simplifyRing(ring: Ring): Ring {
  if (ring.length < 4) return ring;
  const out: Ring = [];
  for (let index = 0; index < ring.length; index++) {
    const previous = ring[(index - 1 + ring.length) % ring.length]!;
    const point = ring[index]!;
    const next = ring[(index + 1) % ring.length]!;
    const cross = (point.x - previous.x) * (next.y - point.y) - (point.y - previous.y) * (next.x - point.x);
    if (Math.abs(cross) > 1e-6) out.push(point);
  }
  return out.length >= 3 ? out : ring;
}

/** Combine shapes with polygon boolean operations and return one editable path shape. */
export function boolean(input: BooleanInput): Shape {
  const { op, shapes } = input;
  if (shapes.length < 2) throw new TypeError("boolean() requires at least two shapes.");
  const operands = shapes.map(shapeToRings);
  const edges: Edge[] = [];
  const operandOf: number[] = [];
  operands.forEach((rings, operandIndex) => {
    for (const ring of rings) {
      for (let index = 0; index < ring.length; index++) {
        const a = ring[index]!;
        const b = ring[(index + 1) % ring.length]!;
        if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-9) continue;
        edges.push({ a, b });
        operandOf.push(operandIndex);
      }
    }
  });
  const splits = splitAtIntersections(edges, operandOf);
  const kept = new Map<string, Segment>();
  for (let edgeIndex = 0; edgeIndex < edges.length; edgeIndex++) {
    const edge = edges[edgeIndex]!;
    const cuts = [0, ...(splits.get(edgeIndex) ?? []), 1].sort((left, right) => left - right);
    for (let cutIndex = 0; cutIndex < cuts.length - 1; cutIndex++) {
      const t0 = cuts[cutIndex]!;
      const t1 = cuts[cutIndex + 1]!;
      if (t1 - t0 < 1e-9) continue;
      const a = { x: edge.a.x + (edge.b.x - edge.a.x) * t0, y: edge.a.y + (edge.b.y - edge.a.y) * t0 };
      const b = { x: edge.a.x + (edge.b.x - edge.a.x) * t1, y: edge.a.y + (edge.b.y - edge.a.y) * t1 };
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length < MIN_SEGMENT) continue;
      const nx = -(b.y - a.y) / length;
      const ny = (b.x - a.x) / length;
      const epsilon = Math.min(SAMPLE_EPSILON, length * 0.25);
      const mid = midpoint(a, b);
      const insideLeft = resultInside(op, operands, { x: mid.x + nx * epsilon, y: mid.y + ny * epsilon });
      const insideRight = resultInside(op, operands, { x: mid.x - nx * epsilon, y: mid.y - ny * epsilon });
      if (insideLeft === insideRight) continue;
      const segment: Segment = insideLeft ? { a, b } : { a: b, b: a };
      kept.set(segmentKey(segment), segment);
    }
  }
  const rings = stitch([...kept.values()]).map(simplifyRing);
  if (rings.length === 0) throw new Error("boolean() produced an empty shape.");
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const point of ring) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
  }
  const round = (value: number) => Math.round(value * 100) / 100;
  const width = round(maxX - minX);
  const height = round(maxY - minY);
  if (!(width > 0) || !(height > 0)) throw new Error("boolean() produced an empty shape.");
  const commands: PathCommand[] = [];
  for (const ring of rings) {
    ring.forEach((point, index) => {
      const x = round(point.x - minX);
      const y = round(point.y - minY);
      commands.push(index === 0 ? { type: "M", x, y } : { type: "L", x, y });
    });
    commands.push({ type: "Z" });
  }
  const style = input.style ?? shapes[0]!.style;
  return {
    kind: "shape",
    ...(input.id !== undefined ? { id: input.id } : {}),
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.opacity !== undefined ? { opacity: input.opacity } : {}),
    frame: { left: round(minX), top: round(minY), width, height },
    geometry: { kind: "path", viewBox: { width, height }, commands },
    ...(style !== undefined ? { style } : {}),
  };
}
