import { flattenCubic, flattenQuad, type PathPoint, type Ring } from "../geometry/path";
import { PRESET_SHAPES, type PresetAdjustmentName, type PresetShapeDef, type PresetShapeName, type PresetPathCommand } from "./data.generated";

export type PresetAdjustmentValues<N extends PresetShapeName> = Partial<Record<PresetAdjustmentName<N>, number>>;

export interface PresetTextRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface PresetShapePath {
  d: string;
  fill: string | null;
  stroke: boolean;
}

export interface PresetConnectionSite {
  index: number;
  /** Normalized position inside the shape frame (0..1). */
  x: number;
  y: number;
  /** Connection direction in 60000ths of a degree. */
  angle: number;
}

export type PresetAdjustments = Readonly<Record<string, number>>;

/** Angle unit: 60000 = 1°. */
const DEG = 60000;

function baseGuides(w: number, h: number): Record<string, number> {
  const g: Record<string, number> = { l: 0, t: 0, r: w, b: h, w, h, hc: w / 2, vc: h / 2 };
  for (const n of [2, 3, 4, 5, 6, 8, 10, 12, 32]) {
    g[`wd${n}`] = w / n;
    g[`hd${n}`] = h / n;
  }
  g.ls = Math.max(w, h);
  g.ss = Math.min(w, h);
  for (const n of [2, 4, 6, 8, 16, 32]) g[`ssd${n}`] = g.ss / n;
  g.cd2 = 10800000;
  g.cd4 = 5400000;
  g.cd8 = 2700000;
  g._3cd4 = 16200000;
  g._3cd8 = 8100000;
  g._5cd8 = 13500000;
  g._7cd8 = 18900000;
  return g;
}

function ref(g: Record<string, number>, name: string | number): number {
  if (typeof name === "number") return name;
  const value = g[name];
  if (typeof value === "number") return value;
  const angle = /^(\d+)cd(\d+)$/.exec(name);
  if (angle) return (Number(angle[1]) * 21600000) / Number(angle[2]);
  const numeric = Number(name);
  return Number.isFinite(numeric) ? numeric : 0;
}

function rad(angle60000: number): number {
  return (angle60000 / DEG) * (Math.PI / 180);
}

function evalFormula(op: string, args: readonly (string | number)[], g: Record<string, number>): number {
  const x = ref(g, args[0] ?? 0);
  const y = args[1] == null ? 0 : ref(g, args[1]);
  const z = args[2] == null ? 0 : ref(g, args[2]);
  switch (op) {
    case "val": return x;
    case "*/": return (x * y) / z;
    case "+-": return x + y - z;
    case "+/": return (x + y) / z;
    case "?:": return x > 0 ? y : z;
    case "abs": return Math.abs(x);
    case "at2":
    case "atan2": return Math.atan2(y, x) * (180 / Math.PI) * DEG;
    case "cat2": return x * Math.cos(Math.atan2(z, y));
    case "cos": return x * Math.cos(rad(y));
    case "max": return Math.max(x, y);
    case "min": return Math.min(x, y);
    case "mod": return Math.sqrt(x * x + y * y + z * z);
    case "pin": return y < x ? x : y > z ? z : y;
    case "sat2": return x * Math.sin(Math.atan2(z, y));
    case "sin": return x * Math.sin(rad(y));
    case "sqrt": return Math.sqrt(x);
    case "tan": return x * Math.tan(rad(y));
    default: throw new Error(`Unsupported preset guide formula: ${op}`);
  }
}

function guideSet(def: PresetShapeDef, w: number, h: number, adjustments?: PresetAdjustments): Record<string, number> {
  const g = baseGuides(w, h);
  for (let index = 0; index < def.adjustmentNames.length; index++) {
    const name = def.adjustmentNames[index]!;
    const authored = adjustments?.[name];
    g[name] = typeof authored === "number" ? authored : def.adjustmentDefaults[name] ?? 0;
  }
  for (const [name, op, args] of def.guides) g[name] = evalFormula(op, args, g);
  return g;
}

/**
 * Resolve authored preset adjustments into the complete, canonical guide set.
 * Returns undefined when no adjustments were authored so writers can keep an empty avLst.
 */
