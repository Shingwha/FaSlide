import { invalidGeometry, unsupportedFormat } from "./errors";
import { faceNormal, finiteVec3, identity, multiply, transformNormal, transformPoint } from "./math";
import type { Face3D, Mat4, Part3D, Scene3D, Vec3 } from "./types";

interface GltfJson {
  asset?: { version?: string };
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: GltfNode[];
  meshes?: GltfMesh[];
  accessors?: GltfAccessor[];
  bufferViews?: GltfBufferView[];
  buffers?: { byteLength?: number }[];
  materials?: GltfMaterial[];
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  animations?: unknown[];
  skins?: unknown[];
}

interface GltfNode {
  name?: string;
  mesh?: number;
  children?: number[];
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}

interface GltfMesh {
  name?: string;
  primitives: GltfPrimitive[];
}

interface GltfPrimitive {
  attributes: { POSITION: number; NORMAL?: number; COLOR_0?: number };
  indices?: number;
  material?: number;
  mode?: number;
}

interface GltfAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: string;
  normalized?: boolean;
  sparse?: unknown;
}

interface GltfBufferView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
}

interface GltfMaterial {
  pbrMetallicRoughness?: {
    baseColorFactor?: [number, number, number, number];
    baseColorTexture?: unknown;
  };
}

const COMPONENT_SIZE: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function nodeMatrix(node: GltfNode): Mat4 {
  if (node.matrix !== undefined) {
    if (node.matrix.length !== 16 || !node.matrix.every(Number.isFinite)) throw invalidGeometry("GLB node matrix must contain 16 finite numbers.");
    return [...node.matrix];
  }
  const translation = node.translation ?? [0, 0, 0];
  const scale = node.scale ?? [1, 1, 1];
  const rotation = node.rotation ?? [0, 0, 0, 1];
  if (translation.length !== 3 || scale.length !== 3 || rotation.length !== 4 || ![...translation, ...scale, ...rotation].every(Number.isFinite)) {
    throw invalidGeometry("GLB node TRS values are invalid.");
  }
  const [x = 0, y = 0, z = 0, w = 1] = rotation;
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z;
  const wx = w * x, wy = w * y, wz = w * z;
  return [
    1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy), 0,
    2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx), 0,
    2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy), 0,
    translation[0]!, translation[1]!, translation[2]!, 1,
  ].map((value, index) => index >= 12 ? value : value * scale[Math.floor(index / 4)]!);
}

function readAccessor(gltf: GltfJson, binary: Uint8Array, accessorIndex: number): number[][] {
  const accessor = gltf.accessors?.[accessorIndex];
  if (!accessor || accessor.bufferView === undefined) throw invalidGeometry(`GLB accessor ${accessorIndex} is missing a bufferView.`);
  if (accessor.sparse !== undefined) throw unsupportedFormat("Sparse GLB accessors are not supported.");
  const view = gltf.bufferViews?.[accessor.bufferView];
  if (!view || view.buffer !== 0) throw unsupportedFormat(`GLB accessor ${accessorIndex} uses an unsupported external buffer.`);
  const components = TYPE_COMPONENTS[accessor.type];
  const componentSize = COMPONENT_SIZE[accessor.componentType];
  if (!components || !componentSize) throw unsupportedFormat(`GLB accessor ${accessorIndex} has an unsupported type.`);
  if (!Number.isInteger(accessor.count) || accessor.count < 0) throw invalidGeometry(`GLB accessor ${accessorIndex} has an invalid count.`);
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const stride = view.byteStride ?? components * componentSize;
  const end = start + Math.max(0, accessor.count - 1) * stride + components * componentSize;
  if (start < 0 || stride <= 0 || end > binary.byteLength) throw invalidGeometry(`GLB accessor ${accessorIndex} is out of bounds.`);
  const data = new DataView(binary.buffer, binary.byteOffset, binary.byteLength);
  const rows: number[][] = [];
  for (let item = 0; item < accessor.count; item++) {
    const row: number[] = [];
    for (let component = 0; component < components; component++) {
      const offset = start + item * stride + component * componentSize;
      let value: number;
      switch (accessor.componentType) {
        case 5120: value = data.getInt8(offset); break;
        case 5121: value = data.getUint8(offset); break;
        case 5122: value = data.getInt16(offset, true); break;
        case 5123: value = data.getUint16(offset, true); break;
        case 5125: value = data.getUint32(offset, true); break;
        case 5126: value = data.getFloat32(offset, true); break;
        default: throw unsupportedFormat(`GLB accessor ${accessorIndex} has unsupported componentType ${accessor.componentType}.`);
      }
      if (accessor.normalized) {
        if (accessor.componentType === 5120) value = Math.max(value / 127, -1);
        else if (accessor.componentType === 5121) value /= 255;
        else if (accessor.componentType === 5122) value = Math.max(value / 32767, -1);
        else if (accessor.componentType === 5123) value /= 65535;
      }
      if (!Number.isFinite(value)) throw invalidGeometry(`GLB accessor ${accessorIndex} contains a non-finite value.`);
      row.push(value);
    }
    rows.push(row);
  }
  return rows;
}

function vec3(row: number[] | undefined, label: string): Vec3 {
  if (!row || row.length < 3) throw invalidGeometry(`${label} is missing.`);
  const point = { x: row[0]!, y: row[1]!, z: row[2]! };
  if (!finiteVec3(point)) throw invalidGeometry(`${label} contains a non-finite value.`);
  return point;
}

