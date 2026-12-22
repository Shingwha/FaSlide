import { TAU, type Vec2, type Vec3 } from "./math";

export interface Camera {
  yaw?: number;
  pitch?: number;
  roll?: number;
  scale?: number;
  centerX?: number;
  centerY?: number;
  distance?: number;
  perspective?: boolean;
}

export interface ProjectedPoint extends Vec2 {
  depth: number;
}

function rotateX(point: Vec3, angle: number): Vec3 {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return {
    x: point.x,
    y: point.y * cosine - point.z * sine,
    z: point.y * sine + point.z * cosine,
  };
}

function rotateY(point: Vec3, angle: number): Vec3 {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return {
    x: point.x * cosine + point.z * sine,
    y: point.y,
    z: -point.x * sine + point.z * cosine,
  };
}

function rotateZ(point: Vec3, angle: number): Vec3 {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return {
    x: point.x * cosine - point.y * sine,
    y: point.x * sine + point.y * cosine,
    z: point.z,
  };
}

export function cameraPoint(point: Vec3, camera: Camera): Vec3 {
  const rolled = rotateZ(point, camera.roll ?? 0);
  const pitched = rotateX(rolled, camera.pitch ?? 0);
  return rotateY(pitched, camera.yaw ?? 0);
}

export function projectPoint(point: Vec3, camera: Camera): ProjectedPoint {
  const rotated = cameraPoint(point, camera);
  const distance = camera.distance ?? 900;
  const perspective = camera.perspective ?? false;
  const factor = perspective ? distance / Math.max(120, distance - rotated.z) : 1;
  const zoom = camera.scale ?? 1;
  return {
    x: (camera.centerX ?? 640) + rotated.x * zoom * factor,
    y: (camera.centerY ?? 360) - rotated.y * zoom * factor,
    depth: rotated.z,
  };
}

export function ringPoints(center: Vec3, radius: number, rotation: Camera, segments = 96): Vec3[] {
  const points: Vec3[] = [];
  for (let index = 0; index <= segments; index++) {
    const angle = (index / segments) * TAU;
    points.push(cameraPoint({
      x: center.x + Math.cos(angle) * radius,
      y: center.y,
      z: center.z + Math.sin(angle) * radius,
    }, rotation));
  }
  return points;
}
