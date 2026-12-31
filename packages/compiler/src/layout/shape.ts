import { presetTextRect, type Rect } from "@faslide/contracts";
import { type GeometryDef } from "@faslide/ir";

/** The native preset text rectangle, in frame pixels (rect / ellipse / roundRect / preset). */
export function shapeTextFrame(geometry: GeometryDef, frame: Rect): Rect {
  const rect = presetTextRect(geometry, { width: frame.width, height: frame.height });
  if (!rect) return frame;
  return {
    x: frame.x + rect.left,
    y: frame.y + rect.top,
    width: Math.max(0, rect.right - rect.left),
    height: Math.max(0, rect.bottom - rect.top),
  };
}

/** Grow the outer shape until its native text rectangle can contain the measured text. */
export function growShapeFrame(geometry: GeometryDef, frame: Rect, requiredHeight: number): Rect {
  const rect = presetTextRect(geometry, { width: frame.width, height: frame.height });
  if (!rect) return { ...frame, height: Math.max(frame.height, requiredHeight) };
  const ratio = Math.max(0.000001, (rect.bottom - rect.top) / frame.height);
  return { ...frame, height: Math.max(frame.height, requiredHeight / ratio) };
}
