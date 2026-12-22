import { invalidGeometry } from "./errors";
import { faceNormal, finiteVec3, normalize } from "./math";
import type { Face3D, Scene3D, Vec3 } from "./types";

function makeFace(points: [Vec3, Vec3, Vec3], suppliedNormal?: Vec3): Face3D {
  if (!points.every(finiteVec3)) throw invalidGeometry("STL contains a non-finite vertex.");
  const computed = faceNormal(points);
  const normal = suppliedNormal && finiteVec3(suppliedNormal) && Math.hypot(suppliedNormal.x, suppliedNormal.y, suppliedNormal.z) > 0
    ? normalize(suppliedNormal)
    : computed;
  return { points, normal, color: [0.58, 0.58, 0.58], opacity: 1 };
}

export function parseStl(bytes: Uint8Array): Scene3D {
  if (bytes.byteLength >= 84) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const count = view.getUint32(80, true);
    if (Number.isSafeInteger(count) && 84 + count * 50 <= bytes.byteLength) {
      const faces: Face3D[] = [];
      let offset = 84;
      for (let index = 0; index < count; index++) {
        const normal = { x: view.getFloat32(offset, true), y: view.getFloat32(offset + 4, true), z: view.getFloat32(offset + 8, true) };
        const points = [0, 1, 2].map((vertex) => ({
          x: view.getFloat32(offset + 12 + vertex * 12, true),
          y: view.getFloat32(offset + 16 + vertex * 12, true),
          z: view.getFloat32(offset + 20 + vertex * 12, true),
        })) as [Vec3, Vec3, Vec3];
        faces.push(makeFace(points, normal));
        offset += 50;
      }
      if (!faces.length) throw invalidGeometry("Binary STL contains no faces.");
      return { units: "unspecified", parts: [{ id: "stl", name: "STL Mesh", faces }] };
    }
  }

  const text = new TextDecoder().decode(bytes);
  const faces: Face3D[] = [];
  let current: Vec3[] = [];
  let normal: Vec3 | undefined;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith("facet normal")) {
      const parts = line.split(/\s+/);
      normal = { x: Number(parts[2]), y: Number(parts[3]), z: Number(parts[4]) };
    } else if (line.startsWith("vertex")) {
      const parts = line.split(/\s+/);
      current.push({ x: Number(parts[1]), y: Number(parts[2]), z: Number(parts[3]) });
      if (current.length === 3) {
        faces.push(makeFace(current as [Vec3, Vec3, Vec3], normal));
        current = [];
        normal = undefined;
      }
    }
  }
  if (current.length || !faces.length) throw invalidGeometry("ASCII STL contains incomplete or no faces.");
  return { units: "unspecified", parts: [{ id: "stl", name: "STL Mesh", faces }] };
}
