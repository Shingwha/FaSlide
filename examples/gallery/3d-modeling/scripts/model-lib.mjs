import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export const TAU = Math.PI * 2;

const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const mul = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const length = (a) => Math.hypot(a.x, a.y, a.z);
const normalize = (a) => {
  const size = length(a);
  return size > 0 ? mul(a, 1 / size) : { x: 0, y: 0, z: 0 };
};

export function mesh() {
  return { positions: [], normals: [], indices: [] };
}

function vertex(target, point, normal) {
  target.positions.push(point.x, point.y, point.z);
  target.normals.push(normal.x, normal.y, normal.z);
  return target.positions.length / 3 - 1;
}

function triangle(target, a, b, c, na = null, nb = na, nc = na) {
  const normal = na ?? normalize(cross(sub(b, a), sub(c, a)));
  const ia = vertex(target, a, normal);
  const ib = vertex(target, b, nb ?? normal);
  const ic = vertex(target, c, nc ?? normal);
  target.indices.push(ia, ib, ic);
}

function quad(target, a, b, c, d, na = null, nb = na, nc = na, nd = na) {
  triangle(target, a, b, c, na, nb, nc);
  triangle(target, a, c, d, na, nc, nd);
}

export function box(width = 1, height = 1, depth = 1) {
  const target = mesh();
  const x = width / 2, y = height / 2, z = depth / 2;
  const faces = [
    [{ n: [0, 0, 1], p: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]] }],
    [{ n: [0, 0, -1], p: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]] }],
    [{ n: [1, 0, 0], p: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]] }],
    [{ n: [-1, 0, 0], p: [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]] }],
    [{ n: [0, 1, 0], p: [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]] }],
    [{ n: [0, -1, 0], p: [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]] }],
  ];
  for (const [face] of faces) {
    const normal = { x: face.n[0], y: face.n[1], z: face.n[2] };
    const points = face.p.map(([px, py, pz]) => ({ x: px, y: py, z: pz }));
    quad(target, points[0], points[1], points[2], points[3], normal);
  }
  return target;
}

export function cylinder(radius = 1, height = 1, segments = 24) {
  const target = mesh();
  const half = height / 2;
  for (let index = 0; index < segments; index++) {
    const a = index / segments * TAU;
    const b = (index + 1) / segments * TAU;
    const na = { x: Math.cos(a), y: 0, z: Math.sin(a) };
    const nb = { x: Math.cos(b), y: 0, z: Math.sin(b) };
    const p0 = { x: na.x * radius, y: -half, z: na.z * radius };
    const p1 = { x: nb.x * radius, y: -half, z: nb.z * radius };
    const p2 = { x: nb.x * radius, y: half, z: nb.z * radius };
    const p3 = { x: na.x * radius, y: half, z: na.z * radius };
    quad(target, p0, p1, p2, p3, na, nb, nb, na);
  }
  for (const side of [-1, 1]) {
    const center = { x: 0, y: side * half, z: 0 };
    const normal = { x: 0, y: side, z: 0 };
    for (let index = 0; index < segments; index++) {
      const a = index / segments * TAU;
      const b = (index + 1) / segments * TAU;
      const p0 = { x: Math.cos(a) * radius, y: side * half, z: Math.sin(a) * radius };
      const p1 = { x: Math.cos(b) * radius, y: side * half, z: Math.sin(b) * radius };
      if (side > 0) triangle(target, center, p0, p1, normal);
      else triangle(target, center, p1, p0, normal);
    }
  }
  return target;
}

export function sphere(radius = 1, segments = 24, rings = 14) {
  const target = mesh();
  const point = (u, v) => ({
    x: Math.sin(v) * Math.cos(u) * radius,
    y: Math.cos(v) * radius,
    z: Math.sin(v) * Math.sin(u) * radius,
  });
  for (let ring = 0; ring < rings; ring++) {
    const v0 = ring / rings * Math.PI;
    const v1 = (ring + 1) / rings * Math.PI;
    for (let segment = 0; segment < segments; segment++) {
      const u0 = segment / segments * TAU;
      const u1 = (segment + 1) / segments * TAU;
      const a = point(u0, v0), b = point(u1, v0), c = point(u1, v1), d = point(u0, v1);
      const na = normalize(a), nb = normalize(b), nc = normalize(c), nd = normalize(d);
      if (ring > 0) triangle(target, a, b, c, na, nb, nc);
      if (ring < rings - 1) triangle(target, a, c, d, na, nc, nd);
    }
  }
  return target;
}

