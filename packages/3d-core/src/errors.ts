export type Model3DErrorCode =
  | "MODEL_ASSET_MISSING"
  | "MODEL_FORMAT_UNSUPPORTED"
  | "MODEL_INVALID_GEOMETRY"
  | "MODEL_FACE_BUDGET_EXCEEDED"
  | "MODEL_PART_UNKNOWN"
  | "MODEL_STYLE_INVALID"
  | "MODEL_VIEW_INVALID"
  | "MODEL_NATIVE_UNSUPPORTED";

export class Model3DError extends Error {
  constructor(
    readonly code: Model3DErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "Model3DError";
  }
}

export function invalidGeometry(message: string): Model3DError {
  return new Model3DError("MODEL_INVALID_GEOMETRY", message);
}

export function unsupportedFormat(message: string): Model3DError {
  return new Model3DError("MODEL_FORMAT_UNSUPPORTED", message);
}
