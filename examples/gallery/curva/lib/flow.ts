import type { Point } from "@faslide/sdk";
import { createRng, insideRect, type RectBounds } from "./math";

export const FLOW = { a: 0.008, b: 0.007, c: 0.6, d: 0.011, e: 0.004, phase: 0.5 } as const;

function velocity(x: number, y: number): Point {
  const { a, b, c, d, e, phase } = FLOW;
  return {
    x: -b * Math.sin(a * x + phase) * Math.sin(b * y) + c * d * Math.cos(d * y - e * x),
    y: -a * Math.cos(a * x + phase) * Math.cos(b * y) + c * e * Math.cos(d * y - e * x),
  };
}

function unitVelocity(x: number, y: number): Point {
  const v = velocity(x, y);
  const length = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / length, y: v.y / length };
}

function integrate(start: Point, rect: RectBounds, direction: 1 | -1, step: number, maxSteps: number): Point[] {
  const points: Point[] = [start];
  let point = start;
  for (let index = 0; index < maxSteps; index++) {
    const k1 = unitVelocity(point.x, point.y);
    const k2 = unitVelocity(point.x + direction * step * k1.x * 0.5, point.y + direction * step * k1.y * 0.5);
    const k3 = unitVelocity(point.x + direction * step * k2.x * 0.5, point.y + direction * step * k2.y * 0.5);
    const k4 = unitVelocity(point.x + direction * step * k3.x, point.y + direction * step * k3.y);
    const next = {
      x: point.x + (direction * step / 6) * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
      y: point.y + (direction * step / 6) * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
    };
    if (!insideRect(next, rect, 0)) break;
    points.push(next);
    point = next;
  }
  return points;
}

export type StreamTone = "ink" | "ultra" | "vermilion";

export interface Streamline {
  index: number;
  batch: number;
  tone: StreamTone;
  width: number;
  opacity: number;
  points: Point[];
}

export interface FlowOptions {
  cols?: number;
  rows?: number;
  seed?: number;
  step?: number;
  maxSteps?: number;
  jitter?: number;
}

export function flowStreamlines(rect: RectBounds, { cols = 12, rows = 8, seed = 20260417, step = 4.2, maxSteps = 150, jitter = 0.62 }: FlowOptions = {}): Streamline[] {
  const rng = createRng(seed);
  const cellWidth = rect.width / cols;
  const cellHeight = rect.height / rows;
  const lines: Streamline[] = [];
  let index = 0;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const seedPoint = {
        x: rect.x + (col + 0.5 + (rng() - 0.5) * jitter) * cellWidth,
        y: rect.y + (row + 0.5 + (rng() - 0.5) * jitter) * cellHeight,
      };
      const forward = integrate(seedPoint, rect, 1, step, maxSteps);
      const backward = integrate(seedPoint, rect, -1, step, maxSteps);
      const points = [...backward.slice(1).reverse(), ...forward];
      if (points.length < 6) continue;

      const slot = index % 12;
      let tone: StreamTone = "ink";
      let width = 1.1;
      let opacity = 0.5;
      if (slot === 5) {
        tone = "vermilion";
        width = 2.2;
        opacity = 0.95;
      } else if (slot % 4 === 0) {
        tone = "ultra";
        width = 1.9;
        opacity = 0.9;
      } else if (slot % 4 === 1) {
        width = 1.5;
        opacity = 0.8;
      } else if (slot % 4 === 3) {
        width = 1.2;
        opacity = 0.36;
      }
      lines.push({ index, batch: index % 3, tone, width, opacity, points });
      index += 1;
    }
  }
  return lines;
}