export function resolvePresetAdjustments(
  name: PresetShapeName,
  adjustments?: Readonly<Record<string, number>>,
): Readonly<Record<string, number>> | undefined {
  if (!adjustments) return undefined;
  const entries = Object.entries(adjustments);
  if (entries.length === 0) return undefined;
  const def = PRESET_SHAPES[name];
  for (const [key, value] of entries) {
    if (!Object.prototype.hasOwnProperty.call(def.adjustmentDefaults, key)) {
      throw new Error(`Unknown adjustment ${key} for preset shape ${name}`);
    }
    if (!Number.isFinite(value)) {
      throw new Error(`Adjustment ${key} for preset shape ${name} must be finite`);
    }
  }
  const resolved: Record<string, number> = {};
  for (const key of def.adjustmentNames) {
    const raw = Object.prototype.hasOwnProperty.call(adjustments, key) ? adjustments[key]! : def.adjustmentDefaults[key]!;
    const rounded = Math.round(raw);
    resolved[key] = Object.is(rounded, -0) ? 0 : rounded;
  }
  return resolved;
}

/** Resolve the native text rectangle after applying official defaults and explicit overrides. */
export function resolvePresetTextRect(
  name: PresetShapeName,
  adjustments?: Readonly<Record<string, number>>,
): PresetTextRect {
  const def = PRESET_SHAPES[name];
  const g = baseGuides(100000, 100000);
  const resolved = resolvePresetAdjustments(name, adjustments);
  for (const [key, value] of Object.entries(resolved ?? def.adjustmentDefaults)) g[key] = value;
  for (const [guideName, op, args] of def.guides) g[guideName] = evalFormula(op, args, g);
  const value = (key: string): number => {
    const result = ref(g, key);
    if (!Number.isFinite(result)) throw new Error(`Invalid textRect.${key} for preset shape ${name}`);
    return Math.round(result);
  };
  return {
    left: value(def.textRectFormula.left),
    top: value(def.textRectFormula.top),
    right: value(def.textRectFormula.right),
    bottom: value(def.textRectFormula.bottom),
  };
}

function buildPathD(
  cmds: readonly PresetPathCommand[],
  g: Record<string, number>,
  viewBox: readonly [number, number] | null,
  w: number,
  h: number,
): string {
  const sx = viewBox ? w / viewBox[0] : 1;
  const sy = viewBox ? h / viewBox[1] : 1;
  const px = (value: string | number | undefined) => Math.round(ref(g, value ?? 0) * sx * 100) / 100;
  const py = (value: string | number | undefined) => Math.round(ref(g, value ?? 0) * sy * 100) / 100;
  let d = "";
  let cx = 0;
  let cy = 0;
  for (const cmd of cmds) {
    switch (cmd[0]) {
      case "M":
      case "L": {
        cx = px(cmd[1]);
        cy = py(cmd[2]);
        d += `${cmd[0]}${cx},${cy}`;
        break;
      }
      case "C": {
        const pts: string[] = [];
        for (let i = 1; i < cmd.length; i += 2) pts.push(`${px(cmd[i])},${py(cmd[i + 1])}`);
        const last = pts[pts.length - 1]!.split(",");
        cx = Number(last[0]);
        cy = Number(last[1]);
        d += `C${pts.join(" ")}`;
        break;
      }
      case "Q": {
        const pts: string[] = [];
        for (let i = 1; i < cmd.length; i += 2) pts.push(`${px(cmd[i])},${py(cmd[i + 1])}`);
        const last = pts[pts.length - 1]!.split(",");
        cx = Number(last[0]);
        cy = Number(last[1]);
        d += `Q${pts.join(" ")}`;
        break;
      }
      case "A": {
        // arcTo wR hR stAng swAng: the current point is the arc start.
        const wR = Math.abs(px(cmd[1]));
        const hR = Math.abs(py(cmd[2]));
        const st = ref(g, cmd[3] ?? 0);
        const sw = ref(g, cmd[4] ?? 0);
        const centerX = cx - wR * Math.cos(rad(st));
        const centerY = cy - hR * Math.sin(rad(st));
        const end = st + sw;
        const ex = centerX + wR * Math.cos(rad(end));
        const ey = centerY + hR * Math.sin(rad(end));
        const largeArc = Math.abs(sw) > 10800000 ? 1 : 0;
        const sweep = sw >= 0 ? 1 : 0;
        cx = Math.round(ex * 100) / 100;
        cy = Math.round(ey * 100) / 100;
        d += `A${Math.round(wR * 100) / 100},${Math.round(hR * 100) / 100} 0 ${largeArc} ${sweep} ${cx},${cy}`;
        break;
      }
      case "Z":
        d += "Z";
        break;
    }
  }
  return d;
}

