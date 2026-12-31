import { booleanPath, type BooleanGeometry, type BooleanOperand, type BooleanOperation } from "@faslide/contracts";

import type { ShapeStyleLike } from "./theme";
import type { Shape } from "./authoring";

export type { BooleanOperation } from "@faslide/contracts";

export interface BooleanInput {
  op: BooleanOperation;
  /** Shapes to combine; subtract removes every later shape from the first one. */
  shapes: readonly Shape[];
  style?: ShapeStyleLike;
  id?: string;
  name?: string;
  opacity?: number;
}

function operandOf(shape: Shape): BooleanOperand {
  const frame = shape.frame;
  if (!frame) throw new TypeError("boolean() requires every shape to have an explicit frame.");
  const geometry = shape.geometry;
  let operandGeometry: BooleanGeometry;
  switch (geometry.kind) {
    case "rect":
      operandGeometry = { kind: "rect" };
      break;
    case "roundRect": {
      const style = shape.style;
      const radius = style && typeof style === "object" && !("$theme" in style) && typeof style.borderRadius === "number"
        ? style.borderRadius
        : 12;
      operandGeometry = { kind: "roundRect", radius };
      break;
    }
    case "ellipse":
      operandGeometry = { kind: "ellipse" };
      break;
    case "preset":
      operandGeometry = {
        kind: "preset",
        name: geometry.name,
        ...(geometry.adjustments ? { adjustments: geometry.adjustments } : {}),
      };
      break;
    case "path":
      operandGeometry = { kind: "path", viewBox: geometry.viewBox, commands: geometry.commands };
      break;
    default:
      throw new TypeError(`boolean() supports rect, roundRect, ellipse, preset, and path shapes; got ${geometry.kind}.`);
  }
  return { frame: { x: frame.left, y: frame.top, width: frame.width, height: frame.height }, geometry: operandGeometry };
}

/** Combine shapes with polygon boolean operations and return one editable path shape. */
export function boolean(input: BooleanInput): Shape {
  const { op, shapes } = input;
  if (shapes.length < 2) throw new TypeError("boolean() requires at least two shapes.");
  const operands = shapes.map(operandOf);
  const result = booleanPath(op, operands);
  const style = input.style ?? shapes[0]!.style;
  return {
    kind: "shape",
    ...(input.id !== undefined ? { id: input.id } : {}),
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.opacity !== undefined ? { opacity: input.opacity } : {}),
    frame: { left: result.frame.x, top: result.frame.y, width: result.frame.width, height: result.frame.height },
    geometry: { kind: "path", viewBox: result.viewBox, commands: result.commands },
    ...(style !== undefined ? { style } : {}),
  };
}
