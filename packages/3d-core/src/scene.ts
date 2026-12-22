import { invalidGeometry, Model3DError } from "./errors";
import { cross, dot, faceNormal, finiteVec3, normalize, subtract } from "./math";
import type { Bounds3D, Face3D, MetadataResult, OptimizeOptions, Part3D, Scene3D, SceneMetadata, Vec3 } from "./types";

function toVec3(value: Vec3 | readonly [number, number, number], label: string): Vec3 {
  const point = Array.isArray(value) ? { x: value[0], y: value[1], z: value[2] } : value as Vec3;
  if (!finiteVec3(point)) throw new Model3DError("MODEL_VIEW_INVALID", `${label} must contain finite x, y, and z values.`);
  return { ...point };
}

function pointKey(point: Vec3): string {
  return `${point.x.toFixed(5)},${point.y.toFixed(5)},${point.z.toFixed(5)}`;
}

function edgeKey(a: Vec3, b: Vec3): string {
  const left = pointKey(a);
  const right = pointKey(b);
  return left < right ? `${left}|${right}` : `${right}|${left}`;
}

function canonicalNormal(normal: Vec3): Vec3 {
  return normal.x < -0.0001 || (Math.abs(normal.x) <= 0.0001 && normal.y < -0.0001)
    || (Math.abs(normal.x) <= 0.0001 && Math.abs(normal.y) <= 0.0001 && normal.z < 0)
    ? { x: -normal.x, y: -normal.y, z: -normal.z }
    : normal;
}

function planeKey(face: Face3D): string {
  const normal = canonicalNormal(normalize(faceNormal(face.points)));
  const distance = dot(normal, face.points[0]!);
  return `${normal.x.toFixed(3)},${normal.y.toFixed(3)},${normal.z.toFixed(3)}|${distance.toFixed(3)}|${face.color.join(",")}|${face.opacity}`;
}

