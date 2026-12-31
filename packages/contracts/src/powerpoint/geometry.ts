/** 几何 → PowerPoint 原生预设语义（textRect、预设名）。 */
import type { PresetShapeName } from "../presets/data.generated";
import { evaluatePreset, type PresetTextRect } from "../presets/evaluate";

export interface PresetGeometryLike {
  kind: string;
  name?: string;
  adjustments?: Readonly<Record<string, number>>;
  radius?: number;
}

export interface ResolvedPresetGeometry {
  name: PresetShapeName;
  adjustments?: Readonly<Record<string, number>>;
}

/**
 * Map an IR geometry onto the native OOXML preset it serializes as.
 * rect / ellipse / roundRect are presets too: PowerPoint uses their preset text rectangles.
 */
export function presetGeometryOf(
  geometry: PresetGeometryLike,
  frame: { width: number; height: number },
): ResolvedPresetGeometry | null {
  if (geometry.kind === "rect") return { name: "rect" };
  if (geometry.kind === "ellipse") return { name: "ellipse" };
  if (geometry.kind === "roundRect") {
    const minSide = Math.min(frame.width, frame.height);
    const radius = typeof geometry.radius === "number" ? geometry.radius : 0;
    const clamped = minSide > 0 ? Math.max(0, Math.min(radius, minSide / 2)) : 0;
    return { name: "roundRect", adjustments: { adj: minSide > 0 ? Math.round((clamped / minSide) * 100000) : 0 } };
  }
  if (geometry.kind === "preset" && typeof geometry.name === "string") {
    return { name: geometry.name as PresetShapeName, ...(geometry.adjustments ? { adjustments: geometry.adjustments } : {}) };
  }
  return null;
}

/** Native preset text rectangle in frame-local px; null when the geometry has no preset text rect. */
export function presetTextRect(geometry: PresetGeometryLike, frame: { width: number; height: number }): PresetTextRect | null {
  const preset = presetGeometryOf(geometry, frame);
  if (!preset) return null;
  return evaluatePreset(preset.name, {
    width: frame.width,
    height: frame.height,
    ...(preset.adjustments ? { adjustments: preset.adjustments } : {}),
  }).textRect;
}