export function cone(radius = 1, height = 1, segments = 24) {
  const target = mesh();
  const half = height / 2;
  const slope = radius / Math.max(0.0001, Math.hypot(radius, height));
  for (let index = 0; index < segments; index++) {
    const a = index / segments * TAU;
    const b = (index + 1) / segments * TAU;
    const na = normalize({ x: Math.cos(a), y: slope, z: Math.sin(a) });
    const nb = normalize({ x: Math.cos(b), y: slope, z: Math.sin(b) });
    const p0 = { x: Math.cos(a) * radius, y: -half, z: Math.sin(a) * radius };
    const p1 = { x: Math.cos(b) * radius, y: -half, z: Math.sin(b) * radius };
    triangle(target, p0, p1, { x: 0, y: half, z: 0 }, na, nb, nb);
    triangle(target, { x: 0, y: -half, z: 0 }, p1, p0, { x: 0, y: -1, z: 0 });
  }
  return target;
}

export function torus(radius = 1, tube = 0.3, segments = 36, sides = 12) {
  const target = mesh();
  const point = (u, v) => ({
    x: (radius + tube * Math.cos(v)) * Math.cos(u),
    y: tube * Math.sin(v),
    z: (radius + tube * Math.cos(v)) * Math.sin(u),
  });
  const normal = (u, v) => ({ x: Math.cos(v) * Math.cos(u), y: Math.sin(v), z: Math.cos(v) * Math.sin(u) });
  for (let segment = 0; segment < segments; segment++) {
    const u0 = segment / segments * TAU;
    const u1 = (segment + 1) / segments * TAU;
    for (let side = 0; side < sides; side++) {
      const v0 = side / sides * TAU;
      const v1 = (side + 1) / sides * TAU;
      const a = point(u0, v0), b = point(u1, v0), c = point(u1, v1), d = point(u0, v1);
      quad(target, a, b, c, d, normal(u0, v0), normal(u1, v0), normal(u1, v1), normal(u0, v1));
    }
  }
  return target;
}

export function pyramid(width = 1, height = 1, depth = 1) {
  const target = mesh();
  const x = width / 2, y = height / 2, z = depth / 2;
  const apex = { x: 0, y, z: 0 };
  const base = [{ x: -x, y: -y, z }, { x, y: -y, z }, { x, y: -y, z: -z }, { x: -x, y: -y, z: -z }];
  for (let index = 0; index < 4; index++) triangle(target, base[index], base[(index + 1) % 4], apex);
  triangle(target, base[0], base[2], base[1], { x: 0, y: -1, z: 0 });
  triangle(target, base[0], base[3], base[2], { x: 0, y: -1, z: 0 });
  return target;
}

export function wedge(width = 1, height = 1, depth = 1) {
  const target = mesh();
  const x = width / 2, y = height / 2, z = depth / 2;
  const a = { x: -x, y: -y, z }, b = { x, y: -y, z }, c = { x: -x, y, z }, d = { x: -x, y: -y, z: -z }, e = { x, y: -y, z: -z }, f = { x: -x, y, z: -z };
  triangle(target, a, b, c);
  triangle(target, d, f, e);
  quad(target, a, d, e, b);
  quad(target, b, e, f, c);
  quad(target, a, c, f, d);
  return target;
}

