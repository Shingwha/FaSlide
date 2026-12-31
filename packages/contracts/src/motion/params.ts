import type { HexColor } from "../values/color";
import type { MotionEdge, MotionGallery, MotionPathDef } from "./types";

/** Resolved parameters for every animation effect (defaults applied, colors resolved to hex). */
export interface MotionParams {
  appear: Record<string, never>;
  disappear: Record<string, never>;
  fade: { category: MotionGallery };
  flyIn: { from: MotionEdge };
  flyOut: { to: MotionEdge };
  floatIn: { from: MotionEdge };
  floatOut: { to: MotionEdge };
  split: { category: MotionGallery; orientation: "horizontal" | "vertical"; variant: "in" | "out" };
  wipe: { category: MotionGallery; from: MotionEdge };
  wheel: { category: MotionGallery; spokes: number };
  zoom: { category: MotionGallery };
  pulse: { scale: number };
  teeter: { degrees: number };
  spin: { degrees: number };
  growShrink: { scale: number };
  transparency: { transparency: number };
  fillColor: { color: HexColor };
  fontColor: { color: HexColor };
  blink: Record<string, never>;
  motionPath: { path: MotionPathDef; rotateAlongPath: boolean };
}

export type MotionEffectId = keyof MotionParams;

export type MotionParamSpec =
  | { kind: "enum"; values: readonly string[]; default: string }
  | {
      kind: "number";
      min: number;
      max: number;
      minExclusive?: boolean;
      maxExclusive?: boolean;
      /** Values rejected inside the range (e.g. 0 for spin, 1 for growShrink). */
      disallow?: readonly number[];
      default: number;
    }
  | { kind: "boolean"; default: boolean }
  | { kind: "color" }
  | { kind: "path" };

const GALLERY: MotionParamSpec = { kind: "enum", values: ["entrance", "exit"], default: "entrance" };
const edge = (fallback: MotionEdge): MotionParamSpec => ({ kind: "enum", values: ["top", "right", "bottom", "left"], default: fallback });

/** Parameter schema for every effect: drives validation and defaults. */
export const MOTION_PARAM_SPECS: { readonly [K in MotionEffectId]: Readonly<Record<string, MotionParamSpec>> } = {
  appear: {},
  disappear: {},
  fade: { category: GALLERY },
  flyIn: { from: edge("bottom") },
  flyOut: { to: edge("bottom") },
  floatIn: { from: edge("bottom") },
  floatOut: { to: edge("bottom") },
  split: {
    category: GALLERY,
    orientation: { kind: "enum", values: ["horizontal", "vertical"], default: "vertical" },
    variant: { kind: "enum", values: ["in", "out"], default: "in" },
  },
  wipe: { category: GALLERY, from: edge("bottom") },
  wheel: { category: GALLERY, spokes: { kind: "number", min: 1, max: 8, default: 1 } },
  zoom: { category: GALLERY },
  pulse: { scale: { kind: "number", min: 1, max: 4, minExclusive: true, default: 1.08 } },
  teeter: { degrees: { kind: "number", min: 0, max: 30, minExclusive: true, default: 4 } },
  spin: { degrees: { kind: "number", min: -3600, max: 3600, disallow: [0], default: 360 } },
  growShrink: { scale: { kind: "number", min: 0.01, max: 10, disallow: [1], default: 1.5 } },
  transparency: { transparency: { kind: "number", min: 0, max: 1, default: 0.5 } },
  fillColor: { color: { kind: "color" } },
  fontColor: { color: { kind: "color" } },
  blink: {},
  motionPath: { path: { kind: "path" }, rotateAlongPath: { kind: "boolean", default: false } },
};

export interface MotionParamContext {
  /** Resolve an authoring color value (theme reference or hex) to `#RRGGBB`. */
  resolveColor(field: string, value: unknown): HexColor | undefined;
  /** Expand an authoring path (preset or custom) into resolved segments. */
  resolvePath(field: string, value: unknown): MotionPathDef | undefined;
}

export interface MotionParamIssue {
  field: string;
  message: string;
}

export interface MotionParamResult {
  params: Record<string, unknown>;
  issues: MotionParamIssue[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numberIssue(effect: string, field: string, spec: Extract<MotionParamSpec, { kind: "number" }>): string {
  const low = spec.minExclusive ? "greater than" : "at least";
  const high = spec.maxExclusive ? "less than" : "at most";
  const disallow = spec.disallow?.length ? ` and not ${spec.disallow.join(" or ")}` : "";
  return `${effect}.${field} must be a finite number ${low} ${spec.min}, ${high} ${spec.max}${disallow}.`;
}

/**
 * Validate authoring parameters for one effect and fill in defaults.
 * Unknown fields, wrong types and out-of-range values are reported as issues; the effect
 * name itself is validated by the caller against `MOTION_EFFECT_IDS`.
 */
export function resolveMotionParams(effect: MotionEffectId, raw: unknown, context: MotionParamContext): MotionParamResult {
  const specs = MOTION_PARAM_SPECS[effect];
  const issues: MotionParamIssue[] = [];
  const params: Record<string, unknown> = {};
  const input = raw === undefined ? {} : raw;
  if (!isRecord(input)) {
    issues.push({ field: "", message: `${effect} parameters must be an object.` });
    return { params, issues };
  }
  for (const key of Object.keys(input)) {
    if (!(key in specs)) issues.push({ field: key, message: `Field "${key}" does not apply to ${effect}.` });
  }
  for (const [field, spec] of Object.entries(specs)) {
    const value = input[field];
    if (value === undefined) {
      if (spec.kind === "color") issues.push({ field, message: `${effect}.${field} is required.` });
      else if (spec.kind === "path") issues.push({ field, message: `${effect}.${field} is required.` });
      else params[field] = spec.default;
      continue;
    }
    switch (spec.kind) {
      case "enum":
        if (typeof value !== "string" || !spec.values.includes(value)) {
          issues.push({ field, message: `${effect}.${field} must be one of ${spec.values.join(" / ")}.` });
        } else params[field] = value;
        break;
      case "number":
        if (
          typeof value !== "number" ||
          !Number.isFinite(value) ||
          (spec.minExclusive ? value <= spec.min : value < spec.min) ||
          (spec.maxExclusive ? value >= spec.max : value > spec.max) ||
          (spec.disallow?.includes(value) ?? false)
        ) {
          issues.push({ field, message: numberIssue(effect, field, spec) });
        } else params[field] = value;
        break;
      case "boolean":
        if (typeof value !== "boolean") issues.push({ field, message: `${effect}.${field} must be a boolean.` });
        else params[field] = value;
        break;
      case "color": {
        const color = context.resolveColor(field, value);
        if (color !== undefined) params[field] = color;
        break;
      }
      case "path": {
        const path = context.resolvePath(field, value);
        if (path !== undefined) params[field] = path;
        break;
      }
    }
  }
  return { params, issues };
}
