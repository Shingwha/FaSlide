import {
  shape,
  type ColorValue,
  type FrameInput,
  type GeometryInput,
  type PresetShapeName,
  type StrokeValue,
  type TextFrame,
} from "@faslide/sdk";

export type CastGeometry =
  | { kind: "ellipse" }
  | { kind: "roundRect"; radius?: number }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> };

export interface CastNodeOptions {
  id: string;
  name: string;
  frame: FrameInput;
  geometry: CastGeometry;
  fill: ColorValue;
  stroke?: StrokeValue;
  textFrame?: TextFrame;
}

export function castNode(options: CastNodeOptions) {
  const { id, name, frame, geometry, fill, stroke, textFrame } = options;

  let resolvedGeometry: GeometryInput;
  let borderRadius: number | undefined;

  if (geometry.kind === "ellipse") {
    resolvedGeometry = { kind: "ellipse" };
  } else if (geometry.kind === "roundRect") {
    resolvedGeometry = { kind: "roundRect" };
    borderRadius = geometry.radius ?? 0;
  } else {
    resolvedGeometry = {
      kind: "preset",
      name: geometry.name,
      ...(geometry.adjustments ? { adjustments: geometry.adjustments } : {}),
    };
  }

  return shape({
    id,
    name,
    frame,
    geometry: resolvedGeometry,
    style: {
      fill,
      stroke: stroke ?? "none",
      ...(borderRadius !== undefined ? { borderRadius } : {}),
    },
    textFrame,
  });
}