function boundaryLoops(faces: readonly Face3D[]): Vec3[][] {
  const edges = new Map<string, { a: Vec3; b: Vec3; count: number }>();
  for (const face of faces) {
    for (let index = 0; index < face.points.length; index++) {
      const a = face.points[index]!;
      const b = face.points[(index + 1) % face.points.length]!;
      const key = edgeKey(a, b);
      const edge = edges.get(key);
      if (edge) edge.count++;
      else edges.set(key, { a, b, count: 1 });
    }
  }
  const adjacency = new Map<string, { point: Vec3; neighbors: string[] }>();
  for (const edge of edges.values()) {
    if (edge.count !== 1) continue;
    const a = pointKey(edge.a);
    const b = pointKey(edge.b);
    const left = adjacency.get(a) ?? { point: edge.a, neighbors: [] };
    const right = adjacency.get(b) ?? { point: edge.b, neighbors: [] };
    left.neighbors.push(b);
    right.neighbors.push(a);
    adjacency.set(a, left);
    adjacency.set(b, right);
  }
  const used = new Set<string>();
  const loops: Vec3[][] = [];
  for (const start of adjacency.keys()) {
    if (used.has(start)) continue;
    const loop: Vec3[] = [];
    let current = start;
    let previous = "";
    for (;;) {
      const node = adjacency.get(current);
      if (!node || used.has(current)) break;
      loop.push(node.point);
      used.add(current);
      const next = node.neighbors.find((key) => (key === start && loop.length >= 3) || (!used.has(key) && key !== previous));
      if (!next || next === start) break;
      previous = current;
      current = next;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

export function mergeCoplanar(scene: Scene3D): Scene3D {
  return {
    ...scene,
    parts: scene.parts.map((part) => {
      const groups = new Map<string, Face3D[]>();
      for (const face of part.faces) {
        const key = planeKey(face);
        const group = groups.get(key) ?? [];
        group.push(face);
        groups.set(key, group);
      }
      const faces: Face3D[] = [];
      for (const group of groups.values()) {
        if (group.length < 2) {
          faces.push(...group);
          continue;
        }
        const loops = boundaryLoops(group);
        if (!loops.length) {
          faces.push(...group);
          continue;
        }
        for (const loop of loops) faces.push({ ...group[0]!, points: loop, normal: faceNormal(loop) });
      }
      return { ...part, faces };
    }),
  };
}

function faceArea(face: Face3D): number {
  if (face.points.length < 3) return 0;
  const normal = cross(subtract(face.points[1]!, face.points[0]!), subtract(face.points[2]!, face.points[0]!));
  return Math.hypot(normal.x, normal.y, normal.z);
}

export function validateScene(scene: Scene3D, options: OptimizeOptions = {}): void {
  if (!Array.isArray(scene.parts) || scene.parts.length === 0) throw invalidGeometry("Model contains no parts.");
  if (options.maxParts !== undefined && scene.parts.length > options.maxParts) {
    throw new Model3DError("MODEL_FACE_BUDGET_EXCEEDED", `Model exceeds part budget: ${scene.parts.length} > ${options.maxParts}.`);
  }
  const ids = new Set<string>();
  let faceCount = 0;
  for (const part of scene.parts) {
    if (!part.id || ids.has(part.id)) throw invalidGeometry(`Model part IDs must be non-empty and unique: ${part.id}`);
    ids.add(part.id);
    if (!Array.isArray(part.faces) || part.faces.length === 0) throw invalidGeometry(`Part ${part.id} contains no faces.`);
    for (const face of part.faces) {
      faceCount++;
      if (face.points.length < 3 || !face.points.every(finiteVec3) || !finiteVec3(face.normal)) {
        throw invalidGeometry(`Part ${part.id} contains invalid face geometry.`);
      }
      if (!face.color.every((channel) => Number.isFinite(channel) && channel >= 0 && channel <= 1)
        || !Number.isFinite(face.opacity) || face.opacity < 0 || face.opacity > 1) {
        throw invalidGeometry(`Part ${part.id} contains invalid color or opacity.`);
      }
    }
  }
  if (options.maxFaces !== undefined && faceCount > options.maxFaces) {
    throw new Model3DError("MODEL_FACE_BUDGET_EXCEEDED", `Model exceeds face budget: ${faceCount} > ${options.maxFaces}.`);
  }
}

export function optimizeScene(scene: Scene3D, options: OptimizeOptions = {}): Scene3D {
  validateScene(scene, { maxParts: options.maxParts });
  const merged = options.mergeCoplanar ? mergeCoplanar(scene) : scene;
  const optimized: Scene3D = {
    ...merged,
    parts: merged.parts.map((part) => ({ ...part, faces: part.faces.filter((face) => faceArea(face) > 1e-10) })),
  };
  validateScene(optimized, options);
  return { ...optimized, bounds: sceneBounds(optimized) };
}

export function applyMetadata(scene: Scene3D, metadata: SceneMetadata): MetadataResult {
  if (metadata.units !== undefined && typeof metadata.units !== "string") throw invalidGeometry("Model metadata units must be a string.");
  const known = new Set(scene.parts.map((part) => part.id));
  const unknownParts = Object.keys(metadata.parts ?? {}).filter((id) => !known.has(id)).sort();
  const parts = scene.parts.map((part) => {
    const meta = metadata.parts?.[part.id];
    if (!meta) return { ...part };
    if (meta.label !== undefined && typeof meta.label !== "string") throw invalidGeometry(`Metadata label for ${part.id} must be a string.`);
    if (meta.color !== undefined && !/^#[0-9a-f]{6}$/i.test(meta.color)) {
      throw new Model3DError("MODEL_STYLE_INVALID", `Metadata color for ${part.id} must be #RRGGBB.`);
    }
    if (meta.opacity !== undefined && (!Number.isFinite(meta.opacity) || meta.opacity < 0 || meta.opacity > 1)) {
      throw invalidGeometry(`Metadata opacity for ${part.id} must be between 0 and 1.`);
    }
    return {
      ...part,
      ...(meta.label !== undefined ? { label: meta.label } : {}),
      ...(meta.color !== undefined ? { color: meta.color } : {}),
      ...(meta.opacity !== undefined ? { opacity: meta.opacity } : {}),
      ...(meta.explode !== undefined ? { explode: toVec3(meta.explode, `Metadata explode for ${part.id}`) } : {}),
      ...(meta.anchor !== undefined ? { anchor: toVec3(meta.anchor, `Metadata anchor for ${part.id}`) } : {}),
    };
  });
  return { scene: { ...scene, ...(metadata.units ? { units: metadata.units } : {}), parts }, unknownParts };
}

export function sceneBounds(scene: Scene3D): Bounds3D {
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const part of scene.parts) {
    for (const face of part.faces) {
      for (const point of face.points) {
        min.x = Math.min(min.x, point.x); min.y = Math.min(min.y, point.y); min.z = Math.min(min.z, point.z);
        max.x = Math.max(max.x, point.x); max.y = Math.max(max.y, point.y); max.z = Math.max(max.z, point.z);
      }
    }
  }
  if (![min.x, min.y, min.z, max.x, max.y, max.z].every(Number.isFinite)) throw invalidGeometry("Model bounds are not finite.");
  return { min, max };
}

export function partCenter(part: Part3D): Vec3 {
  if (part.anchor) return { ...part.anchor };
  const faces = part.faces.flatMap((face) => face.points);
  if (!faces.length) return { x: 0, y: 0, z: 0 };
  const sum = faces.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y, z: acc.z + point.z }), { x: 0, y: 0, z: 0 });
  return { x: sum.x / faces.length, y: sum.y / faces.length, z: sum.z / faces.length };
}
