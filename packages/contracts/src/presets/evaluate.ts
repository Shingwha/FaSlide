import type { PathCommand } from "../geometry/path";
import { PRESET_SHAPES, type PresetAdjustmentName, type PresetShapeDef, type PresetShapeName, type PresetPathCommand } from "./data.generated";

export type PresetAdjustmentValues<N extends PresetShapeName> = Partial<Record<PresetAdjustmentName<N>, number>>;
export type PresetAdjustments = Readonly<Record<string, number>>;

export type PresetPathRole = "main" | "shade" | "detail";

export interface EvaluatedPresetPath {
  /** main: primary fill outline; shade: lighten/darken face; detail: stroke-only detail. */
  role: PresetPathRole;
  /** Original OOXML shading token for shade paths ("lighten" | "darken" | "lightenLess" | "darkenLess"). */
  shade: string | null;
  stroke: boolean;
  /** Shape-local pixel commands (arcTo resolved to cubic Beziers). */
  commands: PathCommand[];
}

/** Text rectangle in shape-local pixels (relative to the frame origin). */
export interface PresetTextRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PresetConnectionSite {
  index: number;
  /** Normalized position inside the shape frame (0..1). */
  x: number;
  y: number;
  /** Connection direction in 60000ths of a degree. */
  angle: number;
}

export interface EvaluatedPreset {
  name: PresetShapeName;
  width: number;
  height: number;
  textRect: PresetTextRect;
  connectionSites: PresetConnectionSite[];
  paths: EvaluatedPresetPath[];
}

export interface PresetEvaluationOptions {
  width: number;
  height: number;
  adjustments?: PresetAdjustments;
}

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

const round = (value: number) => Math.round(value * 100) / 100;

function buildCommands(
  cmds: readonly PresetPathCommand[],
  g: Record<string, number>,
  viewBox: readonly [number, number] | null,
  w: number,
  h: number,
): PathCommand[] {
  const sx = viewBox ? w / viewBox[0] : 1;
  const sy = viewBox ? h / viewBox[1] : 1;
  const px = (value: string | number | undefined) => round(ref(g, value ?? 0) * sx);
  const py = (value: string | number | undefined) => round(ref(g, value ?? 0) * sy);
  const out: PathCommand[] = [];
  let cx = 0;
  let cy = 0;
  for (const cmd of cmds) {
    switch (cmd[0]) {
      case "M":
      case "L": {
        cx = px(cmd[1]);
        cy = py(cmd[2]);
        out.push({ type: cmd[0], x: cx, y: cy });
        break;
      }
      case "C": {
        for (let i = 1; i + 5 < cmd.length; i += 6) {
          const c1x = px(cmd[i]);
          const c1y = py(cmd[i + 1]);
          const c2x = px(cmd[i + 2]);
          const c2y = py(cmd[i + 3]);
          cx = px(cmd[i + 4]);
          cy = py(cmd[i + 5]);
          out.push({ type: "C", c1x, c1y, c2x, c2y, x: cx, y: cy });
        }
        break;
      }
      case "Q": {
        for (let i = 1; i + 3 < cmd.length; i += 4) {
          const qx = px(cmd[i]);
          const qy = py(cmd[i + 1]);
          cx = px(cmd[i + 2]);
          cy = py(cmd[i + 3]);
          out.push({ type: "Q", cx: qx, cy: qy, x: cx, y: cy });
        }
        break;
      }
      case "A": {
        // arcTo wR hR stAng swAng: the current point is the arc start; resolve into cubic Beziers.
        const rx = Math.abs(px(cmd[1]));
        const ry = Math.abs(py(cmd[2]));
        const start = ref(g, cmd[3] ?? 0);
        const sweep = ref(g, cmd[4] ?? 0);
        const centerX = cx - rx * Math.cos(rad(start));
        const centerY = cy - ry * Math.sin(rad(start));
        const segments = Math.max(1, Math.ceil(Math.abs(sweep) / 5400000));
        const delta = sweep / segments;
        const alpha = (4 / 3) * Math.tan(rad(delta) / 4);
        let angle = start;
        for (let segment = 0; segment < segments; segment++) {
          const next = angle + delta;
          const c1x = round(centerX + rx * Math.cos(rad(angle)) - alpha * rx * Math.sin(rad(angle)));
          const c1y = round(centerY + ry * Math.sin(rad(angle)) + alpha * ry * Math.cos(rad(angle)));
          const c2x = round(centerX + rx * Math.cos(rad(next)) + alpha * rx * Math.sin(rad(next)));
          const c2y = round(centerY + ry * Math.sin(rad(next)) - alpha * ry * Math.cos(rad(next)));
          cx = round(centerX + rx * Math.cos(rad(next)));
          cy = round(centerY + ry * Math.sin(rad(next)));
          out.push({ type: "C", c1x, c1y, c2x, c2y, x: cx, y: cy });
          angle = next;
        }
        break;
      }
      case "Z":
        out.push({ type: "Z" });
        break;
    }
  }
  return out;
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

/**
 * Evaluate a preset shape once at its real frame size: guides, text rectangle, connection sites,
 * and structured path commands. Every consumer (layout, connectors, scene-web, boolean) shares this.
 */
export function evaluatePreset(name: PresetShapeName, options: PresetEvaluationOptions): EvaluatedPreset {
  const def = PRESET_SHAPES[name];
  if (!def) throw new Error(`Unknown preset shape: ${name}`);
  const width = Math.abs(options.width) > 1e-9 ? options.width : 1;
  const height = Math.abs(options.height) > 1e-9 ? options.height : 1;
  const g = guideSet(def, width, height, options.adjustments);

  const textValue = (key: string): number => {
    const value = ref(g, key);
    if (!Number.isFinite(value)) throw new Error(`Invalid textRect.${key} for preset shape ${name}`);
    return round(value);
  };
  const textRect: PresetTextRect = {
    left: textValue(def.textRectFormula.left),
    top: textValue(def.textRectFormula.top),
    right: textValue(def.textRectFormula.right),
    bottom: textValue(def.textRectFormula.bottom),
  };

  const connectionSites: PresetConnectionSite[] = def.connectionSites.map(([angle, x, y], index) => ({
    index,
    x: ref(g, x) / width,
    y: ref(g, y) / height,
    angle: ref(g, angle),
  }));

  const paths: EvaluatedPresetPath[] = [];
  for (const [fill, stroke, viewBox, cmds] of def.paths) {
    const role: PresetPathRole = fill === null ? "main" : fill === "none" ? "detail" : "shade";
    const commands = buildCommands(cmds, g, viewBox, width, height);
    if (!commands.length) continue;
    paths.push({ role, shade: role === "shade" ? (fill as string) : null, stroke, commands });
  }

  return { name, width, height, textRect, connectionSites, paths };
}
