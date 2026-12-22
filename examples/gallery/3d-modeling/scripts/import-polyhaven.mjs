import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { optimizeScene, parseGlb } from "@faslide/3d-core";
import { writeGlb, writeJson } from "./model-lib.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const assets = resolve(root, "assets");

const models = [
  {
    id: "adjustable_wrench",
    name: "Adjustable Wrench",
    targetTriangles: 4800,
    colors: { adjustable_wrench_jaw: "#94A3B8", adjustable_wrench_nut: "#64748B", adjustable_wrench: "#92400E" },
    explode: { adjustable_wrench_jaw: [0.18, 0, 0], adjustable_wrench_nut: [0, 0, 0.18], adjustable_wrench: [-0.18, 0, 0] },
  },
  {
    id: "medical_box",
    name: "Medical Box",
    colors: {
      medical_box: "#657A3D",
      medical_box_lid: "#7C8F4A",
      medical_box_latch: "#B7791F",
      medical_box_handle: "#92400E",
      medical_box_latch_rings: "#CBD5E1",
    },
    explode: { medical_box_lid: [0, 0.28, 0], medical_box_latch: [0, 0.12, 0.22], medical_box_handle: [0, 0.18, 0.28], medical_box_latch_rings: [0, 0.12, 0.22] },
  },
  {
    id: "ammo_box",
    name: "Ammo Box",
    colors: {
      ammo_box: "#4B5D3A",
      ammo_box_latch: "#B7791F",
      ammo_box_handle: "#334155",
      ammo_box_handle_ring_a: "#94A3B8",
      ammo_box_handle_ring_b: "#94A3B8",
    },
    explode: { ammo_box_handle: [0, 0.3, 0], ammo_box_latch: [0, 0.12, 0.22], ammo_box_handle_ring_a: [0, 0.22, 0.12], ammo_box_handle_ring_b: [0, 0.22, -0.12] },
  },
  {
    id: "vintage_oil_lamp",
    name: "Vintage Oil Lamp",
    targetTriangles: 4800,
    colors: { vintage_oil_lamp_glass: "#7DD3FC", vintage_oil_lamp: "#475569", vintage_oil_lamp_flame: "#F59E0B" },
    opacity: { vintage_oil_lamp_glass: 0.32 },
    explode: { vintage_oil_lamp_glass: [0, 0.22, 0], vintage_oil_lamp_flame: [0, 0.38, 0] },
  },
];

function buildGlb(json, binary) {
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
  return Buffer.concat([header, jsonHeader, jsonChunk, binaryHeader, binaryChunk]);
}

