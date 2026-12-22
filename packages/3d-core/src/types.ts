export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type Mat4 = readonly number[];
export type Rgb = readonly [number, number, number];

export interface Bounds3D {
  min: Vec3;
  max: Vec3;
}

export interface Face3D {
  points: Vec3[];
  normal: Vec3;
  color: Rgb;
  opacity: number;
}

export interface Part3D {
  id: string;
  name: string;
  label?: string;
  faces: Face3D[];
  explode?: Vec3;
  color?: string;
  opacity?: number;
  anchor?: Vec3;
}

export interface Scene3D {
  units?: string;
  parts: Part3D[];
  bounds?: Bounds3D;
}

export type ModelFormat = "glb" | "obj" | "stl";

export interface PartMetadata {
  label?: string;
  explode?: Vec3 | readonly [number, number, number];
  color?: string;
  opacity?: number;
  anchor?: Vec3 | readonly [number, number, number];
}

export interface SceneMetadata {
  units?: string;
  parts?: Record<string, PartMetadata>;
  /** Preserve source triangles instead of merging coplanar faces. */
  preserveTriangles?: boolean;
}

export interface OptimizeOptions {
  mergeCoplanar?: boolean;
  maxFaces?: number;
  maxParts?: number;
}

export interface MetadataResult {
  scene: Scene3D;
  unknownParts: string[];
}