export function blade(length = 1, width = 0.3, thickness = 0.06, sweep = 0.25) {
  const target = mesh();
  const y = thickness / 2;
  const root = [
    { x: 0, y: -y, z: -width / 2 },
    { x: 0, y: -y, z: width / 2 },
    { x: 0, y, z: width / 2 },
    { x: 0, y, z: -width / 2 },
  ];
  const tip = [
    { x: length, y: -y, z: sweep - width * 0.28 },
    { x: length, y: -y, z: sweep + width * 0.28 },
    { x: length, y, z: sweep + width * 0.28 },
    { x: length, y, z: sweep - width * 0.28 },
  ];
  quad(target, root[0], root[1], tip[1], tip[0]);
  quad(target, root[1], root[2], tip[2], tip[1]);
  quad(target, root[2], root[3], tip[3], tip[2]);
  quad(target, root[3], root[0], tip[0], tip[3]);
  quad(target, root[3], root[2], root[1], root[0]);
  quad(target, tip[0], tip[1], tip[2], tip[3]);
  return target;
}

export function octahedron(radius = 1) {
  const target = mesh();
  const top = { x: 0, y: radius, z: 0 }, bottom = { x: 0, y: -radius, z: 0 };
  const ring = [{ x: radius, y: 0, z: 0 }, { x: 0, y: 0, z: radius }, { x: -radius, y: 0, z: 0 }, { x: 0, y: 0, z: -radius }];
  for (let index = 0; index < 4; index++) {
    triangle(target, top, ring[index], ring[(index + 1) % 4]);
    triangle(target, bottom, ring[(index + 1) % 4], ring[index]);
  }
  return target;
}

export function terrain(size = 4, segments = 28, heightFn = (x, z) => Math.sin(x * 1.7) * Math.cos(z * 1.3) * 0.35) {
  const target = mesh();
  const point = (x, z) => ({ x, y: heightFn(x, z), z });
  const step = size / segments;
  for (let row = 0; row < segments; row++) {
    for (let column = 0; column < segments; column++) {
      const x0 = -size / 2 + column * step;
      const x1 = x0 + step;
      const z0 = -size / 2 + row * step;
      const z1 = z0 + step;
      const a = point(x0, z0), b = point(x1, z0), c = point(x1, z1), d = point(x0, z1);
      const normal = (p, dx, dz) => normalize({ x: -(heightFn(p.x + dx, p.z + dz) - heightFn(p.x - dx, p.z - dz)), y: step * 2, z: -(heightFn(p.x + dx, p.z + dz) - heightFn(p.x - dx, p.z - dz)) });
      const na = normal(a, step, step), nb = normal(b, step, step), nc = normal(c, step, step), nd = normal(d, step, step);
      triangle(target, a, b, c, na, nb, nc);
      triangle(target, a, c, d, na, nc, nd);
    }
  }
  return target;
}

export function torusKnot(radius = 1, tube = 0.28, segments = 120, sides = 10) {
  const target = mesh();
  const center = (t) => ({
    x: (2 + Math.cos(3 * t)) * Math.cos(2 * t) * radius * 0.5,
    y: Math.sin(3 * t) * radius * 0.5,
    z: (2 + Math.cos(3 * t)) * Math.sin(2 * t) * radius * 0.5,
  });
  const frame = (t) => {
    const epsilon = 0.0001;
    const tangent = normalize(sub(center(t + epsilon), center(t - epsilon)));
    const helper = Math.abs(tangent.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    const normal = normalize(cross(tangent, helper));
    const binormal = normalize(cross(tangent, normal));
    return { normal, binormal };
  };
  const point = (t, v) => add(center(t), add(mul(frame(t).normal, Math.cos(v) * tube), mul(frame(t).binormal, Math.sin(v) * tube)));
  const normal = (t, v) => normalize(add(mul(frame(t).normal, Math.cos(v)), mul(frame(t).binormal, Math.sin(v))));
  for (let segment = 0; segment < segments; segment++) {
    const t0 = segment / segments * TAU;
    const t1 = (segment + 1) / segments * TAU;
    for (let side = 0; side < sides; side++) {
      const v0 = side / sides * TAU;
      const v1 = (side + 1) / sides * TAU;
      quad(target, point(t0, v0), point(t1, v0), point(t1, v1), point(t0, v1), normal(t0, v0), normal(t1, v0), normal(t1, v1), normal(t0, v1));
    }
  }
  return target;
}

function hexToRgb(color) {
  const value = Number.parseInt(color.replace("#", ""), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, 1];
}

function appendAccessor(state, values, type, componentType, target) {
  const alignment = (4 - (state.byteLength % 4)) % 4;
  if (alignment) {
    state.chunks.push(Buffer.alloc(alignment));
    state.byteLength += alignment;
  }
  const ArrayType = componentType === 5126 ? Float32Array : componentType === 5123 ? Uint16Array : Uint32Array;
  const array = ArrayType.from(values);
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const byteOffset = state.byteLength;
  state.chunks.push(bytes);
  state.byteLength += bytes.byteLength;
  state.bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.byteLength, target });
  const components = type === "VEC3" ? 3 : 1;
  state.accessors.push({ bufferView: state.bufferViews.length - 1, componentType, count: array.length / components, type });
  return state.accessors.length - 1;
}

