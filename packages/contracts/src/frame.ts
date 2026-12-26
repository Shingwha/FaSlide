import type { Rect } from "./units";

/** Frame validation rule: boxes need positive extents; straight lines may collapse one axis. */
export type FrameRule = "box" | "line";

/** Frame rule derived from a geometry kind. Only straight lines may have a zero extent on one axis. */
export function frameRuleForGeometry(geometryKind: string): FrameRule {
  return geometryKind === "line" ? "line" : "box";
}

/** Validate a frame against a rule. A line frame must keep at least one positive extent. */
export function isValidFrame(frame: Rect | undefined, rule: FrameRule = "box"): frame is Rect {
  if (!frame) return false;
  if (![frame.x, frame.y, frame.width, frame.height].every(Number.isFinite)) return false;
  if (frame.width < 0 || frame.height < 0) return false;
  return rule === "line" ? frame.width > 0 || frame.height > 0 : frame.width > 0 && frame.height > 0;
}
