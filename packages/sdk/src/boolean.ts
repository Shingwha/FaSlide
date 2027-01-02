import type { BooleanOperation } from "@faslide/contracts";
import type { ShapeStyleLike } from "./theme";
import { shape, type Shape, type VisualProps } from "./authoring";

export type { BooleanOperation } from "@faslide/contracts";

export interface BooleanInput extends VisualProps {
  op: BooleanOperation;
  /** Shapes to combine; subtract removes every later shape from the first one. Each operand needs an explicit frame. */
  shapes: readonly Shape[];
  style?: ShapeStyleLike;
}

/** Compose shapes with a boolean operation. The compiler resolves it into one editable path shape. */
export function booleanOp(input: BooleanInput): Shape {
  const { op, shapes, ...rest } = input;
  return shape({ ...rest, geometry: { kind: "boolean", op, shapes: [...shapes] } });
}