export function writeGlb(file, parts) {
  const state = { chunks: [], byteLength: 0, bufferViews: [], accessors: [], meshes: [], nodes: [], materials: [] };
  for (const part of parts) {
    const position = appendAccessor(state, part.geometry.positions, "VEC3", 5126, 34962);
    const normal = appendAccessor(state, part.geometry.normals, "VEC3", 5126, 34962);
    const color = part.vertexColors ? appendAccessor(state, part.vertexColors, "VEC3", 5126, 34962) : undefined;
    const componentType = part.geometry.positions.length / 3 > 65535 ? 5125 : 5123;
    const indices = appendAccessor(state, part.geometry.indices, "SCALAR", componentType, 34963);
    state.meshes.push({ primitives: [{ attributes: { POSITION: position, NORMAL: normal, ...(color !== undefined ? { COLOR_0: color } : {}) }, indices, material: state.materials.length }] });
    const baseColor = part.vertexColors ? [1, 1, 1, part.opacity ?? 1] : hexToRgb(part.color ?? "#2563EB");
    if (!part.vertexColors) baseColor[3] = part.opacity ?? 1;
    state.materials.push({ pbrMetallicRoughness: { baseColorFactor: baseColor } });
    state.nodes.push({
      name: part.name,
      mesh: state.meshes.length - 1,
      ...(part.translation ? { translation: part.translation } : {}),
      ...(part.scale ? { scale: part.scale } : {}),
      ...(part.rotation ? { rotation: part.rotation } : {}),
    });
  }
  const binary = Buffer.concat(state.chunks);
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: state.nodes.map((_, index) => index) }],
    nodes: state.nodes,
    meshes: state.meshes,
    accessors: state.accessors,
    bufferViews: state.bufferViews,
    buffers: [{ byteLength: binary.byteLength }],
    materials: state.materials,
  };
  const jsonBytes = Buffer.from(JSON.stringify(json), "utf8");
  const jsonChunk = Buffer.concat([jsonBytes, Buffer.alloc((4 - (jsonBytes.length % 4)) % 4, 0x20)]);
  const binaryChunk = Buffer.concat([binary, Buffer.alloc((4 - (binary.length % 4)) % 4)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + binaryChunk.length, 8);
  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunk.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);
  const binaryHeader = Buffer.alloc(8);
  binaryHeader.writeUInt32LE(binaryChunk.length, 0);
  binaryHeader.writeUInt32LE(0x004e4942, 4);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.concat([header, jsonHeader, jsonChunk, binaryHeader, binaryChunk]));
}

