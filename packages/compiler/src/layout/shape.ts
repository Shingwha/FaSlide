import { resolvePresetTextRect, type Rect } from "@faslide/contracts";
import { type GeometryDef } from "@faslide/ir";


/** The native preset text rectangle, converted from OOXML guide space to pixels. */
export function shapeTextFrame(geometry: GeometryDef, frame: Rect): Rect {
  if (geometry.kind !== "preset") return frame;
  const rect = resolvePresetTextRect(geometry.name, geometry.adjustments);
  return {
    x: frame.x + (frame.width * rect.left) / 100000,
    y: frame.y + (frame.height * rect.top) / 100000,
    width: Math.max(0, (frame.width * (rect.right - rect.left)) / 100000),
    height: Math.max(0, (frame.height * (rect.bottom - rect.top)) / 100000),
  };
}

/** Grow the outer shape until its native text rectangle can contain the measured text. */
export function growShapeFrame(geometry: GeometryDef, frame: Rect, requiredHeight: number): Rect {
  const rect = geometry.kind === "preset" ? resolvePresetTextRect(geometry.name, geometry.adjustments) : null;
  const ratio = rect ? Math.max(0.000001, (rect.bottom - rect.top) / 100000) : 1;
  return { ...frame, height: Math.max(frame.height, requiredHeight / ratio) };
}
