import type { Mat4, Vec3 } from "./types";

export const TAU = Math.PI * 2;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function subtract(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(a: Vec3, amount: number): Vec3 {
  return { x: a.x * amount, y: a.y * amount, z: a.z * amount };
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function normalize(a: Vec3): Vec3 {
  const length = Math.hypot(a.x, a.y, a.z);
  return length > 0 ? scale(a, 1 / length) : { x: 0, y: 0, z: 0 };
}

export function rotateX(point: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: point.x, y: point.y * c - point.z * s, z: point.y * s + point.z * c };
}

export function rotateY(point: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: point.x * c + point.z * s, y: point.y, z: -point.x * s + point.z * c };
}

export function rotateZ(point: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: point.x * c - point.y * s, y: point.x * s + point.y * c, z: point.z };
}

export function identity(): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

export function multiply(left: Mat4, right: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 4; i++) {
        out[column * 4 + row] = (out[column * 4 + row] ?? 0) + left[i * 4 + row]! * right[column * 4 + i]!;
      }
    }
  }
  return out;
}

export function transformPoint(matrix: Mat4, point: Vec3): Vec3 {
  return {
    x: matrix[0]! * point.x + matrix[4]! * point.y + matrix[8]! * point.z + matrix[12]!,
    y: matrix[1]! * point.x + matrix[5]! * point.y + matrix[9]! * point.z + matrix[13]!,
    z: matrix[2]! * point.x + matrix[6]! * point.y + matrix[10]! * point.z + matrix[14]!,
  };
}

export function transformNormal(matrix: Mat4, normal: Vec3): Vec3 {
  const a00 = matrix[0]!, a01 = matrix[4]!, a02 = matrix[8]!;
  const a10 = matrix[1]!, a11 = matrix[5]!, a12 = matrix[9]!;
  const a20 = matrix[2]!, a21 = matrix[6]!, a22 = matrix[10]!;
  const determinant = a00 * (a11 * a22 - a12 * a21) - a01 * (a10 * a22 - a12 * a20) + a02 * (a10 * a21 - a11 * a20);
  if (Math.abs(determinant) < 1e-12) return { x: 0, y: 0, z: 0 };
  const inverse = 1 / determinant;
  const x = (a11 * a22 - a12 * a21) * inverse * normal.x + (a02 * a21 - a01 * a22) * inverse * normal.y + (a01 * a12 - a02 * a11) * inverse * normal.z;
  const y = (a12 * a20 - a10 * a22) * inverse * normal.x + (a00 * a22 - a02 * a20) * inverse * normal.y + (a02 * a10 - a00 * a12) * inverse * normal.z;
  const z = (a10 * a21 - a11 * a20) * inverse * normal.x + (a01 * a20 - a00 * a21) * inverse * normal.y + (a00 * a11 - a01 * a10) * inverse * normal.z;
  return normalize({ x, y, z });
}

export function faceNormal(points: readonly Vec3[]): Vec3 {
  if (points.length < 3) return { x: 0, y: 0, z: 0 };
  return normalize(cross(subtract(points[1]!, points[0]!), subtract(points[2]!, points[0]!)));
}

export function finiteVec3(point: Vec3): boolean {
  return [point.x, point.y, point.z].every(Number.isFinite);
}