export function rod(a, b, radius = 0.05, sides = 8) {
  const target = mesh();
  const axis = normalize(sub(b, a));
  const helper = Math.abs(axis.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const u = normalize(cross(axis, helper));
  const v = normalize(cross(axis, u));
  for (let index = 0; index < sides; index++) {
    const t0 = index / sides * TAU;
    const t1 = (index + 1) / sides * TAU;
    const n0 = add(mul(u, Math.cos(t0)), mul(v, Math.sin(t0)));
    const n1 = add(mul(u, Math.cos(t1)), mul(v, Math.sin(t1)));
    const p0 = add(a, mul(n0, radius)), p1 = add(a, mul(n1, radius));
    const p2 = add(b, mul(n1, radius)), p3 = add(b, mul(n0, radius));
    quad(target, p0, p1, p2, p3, n0, n1, n1, n0);
    triangle(target, a, p1, p0, mul(axis, -1));
    triangle(target, b, p3, p2, axis);
  }
  return target;
}

export function filterTriangles(geometry, predicate) {
  const target = mesh();
  for (let index = 0; index < geometry.indices.length; index += 3) {
    const ids = geometry.indices.slice(index, index + 3);
    const averageY = ids.reduce((sum, id) => sum + geometry.positions[id * 3 + 1], 0) / 3;
    if (!predicate(averageY, ids)) continue;
    let offset = target.positions.length / 3;
    for (const id of ids) {
      target.positions.push(geometry.positions[id * 3], geometry.positions[id * 3 + 1], geometry.positions[id * 3 + 2]);
      target.normals.push(geometry.normals[id * 3], geometry.normals[id * 3 + 1], geometry.normals[id * 3 + 2]);
      target.indices.push(offset++);
    }
  }
  return target;
}

export function mergeMeshes(geometries) {
  const target = mesh();
  for (const geometry of geometries) {
    const offset = target.positions.length / 3;
    target.positions.push(...geometry.positions);
    target.normals.push(...geometry.normals);
    target.indices.push(...geometry.indices.map((index) => index + offset));
  }
  return target;
}

function bakeGeometry(part) {
  const scale = part.scale ?? [1, 1, 1];
  const translation = part.translation ?? [0, 0, 0];
  return {
    positions: part.geometry.positions.map((value, index) => value * scale[index % 3] + translation[index % 3]),
    normals: part.geometry.normals.map((value, index) => value / scale[index % 3]),
    indices: part.geometry.indices,
  };
}

export function writeObj(file, parts, { raw = false } = {}) {
  const lines = ["# Generated for the 3D Modeling gallery example."];
  let faceIndex = 0;
  let vertexCount = 0;
  for (const part of parts) {
    lines.push(`o ${part.name}`);
    const geometry = bakeGeometry(part);
    for (let index = 0; index < geometry.indices.length; index += 3) {
      const ids = geometry.indices.slice(index, index + 3);
      const points = ids.map((id) => ({ x: geometry.positions[id * 3], y: geometry.positions[id * 3 + 1], z: geometry.positions[id * 3 + 2] }));
      const normals = ids.map((id) => ({ x: geometry.normals[id * 3], y: geometry.normals[id * 3 + 1], z: geometry.normals[id * 3 + 2] }));
      const faceNormal = normalize(cross(sub(points[1], points[0]), sub(points[2], points[0])));
      const offset = raw ? (faceIndex++ % 16) * 0.0008 : 0;
      const base = vertexCount + 1;
      points.forEach((point, vertexIndex) => {
        const p = add(point, mul(faceNormal, offset));
        const n = normalize(normals[vertexIndex]);
        lines.push(`v ${p.x} ${p.y} ${p.z}`);
        lines.push(`vn ${n.x} ${n.y} ${n.z}`);
      });
      lines.push(`f ${base}//${base} ${base + 1}//${base + 1} ${base + 2}//${base + 2}`);
      vertexCount += 3;
    }
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, lines.join("\n") + "\n");
}

export function writeBinaryStl(file, geometry) {
  const faceCount = geometry.indices.length / 3;
  const buffer = Buffer.alloc(84 + faceCount * 50);
  buffer.write("3D Modeling terrain", 0, "utf8");
  buffer.writeUInt32LE(faceCount, 80);
  let offset = 84;
  for (let index = 0; index < geometry.indices.length; index += 3) {
    const points = geometry.indices.slice(index, index + 3).map((id) => ({
      x: geometry.positions[id * 3],
      y: geometry.positions[id * 3 + 1],
      z: geometry.positions[id * 3 + 2],
    }));
    const normal = normalize(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    for (const value of [normal.x, normal.y, normal.z, ...points.flatMap((point) => [point.x, point.y, point.z])]) {
      buffer.writeFloatLE(value, offset);
      offset += 4;
    }
    buffer.writeUInt16LE(0, offset);
    offset += 2;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, buffer);
}

export function writeJson(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2) + "\n");
}

export function resolvePath(root, relative) {
  return resolve(root, relative);
}
