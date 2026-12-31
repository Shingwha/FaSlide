import { evaluatePreset, type Rect } from "@faslide/contracts";
import { type GeometryDef } from "@faslide/ir";

function presetTextRect(geometry: Extract<GeometryDef, { kind: "preset" }>, frame: Rect) {
  return evaluatePreset(geometry.name, {
    width: frame.width,
    height: frame.height,
    ...(geometry.adjustments ? { adjustments: geometry.adjustments } : {}),
  }).textRect;
}

/** The native preset text rectangle, in pixels relative to the frame origin. */
export function shapeTextFrame(geometry: GeometryDef, frame: Rect): Rect {
  if (geometry.kind !== "preset") return frame;
  const rect = presetTextRect(geometry, frame);
  return {
    x: frame.x + rect.left,
    y: frame.y + rect.top,
    width: Math.max(0, rect.right - rect.left),
    height: Math.max(0, rect.bottom - rect.top),
  };
}

/** Grow the outer shape until its native text rectangle can contain the measured text. */
export function growShapeFrame(geometry: GeometryDef, frame: Rect, requiredHeight: number): Rect {
  if (geometry.kind !== "preset") return { ...frame, height: Math.max(frame.height, requiredHeight) };
  const rect = presetTextRect(geometry, frame);
  const ratio = Math.max(0.000001, (rect.bottom - rect.top) / frame.height);
  return { ...frame, height: Math.max(frame.height, requiredHeight / ratio) };
}
