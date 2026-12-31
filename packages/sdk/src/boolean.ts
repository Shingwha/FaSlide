import type { BooleanOperation } from "@faslide/contracts";
import type { ShapeStyleLike } from "./theme";
import { shape, type Shape } from "./authoring";

export type { BooleanOperation } from "@faslide/contracts";

export interface BooleanInput {
  op: BooleanOperation;
  /** Shapes to combine; subtract removes every later shape from the first one. Each operand needs an explicit frame. */
  shapes: readonly Shape[];
  style?: ShapeStyleLike;
  id?: string;
  name?: string;
  opacity?: number;
}

/**
 * Compose shapes with a boolean operation. The builder returns plain authoring data;
 * the compiler resolves it into one editable path shape using resolved theme values.
 */
export function boolean(input: BooleanInput): Shape {
  const { op, shapes, ...rest } = input;
  return shape({ ...rest, geometry: { kind: "boolean", op, shapes: [...shapes] } });
}
