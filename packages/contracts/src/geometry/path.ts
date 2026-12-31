/** Shared path primitives and flattening helpers. */

export type PathCommand =
  | { type: "M" | "L"; x: number; y: number }
  | { type: "Q"; cx: number; cy: number; x: number; y: number }
  | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  | { type: "Z" };

export interface PathPoint {
  x: number;
  y: number;
}

export type Ring = PathPoint[];

export const FLATTEN_TOLERANCE = 0.2;

export function midpoint(a: PathPoint, b: PathPoint): PathPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function distanceToLine(point: PathPoint, a: PathPoint, b: PathPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-12) return Math.hypot(point.x - a.x, point.y - a.y);
  return Math.abs((point.x - a.x) * dy - (point.y - a.y) * dx) / length;
}

export function flattenQuad(p0: PathPoint, p1: PathPoint, p2: PathPoint, out: Ring, depth = 0): void {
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

export function flattenCubic(p0: PathPoint, p1: PathPoint, p2: PathPoint, p3: PathPoint, out: Ring, depth = 0): void {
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

/** Unscaled SVG path data for logical scene coordinates. */
export function pathCommandsToD(commands: readonly PathCommand[]): string {
  let d = "";
  for (const cmd of commands) {
    switch (cmd.type) {
      case "M":
        d += `M${cmd.x} ${cmd.y} `;
        break;
      case "L":
        d += `L${cmd.x} ${cmd.y} `;
        break;
      case "Q":
        d += `Q${cmd.cx} ${cmd.cy} ${cmd.x} ${cmd.y} `;
        break;
      case "C":
        d += `C${cmd.c1x} ${cmd.c1y} ${cmd.c2x} ${cmd.c2y} ${cmd.x} ${cmd.y} `;
        break;
      case "Z":
        d += "Z ";
        break;
    }
  }
  return d.trim();
}

/** Scaled SVG path data (used by picture clips and viewBox-scaled paths). */
export function scaledPathCommandsToD(commands: readonly PathCommand[], sx: number, sy: number): string {
  const n = (value: number) => Math.round(value * 1000) / 1000;
  let d = "";
  for (const cmd of commands) {
    switch (cmd.type) {
      case "M":
        d += `M${n(cmd.x * sx)} ${n(cmd.y * sy)} `;
        break;
      case "L":
        d += `L${n(cmd.x * sx)} ${n(cmd.y * sy)} `;
        break;
      case "Q":
        d += `Q${n(cmd.cx * sx)} ${n(cmd.cy * sy)} ${n(cmd.x * sx)} ${n(cmd.y * sy)} `;
        break;
      case "C":
        d += `C${n(cmd.c1x * sx)} ${n(cmd.c1y * sy)} ${n(cmd.c2x * sx)} ${n(cmd.c2y * sy)} ${n(cmd.x * sx)} ${n(cmd.y * sy)} `;
        break;
      case "Z":
        d += "Z ";
        break;
    }
  }
  return d.trim();
}

/** Flatten path commands into polygon rings, optionally mapping each point (for example into frame space). */
export function flattenCommands(commands: readonly PathCommand[], map: (point: PathPoint) => PathPoint = (point) => point): Ring[] {
  const rings: Ring[] = [];
  let current: Ring = [];
  let cursor: PathPoint = { x: 0, y: 0 };
  const flush = (): void => {
    if (current.length >= 3) rings.push(current);
    current = [];
  };
  for (const command of commands) {
    switch (command.type) {
      case "M":
        flush();
        cursor = map({ x: command.x, y: command.y });
        current.push(cursor);
        break;
      case "L":
        cursor = map({ x: command.x, y: command.y });
        current.push(cursor);
        break;
      case "Q": {
        const end = map({ x: command.x, y: command.y });
        flattenQuad(cursor, map({ x: command.cx, y: command.cy }), end, current);
        cursor = end;
        break;
      }
      case "C": {
        const end = map({ x: command.x, y: command.y });
        flattenCubic(cursor, map({ x: command.c1x, y: command.c1y }), map({ x: command.c2x, y: command.c2y }), end, current);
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
