import { invalidGeometry } from "./errors";
import { faceNormal, finiteVec3, normalize } from "./math";
import type { Face3D, Part3D, Scene3D, Vec3 } from "./types";

function resolveIndex(raw: string, count: number): number {
  const value = Number(raw);
  if (!raw || !Number.isInteger(value)) throw invalidGeometry(`OBJ face index is invalid: ${raw}`);
  const index = value > 0 ? value - 1 : count + value;
  if (index < 0 || index >= count) throw invalidGeometry(`OBJ face index is out of range: ${raw}`);
  return index;
}

function parseVec3(parts: readonly string[], kind: string): Vec3 {
  const point = { x: Number(parts[0]), y: Number(parts[1]), z: Number(parts[2]) };
  if (!finiteVec3(point)) throw invalidGeometry(`OBJ ${kind} contains a non-finite value.`);
  return point;
}

export function parseObj(text: string): Scene3D {
  const positions: Vec3[] = [];
  const normals: Vec3[] = [];
  const parts: Part3D[] = [];
  const ids = new Map<string, number>();
  let current: Part3D = { id: "obj", name: "OBJ Object", faces: [] };
  let sawGeometry = false;

  const ensurePart = (name: string): void => {
    if (current.faces.length) parts.push(current);
    const count = (ids.get(name) ?? 0) + 1;
    ids.set(name, count);
    current = { id: count === 1 ? name : `${name}-${count}`, name, faces: [] };
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const [kind, ...rest] = line.split(/\s+/);
    if (kind === "v") {
      if (rest.length < 3) throw invalidGeometry("OBJ vertex requires x, y, and z.");
      positions.push(parseVec3(rest, "vertex"));
    } else if (kind === "vn") {
      if (rest.length < 3) throw invalidGeometry("OBJ normal requires x, y, and z.");
      normals.push(normalize(parseVec3(rest, "normal")));
    } else if (kind === "g" || kind === "o") {
      ensurePart(rest.join(" ") || `Part ${parts.length + 1}`);
    } else if (kind === "f") {
      if (rest.length < 3) throw invalidGeometry("OBJ face requires at least three vertices.");
      const vertices = rest.map((token) => {
        const [positionToken, , normalToken] = token.split("/");
        return {
          position: resolveIndex(positionToken!, positions.length),
          normal: normalToken ? resolveIndex(normalToken, normals.length) : undefined,
        };
      });
      for (let index = 1; index + 1 < vertices.length; index++) {
        const triangle = [vertices[0]!, vertices[index]!, vertices[index + 1]!];
        const points = triangle.map((vertex) => positions[vertex.position]!);
        const normal = triangle[0]!.normal === undefined ? faceNormal(points) : normals[triangle[0]!.normal]!;
        const face: Face3D = { points, normal, color: [0.62, 0.62, 0.62], opacity: 1 };
        current.faces.push(face);
        sawGeometry = true;
      }
    }
  }
  if (current.faces.length || !parts.length) parts.push(current);
  if (!sawGeometry && !parts.some((part) => part.faces.length)) throw invalidGeometry("OBJ contains no faces.");
  return { units: "unspecified", parts };
}
