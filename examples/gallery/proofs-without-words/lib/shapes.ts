import { line, path, rect, type AnimationSpec, type AuthorChild, type ColorValue, type PathCommand, type StrokeValue } from "@faslide/sdk";

export type Point = readonly [number, number];

export function rectNode(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: ColorValue,
  options: { opacity?: number; stroke?: StrokeValue; animation?: AnimationSpec } = {},
): AuthorChild {
  return rect({
    id,
    frame: [x, y, width, height],
    style: { fill, stroke: options.stroke ?? "none" },
    ...(options.opacity === undefined ? {} : { opacity: options.opacity }),
    ...(options.animation ? { animation: options.animation } : {}),
  });
}

export function polyNode(
  id: string,
  points: readonly Point[],
  fill: ColorValue,
  options: { opacity?: number; stroke?: StrokeValue } = {},
): AuthorChild {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const width = Math.max(1, Math.max(...xs) - minX);
  const height = Math.max(1, Math.max(...ys) - minY);
  const commands: PathCommand[] = [
    ...points.map(([x, y], index) => ({ type: index === 0 ? "M" as const : "L" as const, x: x - minX, y: y - minY })),
    { type: "Z" },
  ];
  return path({
    id,
    frame: [minX, minY, width, height],
    viewBox: { width, height },
    commands,
    style: { fill, stroke: options.stroke ?? "none" },
    ...(options.opacity === undefined ? {} : { opacity: options.opacity }),
  });
}

export function triNode(
  id: string,
  a: Point,
  b: Point,
  c: Point,
  fill: ColorValue,
  options: { opacity?: number; stroke?: StrokeValue } = {},
): AuthorChild {
  return polyNode(id, [a, b, c], fill, options);
}

export function tickLine(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: ColorValue,
  width = 1.5,
): AuthorChild {
  return line({ id, from: [x1, y1], to: [x2, y2], style: { stroke: { color, width } } });
}
