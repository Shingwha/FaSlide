import {
  PRESET_SHAPES,
  type PresetAdjustmentName,
  type PresetGuideFormula,
  type PresetShapeName,
} from "./preset-shapes.generated";

export type { PresetAdjustmentName } from "./preset-shapes.generated";

export type PresetAdjustmentValues<N extends PresetShapeName> = Partial<Record<PresetAdjustmentName<N>, number>>;

export interface PresetTextRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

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
  return (angle60000 / 60000) * (Math.PI / 180);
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
    case "atan2": return Math.atan2(y, x) * (180 / Math.PI) * 60000;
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

function applyGuides(guides: readonly PresetGuideFormula[], g: Record<string, number>): void {
  for (const [name, op, args] of guides) g[name] = evalFormula(op, args, g);
}

/** Normalize an authored adjustment into the integer guide value written to OOXML. */
function normalizeAdjustmentValue(value: number): number {
  const rounded = Math.round(value);
  return Object.is(rounded, -0) ? 0 : rounded;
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
    const raw = Object.prototype.hasOwnProperty.call(adjustments, key)
      ? adjustments[key]!
      : def.adjustmentDefaults[key]!;
    resolved[key] = normalizeAdjustmentValue(raw);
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
  applyGuides(def.guides, g);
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
