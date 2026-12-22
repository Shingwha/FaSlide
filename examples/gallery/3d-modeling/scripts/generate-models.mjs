import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  box,
  cone,
  cylinder,
  mergeMeshes,
  octahedron,
  pyramid,
  resolvePath,
  rod,
  sphere,
  terrain,
  torus,
  wedge,
  writeBinaryStl,
  writeGlb,
  writeJson,
  writeObj,
} from "./model-lib.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const assets = resolvePath(root, "assets");

const primitives = [
  { name: "cube", geometry: box(1.2, 1.2, 1.2), color: "#2563EB" },
  { name: "sphere", geometry: sphere(0.8, 28, 16), color: "#0D9488" },
  { name: "cylinder", geometry: cylinder(0.62, 1.35, 28), color: "#7C3AED" },
  { name: "cone", geometry: cone(0.72, 1.35, 28), color: "#D97706" },
  { name: "torus", geometry: torus(0.72, 0.24, 40, 14), color: "#E11D48" },
  { name: "wedge", geometry: wedge(1.25, 1.1, 1.1), color: "#0891B2" },
  { name: "pyramid", geometry: pyramid(1.25, 1.25, 1.25), color: "#64748B" },
];
writeGlb(resolvePath(assets, "primitives.glb"), primitives);
writeJson(resolvePath(assets, "primitives.meta.json"), {
  units: "meter",
  parts: Object.fromEntries(primitives.map((part) => [part.name, { label: part.name[0].toUpperCase() + part.name.slice(1), color: part.color }])),
});

const latticeNodes = [];
const latticeBonds = [];
for (const x of [-1, 0, 1]) {
  for (const y of [-1, 0, 1]) {
    for (const z of [-1, 0, 1]) {
      latticeNodes.push({ name: "nodes", geometry: octahedron(0.13), translation: [x, y, z] });
      if (x < 1) latticeBonds.push({ name: "bonds", geometry: rod({ x, y, z }, { x: x + 1, y, z }, 0.035, 6) });
      if (y < 1) latticeBonds.push({ name: "bonds", geometry: rod({ x, y, z }, { x, y: y + 1, z }, 0.035, 6) });
      if (z < 1) latticeBonds.push({ name: "bonds", geometry: rod({ x, y, z }, { x, y, z: z + 1 }, 0.035, 6) });
    }
  }
}
const nodeGeometries = latticeNodes.map((part) => ({
  positions: part.geometry.positions.map((value, index) => value + part.translation[index % 3]),
  normals: part.geometry.normals,
  indices: part.geometry.indices,
}));
writeObj(resolvePath(assets, "lattice.obj"), [
  { name: "nodes", geometry: mergeMeshes(nodeGeometries) },
  { name: "bonds", geometry: mergeMeshes(latticeBonds.map((part) => part.geometry)) },
]);
writeJson(resolvePath(assets, "lattice.meta.json"), {
  units: "meter",
  parts: {
    nodes: { label: "Lattice Nodes", color: "#0D9488" },
    bonds: { label: "Lattice Bonds", color: "#94A3B8" },
  },
});

const ground = terrain(4.4, 30, (x, z) => Math.sin(x * 1.6) * Math.cos(z * 1.25) * 0.42 + Math.sin((x + z) * 0.8) * 0.16);
writeBinaryStl(resolvePath(assets, "terrain.stl"), ground);
writeJson(resolvePath(assets, "terrain.meta.json"), { units: "meter", parts: { stl: { label: "Terrain", color: "#0D9488" } } });
const hexToRgb = (hex) => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
};
const landscapeColors = {
  low: hexToRgb("#0D9488"),
  mid: hexToRgb("#2DD4BF"),
  high: hexToRgb("#99F6E4"),
};
const landscapeVertexColors = [];
for (let index = 0; index < ground.indices.length; index += 3) {
  const ids = ground.indices.slice(index, index + 3);
  const height = ids.reduce((sum, id) => sum + ground.positions[id * 3 + 1], 0) / 3;
  const color = height < -0.08 ? landscapeColors.low : height < 0.16 ? landscapeColors.mid : landscapeColors.high;
  for (let vertex = 0; vertex < 3; vertex++) landscapeVertexColors.push(...color);
}
writeGlb(resolvePath(assets, "landscape.glb"), [{
  name: "landscape",
  geometry: ground,
  vertexColors: landscapeVertexColors,
  color: "#FFFFFF",
}]);
writeJson(resolvePath(assets, "landscape.meta.json"), {
  units: "meter",
  preserveTriangles: true,
  parts: { landscape: { label: "Landscape", color: "#0F766E" } },
});

const faceCount = (parts) => parts.reduce((sum, part) => sum + part.geometry.indices.length / 3, 0);
console.log(JSON.stringify({
  primitives: { parts: primitives.length, faces: faceCount(primitives) },
  lattice: { parts: 2, faces: faceCount(latticeNodes) + faceCount(latticeBonds) },
  terrain: { parts: 1, faces: ground.indices.length / 3 },
  landscape: { parts: 1, faces: ground.indices.length / 3 },
}, null, 2));
