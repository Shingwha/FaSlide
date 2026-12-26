import type { Point } from "@faslide/sdk";

export interface SurfaceOptions {
  /** Half-size of the square domain. */
  extent: number;
  /** Vertical exaggeration of the surface. */
  zScale: number;
  /** Rotation around the vertical axis, in radians. */
  yaw: number;
  /** Camera tilt from top-down, in radians. */
  pitch: number;
}

export interface SurfaceMeshOptions extends SurfaceOptions {
  lines?: number;
  samples?: number;
}

export interface SurfaceMesh {
  /** Profiles of constant y, sampled along x. */
  xLines: Point[][];
  /** Profiles of constant x, sampled along y. */
  yLines: Point[][];
}

function project(x: number, y: number, z: number, { yaw, pitch, zScale }: SurfaceOptions): Point {
  const height = z * zScale;
  const x1 = x * Math.cos(yaw) - y * Math.sin(yaw);
  const y1 = x * Math.sin(yaw) + y * Math.cos(yaw);
  return { x: x1, y: y1 * Math.sin(pitch) - height * Math.cos(pitch) };
}

/** Wireframe of z = sin(sqrt(x^2 + y^2)) over a square domain, projected in axonometric view. */
export function surfaceMesh({ extent, zScale, yaw, pitch, lines = 37, samples = 64 }: SurfaceMeshOptions): SurfaceMesh {
  const height = (x: number, y: number) => Math.sin(Math.hypot(x, y));
  const xLines: Point[][] = [];
  const yLines: Point[][] = [];
  for (let index = 0; index < lines; index++) {
    const constant = -extent + (2 * extent * index) / (lines - 1);
    const alongX: Point[] = [];
    const alongY: Point[] = [];
    for (let sample = 0; sample < samples; sample++) {
      const varying = -extent + (2 * extent * sample) / (samples - 1);
      alongX.push(project(varying, constant, height(varying, constant), { extent, zScale, yaw, pitch }));
      alongY.push(project(constant, varying, height(constant, varying), { extent, zScale, yaw, pitch }));
    }
    xLines.push(alongX);
    yLines.push(alongY);
  }
  return { xLines, yLines };
}
