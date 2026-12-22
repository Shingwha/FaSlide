import { Model3DError, sceneBounds, rotateX, rotateY, rotateZ, type Scene3D, type Vec3 } from "@faslide/3d-core";
import type { Model3DView } from "@faslide/sdk";
import type { ResolvedModel3DView } from "@faslide/core";

export const MODEL3D_PADDING = 16;

export const MODEL3D_ANGLES = {
  iso: { yaw: -0.55, pitch: 0.32, roll: 0 },
  front: { yaw: 0, pitch: 0, roll: 0 },
  top: { yaw: 0, pitch: 1.5708, roll: 0 },
  side: { yaw: 1.5708, pitch: 0, roll: 0 },
} as const;

export interface Camera {
  target: Vec3;
  yaw: number;
  pitch: number;
  roll: number;
  scale: number;
  centerX: number;
  centerY: number;
  perspective: boolean;
  distance: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  depth: number;
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function resolveModel3DView(input: Model3DView = {}): ResolvedModel3DView {
  let angle: ResolvedModel3DView["angle"] = { ...MODEL3D_ANGLES.iso };
  if (typeof input.angle === "string") {
    if (!(input.angle in MODEL3D_ANGLES)) throw new Model3DError("MODEL_VIEW_INVALID", `Unknown model3D angle: ${input.angle}`);
    angle = { ...MODEL3D_ANGLES[input.angle as keyof typeof MODEL3D_ANGLES] };
  } else if (input.angle !== undefined) {
    if (!input.angle || !finite(input.angle.yaw) || !finite(input.angle.pitch) || (input.angle.roll !== undefined && !finite(input.angle.roll))) {
      throw new Model3DError("MODEL_VIEW_INVALID", "Custom model3D angles require finite yaw and pitch values.");
    }
    angle = { yaw: input.angle.yaw, pitch: input.angle.pitch, roll: input.angle.roll ?? 0 };
  }
  const projection = input.projection ?? "orthographic";
  if (projection !== "orthographic" && projection !== "perspective") {
    throw new Model3DError("MODEL_VIEW_INVALID", `Unknown model3D projection: ${String(projection)}`);
  }
  let explode: ResolvedModel3DView["explode"] = 0;
  if (typeof input.explode === "number") {
    if (!finite(input.explode) || input.explode < 0) throw new Model3DError("MODEL_VIEW_INVALID", "model3D explode must be a non-negative finite number.");
    explode = input.explode;
  } else if (input.explode !== undefined) {
    if (!input.explode || typeof input.explode !== "object" || Array.isArray(input.explode)) {
      throw new Model3DError("MODEL_VIEW_INVALID", "model3D explode must be a number or a record of points.");
    }
    const record: Record<string, Vec3> = {};
    for (const [id, point] of Object.entries(input.explode)) {
      if (!point || !finite(point.x) || !finite(point.y) || !finite(point.z)) {
        throw new Model3DError("MODEL_VIEW_INVALID", `Explode vector for ${id} must contain finite x, y, and z values.`);
      }
      record[id] = { x: point.x, y: point.y, z: point.z };
    }
    explode = record;
  }
  if (input.parts !== undefined && (!Array.isArray(input.parts) || input.parts.some((id) => typeof id !== "string" || !id))) {
    throw new Model3DError("MODEL_VIEW_INVALID", "model3D parts must be an array of non-empty part IDs.");
  }
  return { angle, projection, explode, ...(input.parts ? { parts: [...input.parts] } : {}) };
}

export function cameraDirection(point: Vec3, camera: Pick<Camera, "yaw" | "pitch" | "roll">): Vec3 {
  return rotateY(rotateX(rotateZ(point, camera.roll), camera.pitch), camera.yaw);
}

export function projectPoint(point: Vec3, camera: Camera): ProjectedPoint {
  const rotated = cameraDirection({
    x: point.x - camera.target.x,
    y: point.y - camera.target.y,
    z: point.z - camera.target.z,
  }, camera);
  const perspective = camera.perspective ? camera.distance / Math.max(camera.distance * 0.15, camera.distance - rotated.z) : 1;
  return {
    x: camera.centerX + rotated.x * camera.scale * perspective,
    y: camera.centerY - rotated.y * camera.scale * perspective,
    depth: rotated.z,
  };
}

export function fitCamera(
  scene: Scene3D,
  view: ResolvedModel3DView,
  box: { width: number; height: number },
  objectFit: "contain" | "cover",
): Camera {
  const bounds = sceneBounds(scene);
  const target = {
    x: (bounds.min.x + bounds.max.x) / 2,
    y: (bounds.min.y + bounds.max.y) / 2,
    z: (bounds.min.z + bounds.max.z) / 2,
  };
  const size = Math.max(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y, bounds.max.z - bounds.min.z, 1e-6);
  const camera: Camera = {
    target,
    ...view.angle,
    scale: 1,
    centerX: 0,
    centerY: 0,
    perspective: view.projection === "perspective",
    distance: size * 6,
  };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const part of scene.parts) {
    for (const face of part.faces) {
      for (const point of face.points) {
        const projected = projectPoint(point, camera);
        minX = Math.min(minX, projected.x); maxX = Math.max(maxX, projected.x);
        minY = Math.min(minY, projected.y); maxY = Math.max(maxY, projected.y);
      }
    }
  }
  const padding = Math.min(MODEL3D_PADDING, box.width / 4, box.height / 4);
  const availableWidth = Math.max(1, box.width - padding * 2);
  const availableHeight = Math.max(1, box.height - padding * 2);
  const fit = Math.min(availableWidth / Math.max(1e-6, maxX - minX), availableHeight / Math.max(1e-6, maxY - minY));
  const cover = Math.max(availableWidth / Math.max(1e-6, maxX - minX), availableHeight / Math.max(1e-6, maxY - minY));
  return { ...camera, scale: objectFit === "cover" ? cover : fit, centerX: box.width / 2, centerY: box.height / 2 };
}