function baseColor(material: GltfMaterial | undefined): [number, number, number, number] {
  if (material?.pbrMetallicRoughness?.baseColorTexture) throw unsupportedFormat("Textured GLB materials are not supported.");
  const color = material?.pbrMetallicRoughness?.baseColorFactor ?? [0.62, 0.62, 0.62, 1];
  if (color.length !== 4 || !color.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)) {
    throw invalidGeometry("GLB baseColorFactor must contain four values between 0 and 1.");
  }
  return color;
}

export function parseGlb(bytes: Uint8Array): Scene3D {
  if (bytes.byteLength < 20) throw invalidGeometry("GLB file is too small.");
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (header.getUint32(0, true) !== 0x46546c67) throw unsupportedFormat("Invalid GLB magic.");
  if (header.getUint32(4, true) !== 2) throw unsupportedFormat("Only GLB 2.0 is supported.");
  const declaredLength = header.getUint32(8, true);
  if (declaredLength > bytes.byteLength || declaredLength < 20) throw invalidGeometry("GLB file is truncated.");

  let offset = 12;
  let json: GltfJson | undefined;
  let binary: Uint8Array = new Uint8Array();
  while (offset + 8 <= declaredLength) {
    const length = header.getUint32(offset, true);
    const type = header.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = start + length;
    if (end > declaredLength) throw invalidGeometry("GLB chunk is truncated.");
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(bytes.subarray(start, end))) as GltfJson;
    else if (type === 0x004e4942) binary = bytes.subarray(start, end);
    offset = end;
  }
  if (!json) throw invalidGeometry("GLB JSON chunk is missing.");
  if (json.asset?.version !== "2.0") throw unsupportedFormat("Only GLB 2.0 is supported.");
  if (json.extensionsRequired?.length || json.extensionsUsed?.length || json.animations?.length || json.skins?.length) {
    throw unsupportedFormat("GLB extensions, skins, and animations are not supported.");
  }

  const parts: Part3D[] = [];
  const ids = new Map<string, number>();
  const visiting = new Set<number>();
  const partId = (value: string): string => {
    const count = (ids.get(value) ?? 0) + 1;
    ids.set(value, count);
    return count === 1 ? value : `${value}-${count}`;
  };
  const walk = (nodeIndex: number, parent: Mat4): void => {
    if (visiting.has(nodeIndex)) throw invalidGeometry("GLB node hierarchy contains a cycle.");
    const node = json!.nodes?.[nodeIndex];
    if (!node) throw invalidGeometry(`GLB node ${nodeIndex} is missing.`);
    visiting.add(nodeIndex);
    const world = multiply(parent, nodeMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = json!.meshes?.[node.mesh];
      if (!mesh) throw invalidGeometry(`GLB mesh ${node.mesh} is missing.`);
      const faces: Face3D[] = [];
      for (const primitive of mesh.primitives) {
        if ((primitive.mode ?? 4) !== 4) throw unsupportedFormat("Only triangle GLB primitives are supported.");
        const positions = readAccessor(json!, binary, primitive.attributes.POSITION);
        const normals = primitive.attributes.NORMAL === undefined ? undefined : readAccessor(json!, binary, primitive.attributes.NORMAL);
        const colors = primitive.attributes.COLOR_0 === undefined ? undefined : readAccessor(json!, binary, primitive.attributes.COLOR_0);
        const indices = primitive.indices === undefined ? positions.map((_, index) => [index]) : readAccessor(json!, binary, primitive.indices);
        if (indices.length % 3 !== 0) throw invalidGeometry("GLB triangle indices must be a multiple of three.");
        const materialColor = baseColor(primitive.material === undefined ? undefined : json!.materials?.[primitive.material]);
        for (let triangle = 0; triangle < indices.length; triangle += 3) {
          const vertexIndices = [indices[triangle]![0]!, indices[triangle + 1]![0]!, indices[triangle + 2]![0]!];
          if (!vertexIndices.every((index) => Number.isInteger(index) && index >= 0 && index < positions.length)) {
            throw invalidGeometry("GLB triangle index is out of range.");
          }
          const points = vertexIndices.map((index) => transformPoint(world, vec3(positions[index], "GLB position")));
          const suppliedNormal = normals?.[vertexIndices[0]!];
          const normal = suppliedNormal ? transformNormal(world, vec3(suppliedNormal, "GLB normal")) : faceNormal(points);
          const vertexColor = colors?.[vertexIndices[0]!];
          if (vertexColor && (vertexColor.length < 3 || vertexColor.length > 4 || !vertexColor.every((value) => value >= 0 && value <= 1))) {
            throw invalidGeometry("GLB COLOR_0 values must be between 0 and 1.");
          }
          const color: [number, number, number] = [
            vertexColor?.[0] ?? materialColor[0],
            vertexColor?.[1] ?? materialColor[1],
            vertexColor?.[2] ?? materialColor[2],
          ];
          faces.push({ points, normal, color, opacity: materialColor[3] * (vertexColor?.[3] ?? 1) });
        }
      }
      if (faces.length) {
        const name = node.name ?? mesh.name ?? `node-${nodeIndex}`;
        parts.push({ id: partId(name), name, faces });
      }
    }
    for (const child of node.children ?? []) walk(child, world);
    visiting.delete(nodeIndex);
  };

  const roots = json.scenes?.[json.scene ?? 0]?.nodes ?? json.nodes?.map((_, index) => index) ?? [];
  for (const root of roots) walk(root, identity());
  if (!parts.length) throw invalidGeometry("GLB contains no triangle geometry.");
  return { units: "meter", parts };
}