function clusterTriangles(geometry, targetTriangles) {
  const bounds = geometry.positions.reduce((acc, value, index) => {
    const axis = index % 3;
    acc.min[axis] = Math.min(acc.min[axis], value);
    acc.max[axis] = Math.max(acc.max[axis], value);
    return acc;
  }, { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
  const diagonal = Math.hypot(...bounds.max.map((value, axis) => value - bounds.min[axis]));
  const cluster = (cell) => {
    const map = new Map();
    const positions = [];
    const normals = [];
    const remap = [];
    for (let index = 0; index < geometry.positions.length; index += 3) {
      const point = geometry.positions.slice(index, index + 3);
      const key = point.map((value, axis) => Math.floor((value - bounds.min[axis]) / cell)).join(",");
      let id = map.get(key);
      if (id === undefined) {
        id = positions.length / 3;
        map.set(key, id);
        positions.push(...point);
        normals.push(0, 0, 0);
      }
      const normal = geometry.normals.slice(index, index + 3);
      for (let axis = 0; axis < 3; axis++) normals[id * 3 + axis] += normal[axis];
      remap.push(id);
    }
    const indices = [];
    for (let index = 0; index < geometry.indices.length; index += 3) {
      const triangle = geometry.indices.slice(index, index + 3).map((id) => remap[id]);
      if (new Set(triangle).size === 3) indices.push(...triangle);
    }
    for (let index = 0; index < normals.length; index += 3) {
      const length = Math.hypot(normals[index], normals[index + 1], normals[index + 2]) || 1;
      normals[index] /= length;
      normals[index + 1] /= length;
      normals[index + 2] /= length;
    }
    return { positions, normals, indices };
  };
  let low = diagonal * 0.00001;
  let high = diagonal * 0.2;
  let best = cluster(high);
  for (let iteration = 0; iteration < 24; iteration++) {
    const middle = (low + high) / 2;
    const candidate = cluster(middle);
    if (candidate.indices.length / 3 <= targetTriangles) {
      best = candidate;
      high = middle;
    } else {
      low = middle;
    }
  }
  return best;
}

function sceneToParts(scene, config) {
  const perPartTarget = config.targetTriangles ? Math.floor(config.targetTriangles / scene.parts.length) : undefined;
  return scene.parts.map((part) => {
    const positions = [];
    const normals = [];
    const indices = [];
    for (const face of part.faces) {
      const base = positions.length / 3;
      for (const point of face.points) {
        positions.push(point.x, point.y, point.z);
        normals.push(face.normal.x, face.normal.y, face.normal.z);
      }
      for (let index = 1; index + 1 < face.points.length; index++) {
        indices.push(base, base + index, base + index + 1);
      }
    }
    return {
      name: part.id,
      geometry: perPartTarget ? clusterTriangles({ positions, normals, indices }, perPartTarget) : { positions, normals, indices },
      color: config.colors[part.id] ?? "#2563EB",
      ...(config.opacity?.[part.id] !== undefined ? { opacity: config.opacity[part.id] } : {}),
    };
  });
}

mkdirSync(assets, { recursive: true });
for (const config of models) {
  const gltfUrl = `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/${config.id}/${config.id}_1k.gltf`;
  const gltfResponse = await fetch(gltfUrl);
  if (!gltfResponse.ok) throw new Error(`Failed to download ${config.id}: ${gltfResponse.status}`);
  const source = await gltfResponse.json();
  const bufferUrl = new URL(source.buffers[0].uri, gltfUrl).href;
  const bufferResponse = await fetch(bufferUrl);
  if (!bufferResponse.ok) throw new Error(`Failed to download ${config.id} buffer: ${bufferResponse.status}`);
  const binary = Buffer.from(await bufferResponse.arrayBuffer());

  const stripped = structuredClone(source);
  delete stripped.images;
  delete stripped.textures;
  delete stripped.samplers;
  delete stripped.extensionsUsed;
  delete stripped.extensionsRequired;
  for (const material of stripped.materials ?? []) {
    delete material.normalTexture;
    delete material.occlusionTexture;
    delete material.emissiveTexture;
    delete material.extensions;
    material.pbrMetallicRoughness = { baseColorFactor: [0.6, 0.6, 0.6, 1] };
  }
  stripped.buffers = [{ byteLength: binary.byteLength }];

  const parsed = parseGlb(new Uint8Array(buildGlb(stripped, binary)));
  for (const part of parsed.parts) part.color = config.colors[part.id] ?? part.color;
  const optimized = optimizeScene(parsed, { mergeCoplanar: true, maxFaces: 5000, maxParts: 256 });
  const parts = sceneToParts(optimized, config);
  writeGlb(resolve(assets, `${config.id}.glb`), parts);
  writeJson(resolve(assets, `${config.id}.meta.json`), {
    units: "meter",
    parts: Object.fromEntries(parts.map((part) => [part.name, {
      label: part.name.split("_").map((word) => word[0].toUpperCase() + word.slice(1)).join(" "),
      color: part.color,
      ...(config.opacity?.[part.name] !== undefined ? { opacity: config.opacity[part.name] } : {}),
      explode: config.explode?.[part.name] ?? [0, 0, 0],
    }])),
  });
  console.log(JSON.stringify({ model: config.id, parts: parts.length, faces: parts.reduce((sum, part) => sum + part.geometry.indices.length / 3, 0) }));
}
