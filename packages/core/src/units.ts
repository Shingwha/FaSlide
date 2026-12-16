/** Canonical unit helpers. All layout values are logical CSS pixels at 96 DPI. */

export const EMU_PER_PX = 9525;
export const DEFAULT_PAGE_WIDTH = 1280;
export const DEFAULT_PAGE_HEIGHT = 720;

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Crop {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Round to the logical pixel grid. Use for coordinates and authored dimensions. */
export function px(value: number): number {
  return Math.round(value);
}

/** Convert typographic points to logical pixels (1 pt = 96/72 px). */
export function pt(value: number): number {
  return (value * 96) / 72;
}

/** OOXML drawing units (English Metric Units). */
export function emuFromPx(value: number): number {
  return Math.round(value * EMU_PER_PX);
}

/** OOXML font size is hundredths of a point. 1 logical px = 0.75 pt = 75 centipoints. */
export function centipointsFromPx(value: number): number {
  return Math.round(value * 75);
}

export function rect(x: number, y: number, width: number, height: number): Rect {
  return { x, y, width, height };
}

export function boxToRect(value: [number, number, number, number] | Rect): Rect {
  return Array.isArray(value)
    ? { x: value[0], y: value[1], width: value[2], height: value[3] }
    : { ...value };
}

export function normalizeInsets(value?: number | Partial<Insets> | null): Insets {
  if (value == null) return { top: 0, right: 0, bottom: 0, left: 0 };
  if (typeof value === "number") return { top: value, right: value, bottom: value, left: value };
  return {
    top: value.top ?? value.left ?? value.right ?? value.bottom ?? 0,
    right: value.right ?? value.top ?? value.bottom ?? value.left ?? 0,
    bottom: value.bottom ?? value.top ?? value.left ?? value.right ?? 0,
    left: value.left ?? value.right ?? value.top ?? value.bottom ?? 0,
  };
}

export function round(value: number, digits = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