/**
 * Shape -> list of SVG path data strings (coordinates relative to 0,0 - w,h).
 * fill is the shape fill colour ('none' means no fill); lighten/darken shading faces are
 * coloured by the caller; stroke says whether the path takes part in the stroke.
 */
export function shapePaths(
  name: PresetShapeName,
  w: number,
  h: number,
  adjustments?: PresetAdjustments,
): PresetShapePath[] | null {
  const def = PRESET_SHAPES[name];
  if (!def) return null;
  const g = guideSet(def, w, h, adjustments);
  const out: PresetShapePath[] = [];
  for (const [fill, stroke, viewBox, cmds] of def.paths) {
    const d = buildPathD(cmds, g, viewBox, w, h);
    if (d) out.push({ d, fill, stroke });
  }
  return out;
}

/** Resolve the native connection sites of a preset at its effective adjustments. */
export function resolveConnectionSites(name: PresetShapeName, adjustments?: PresetAdjustments): PresetConnectionSite[] {
  const def = PRESET_SHAPES[name];
  if (!def || def.connectionSites.length === 0) return [];
  const g = guideSet(def, 1, 1, adjustments);
  return def.connectionSites.map(([angle, x, y], index) => ({
    index,
    x: ref(g, x),
    y: ref(g, y),
    angle: ref(g, angle),
  }));
}

/**
 * Flatten a preset's main outline (fill === null paths) into polygon rings in pixel coordinates.
 * Used by boolean operations; curves and arcs are sampled at the shared flatten tolerance.
 */
export function presetRings(name: PresetShapeName, w: number, h: number, adjustments?: PresetAdjustments): Ring[] {
  const def = PRESET_SHAPES[name];
  if (!def) return [];
  const g = guideSet(def, w, h, adjustments);
  const rings: Ring[] = [];
  for (const [fill, , viewBox, cmds] of def.paths) {
    if (fill !== null) continue;
    const sx = viewBox ? w / viewBox[0] : 1;
    const sy = viewBox ? h / viewBox[1] : 1;
    const x = (value: string | number | undefined) => ref(g, value ?? 0) * sx;
    const y = (value: string | number | undefined) => ref(g, value ?? 0) * sy;
    let current: Ring = [];
    let cursor: PathPoint = { x: 0, y: 0 };
    const flush = (): void => {
      if (current.length >= 3) rings.push(current);
      current = [];
    };
    for (const cmd of cmds) {
      switch (cmd[0]) {
        case "M":
          flush();
          cursor = { x: x(cmd[1]), y: y(cmd[2]) };
          current.push(cursor);
          break;
        case "L":
          cursor = { x: x(cmd[1]), y: y(cmd[2]) };
          current.push(cursor);
          break;
        case "C": {
          const end = { x: x(cmd[5]), y: y(cmd[6]) };
          flattenCubic(cursor, { x: x(cmd[1]), y: y(cmd[2]) }, { x: x(cmd[3]), y: y(cmd[4]) }, end, current);
          cursor = end;
          break;
        }
        case "Q": {
          const end = { x: x(cmd[3]), y: y(cmd[4]) };
          flattenQuad(cursor, { x: x(cmd[1]), y: y(cmd[2]) }, end, current);
          cursor = end;
          break;
        }
        case "A": {
          const wR = Math.abs(x(cmd[1]));
          const hR = Math.abs(y(cmd[2]));
          const st = ref(g, cmd[3] ?? 0);
          const sw = ref(g, cmd[4] ?? 0);
          const centerX = cursor.x - wR * Math.cos(rad(st));
          const centerY = cursor.y - hR * Math.sin(rad(st));
          const steps = Math.max(4, Math.ceil((Math.abs(sw) / 5400000) * 16));
          for (let step = 1; step <= steps; step++) {
            const angle = st + (sw * step) / steps;
            const point = { x: centerX + wR * Math.cos(rad(angle)), y: centerY + hR * Math.sin(rad(angle)) };
            current.push(point);
            cursor = point;
          }
          break;
        }
        case "Z":
          flush();
          break;
      }
    }
    flush();
  }
  return rings;
}
