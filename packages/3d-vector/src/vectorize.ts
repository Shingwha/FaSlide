import { Model3DError, clamp, dot, sceneBounds, type Face3D, type Part3D, type Scene3D, type Vec3 } from "@faslide/3d-core";
import { group, line, path, type AuthorChild, type Group, type HexColor, type PathCommand } from "@faslide/sdk";
import type { ResolvedModel3DView } from "@faslide/core";
import type { ResolvedModel3DStyle } from "@faslide/sdk";
import { cameraFacing, edgeDepthScale, faceOpacity, shadeFace } from "./shade";
import { resolveModel3DStyle } from "./style";
import { fitCamera, projectPoint, type Camera, type ProjectedPoint } from "./view";

export interface VectorizeModel3DOptions {
  id: string;
  scene: Scene3D;
  box: { width: number; height: number };
  objectFit?: "contain" | "cover";
  view?: ResolvedModel3DView;
  style?: ResolvedModel3DStyle;
  opacity?: number;
  name?: string;
}

interface EdgeRecord {
  a: Vec3;
  b: Vec3;
  normals: Vec3[];
  facing: boolean[];
}

interface DepthBuffer {
  width: number;
  height: number;
  data: Float32Array;
  owners: Int32Array;
}

function safeId(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-") || "part";
}

function commands(points: readonly ProjectedPoint[], closed = true): PathCommand[] {
  const out: PathCommand[] = points.map((point, index) => index === 0 ? { type: "M", x: point.x, y: point.y } : { type: "L", x: point.x, y: point.y });
  if (closed) out.push({ type: "Z" });
  return out;
}

function pointKey(point: Vec3): string {
  return `${point.x.toFixed(5)},${point.y.toFixed(5)},${point.z.toFixed(5)}`;
}

function edgeKey(a: Vec3, b: Vec3): string {
  const left = pointKey(a);
  const right = pointKey(b);
  return left < right ? `${left}|${right}` : `${right}|${left}`;
}

function collectEdges(faces: readonly Face3D[], camera: Camera): EdgeRecord[] {
  const edges = new Map<string, EdgeRecord>();
  for (const face of faces) {
    const facing = cameraFacing(face.normal, camera);
    for (let index = 0; index < face.points.length; index++) {
      const a = face.points[index]!;
      const b = face.points[(index + 1) % face.points.length]!;
      const key = edgeKey(a, b);
      const edge = edges.get(key);
      if (edge) {
        edge.normals.push(face.normal);
        edge.facing.push(facing);
      } else edges.set(key, { a, b, normals: [face.normal], facing: [facing] });
    }
  }
  return [...edges.values()];
}

function isFeatureEdge(edge: EdgeRecord, threshold: number): boolean {
  if (edge.normals.length === 1) return true;
  return Math.acos(clamp(Math.abs(dot(edge.normals[0]!, edge.normals[1]!)), -1, 1)) >= threshold;
}

function buildDepthBuffer(
  faces: readonly Face3D[],
  faceIds: ReadonlyMap<Face3D, number>,
  camera: Camera,
  box: { width: number; height: number },
  shouldRender: (face: Face3D) => boolean,
): DepthBuffer {
  const width = 640;
  const height = Math.max(80, Math.min(400, Math.round(width * box.height / Math.max(1, box.width))));
  const data = new Float32Array(width * height).fill(-Infinity);
  const owners = new Int32Array(width * height).fill(-1);
  for (const face of faces) {
    if (!shouldRender(face)) continue;
    const faceId = faceIds.get(face) ?? -1;
    const points = face.points.map((point) => projectPoint(point, camera));
    for (let triangle = 1; triangle + 1 < points.length; triangle++) {
      const [a, b, c] = [points[0]!, points[triangle]!, points[triangle + 1]!];
      const denominator = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
      if (Math.abs(denominator) < 1e-8) continue;
      const minX = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x) / box.width * width));
      const maxX = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x) / box.width * width));
      const minY = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y) / box.height * height));
      const maxY = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y) / box.height * height));
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const px = (x + 0.5) / width * box.width;
          const py = (y + 0.5) / height * box.height;
          const w0 = ((b.y - c.y) * (px - c.x) + (c.x - b.x) * (py - c.y)) / denominator;
          const w1 = ((c.y - a.y) * (px - c.x) + (a.x - c.x) * (py - c.y)) / denominator;
          const w2 = 1 - w0 - w1;
          if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue;
          const depth = w0 * a.depth + w1 * b.depth + w2 * c.depth;
          const index = y * width + x;
          if (depth > data[index]!) {
            data[index] = depth;
            owners[index] = faceId;
          }
        }
      }
    }
  }
  return { width, height, data, owners };
}

function depthAt(buffer: DepthBuffer, point: ProjectedPoint, box: { width: number; height: number }): number {
  const x = Math.max(0, Math.min(buffer.width - 1, Math.floor(point.x / box.width * buffer.width)));
  const y = Math.max(0, Math.min(buffer.height - 1, Math.floor(point.y / box.height * buffer.height)));
  return buffer.data[y * buffer.width + x] ?? -Infinity;
}

function ownerAt(buffer: DepthBuffer, point: ProjectedPoint, box: { width: number; height: number }): number {
  const x = Math.max(0, Math.min(buffer.width - 1, Math.floor(point.x / box.width * buffer.width)));
  const y = Math.max(0, Math.min(buffer.height - 1, Math.floor(point.y / box.height * buffer.height)));
  return buffer.owners[y * buffer.width + x] ?? -1;
}

function visibilityRatio(points: readonly ProjectedPoint[], faceId: number, buffer: DepthBuffer, box: { width: number; height: number }): number {
  if (points.length < 3) return 0;
  const [a, b, c] = points;
  const divisions = 4;
  let visible = 0;
  let total = 0;
  for (let i = 0; i <= divisions; i++) {
    for (let j = 0; j + i <= divisions; j++) {
      const u = i / divisions;
      const v = j / divisions;
      const w = 1 - u - v;
      const point = {
        x: a!.x * w + b!.x * u + c!.x * v,
        y: a!.y * w + b!.y * u + c!.y * v,
        depth: a!.depth * w + b!.depth * u + c!.depth * v,
      };
      total++;
      if (ownerAt(buffer, point, box) === faceId) visible++;
    }
  }
  return total ? visible / total : 0;
}

function visibleFragments(
  points: readonly ProjectedPoint[],
  faceId: number,
  buffer: DepthBuffer,
  box: { width: number; height: number },
): ProjectedPoint[][] {
  if (points.length < 3) return [];
  const ratio = visibilityRatio(points, faceId, buffer, box);
  if (ratio < 0.08) return [];
  return [[...points]];
}

function visibleSegments(edge: EdgeRecord, camera: Camera, buffer: DepthBuffer, box: { width: number; height: number }): Array<{ a: ProjectedPoint; b: ProjectedPoint }> {
  const samples = 20;
  const points = Array.from({ length: samples + 1 }, (_, index) => {
    const t = index / samples;
    return projectPoint({
      x: edge.a.x + (edge.b.x - edge.a.x) * t,
      y: edge.a.y + (edge.b.y - edge.a.y) * t,
      z: edge.a.z + (edge.b.z - edge.a.z) * t,
    }, camera);
  });
  const tolerance = camera.distance * 0.002;
  const visible = points.map((point) => {
    const depth = depthAt(buffer, point, box);
    return depth === -Infinity || point.depth >= depth - tolerance;
  });
  const segments: Array<{ a: ProjectedPoint; b: ProjectedPoint }> = [];
  let start: ProjectedPoint | undefined;
  for (let index = 0; index < points.length; index++) {
    if (visible[index] && !start) start = points[index]!;
    if ((!visible[index] || index === points.length - 1) && start) {
      const end = points[index]!;
      if (Math.hypot(end.x - start.x, end.y - start.y) > 0.4) segments.push({ a: start, b: end });
      start = undefined;
    }
  }
  return segments;
}

function applyView(scene: Scene3D, view: ResolvedModel3DView): { scene: Scene3D; unknownParts: string[] } {
  const known = new Set(scene.parts.map((part) => part.id));
  const unknownParts = (view.parts ?? []).filter((id) => !known.has(id)).sort();
  const selected = view.parts ? scene.parts.filter((part) => view.parts!.includes(part.id)) : scene.parts;
  if (!selected.length) throw new Model3DError("MODEL_VIEW_INVALID", "model3D view does not select any known parts.");
  const parts = selected.map((part) => {
    const offset = typeof view.explode === "number"
      ? { x: (part.explode?.x ?? 0) * view.explode, y: (part.explode?.y ?? 0) * view.explode, z: (part.explode?.z ?? 0) * view.explode }
      : view.explode[part.id] ?? { x: 0, y: 0, z: 0 };
    return {
      ...part,
      faces: part.faces.map((face) => ({
        ...face,
        points: face.points.map((point) => ({ x: point.x + offset.x, y: point.y + offset.y, z: point.z + offset.z })),
      })),
    };
  });
  return { scene: { ...scene, parts }, unknownParts };
}

function shapePath(id: string, box: { width: number; height: number }, points: readonly ProjectedPoint[], color: HexColor, opacity: number) {
  return path({
    id,
    box: [0, 0, box.width, box.height],
    viewBox: { width: box.width, height: box.height },
    commands: commands(points),
    style: { fill: { color, opacity }, stroke: "none" },
  });
}

function convexHull(points: readonly ProjectedPoint[]): ProjectedPoint[] {
  if (points.length < 3) return [];
  const sorted = [...points].sort((left, right) => left.x - right.x || left.y - right.y);
  const cross = (a: ProjectedPoint, b: ProjectedPoint, c: ProjectedPoint) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const lower: ProjectedPoint[] = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: ProjectedPoint[] = [];
  for (const point of [...sorted].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, point) <= 0) upper.pop();
    upper.push(point);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function renderScreenShadow(id: string, scene: Scene3D, camera: Camera, box: { width: number; height: number }, style: ReturnType<typeof resolveModel3DStyle>): AuthorChild[] {
  if (style.shadow.opacity <= 0 || style.shadow.layers <= 0) return [];
  const projected = scene.parts.flatMap((part) => part.faces.flatMap((face) => face.points.map((point) => projectPoint(point, camera))));
  const hull = convexHull(projected);
  if (hull.length < 3) return [];
  const center = {
    x: hull.reduce((sum, point) => sum + point.x, 0) / hull.length,
    y: hull.reduce((sum, point) => sum + point.y, 0) / hull.length,
    depth: 0,
  };
  return Array.from({ length: style.shadow.layers }, (_, layer) => {
    const amount = (layer + 1) / style.shadow.layers;
    const spread = 1 + style.shadow.spread * amount * 0.012;
    const points = hull.map((point) => ({
      x: center.x + (point.x - center.x) * spread + style.shadow.offsetX * amount,
      y: center.y + (point.y - center.y) * spread + style.shadow.offsetY * amount,
      depth: point.depth,
    }));
    return shapePath(`${id}:shadow:${layer}`, box, points, style.shadow.color, style.shadow.opacity * (1 - amount * 0.72));
  });
}

function renderGroundShadow(id: string, scene: Scene3D, camera: Camera, box: { width: number; height: number }, style: ReturnType<typeof resolveModel3DStyle>): AuthorChild[] {
  if (!style.shadow.ground.enabled || style.shadow.ground.opacity <= 0 || style.shadow.ground.layers <= 0) return [];
  const bounds = sceneBounds(scene);
  const centerX = (bounds.min.x + bounds.max.x) / 2;
  const centerZ = (bounds.min.z + bounds.max.z) / 2;
  const radiusX = Math.max(0.05, (bounds.max.x - bounds.min.x) * 0.55) * style.shadow.ground.scale;
  const radiusZ = Math.max(0.05, (bounds.max.z - bounds.min.z) * 0.55) * style.shadow.ground.scale;
  return Array.from({ length: style.shadow.ground.layers }, (_, layer) => {
    const amount = (layer + 1) / style.shadow.ground.layers;
    const points = Array.from({ length: 49 }, (_, index) => {
      const angle = index / 48 * Math.PI * 2;
      return projectPoint({
        x: centerX + Math.cos(angle) * radiusX * (1 + amount * 0.12),
        y: bounds.min.y - 0.02,
        z: centerZ + Math.sin(angle) * radiusZ * (1 + amount * 0.12),
      }, camera);
    });
    return shapePath(`${id}:ground-shadow:${layer}`, box, points, style.shadow.color, style.shadow.ground.opacity * (1 - amount * 0.7));
  });
}

function renderPart(
  id: string,
  part: Part3D,
  partIndex: number,
  camera: Camera,
  box: { width: number; height: number },
  style: ReturnType<typeof resolveModel3DStyle>,
  depthBuffer: DepthBuffer,
  faceIds: ReadonlyMap<Face3D, number>,
): Group {
  const partId = `${id}:part:${safeId(part.id)}`;
  const faces = style.material.backfaceCull ? part.faces.filter((face) => cameraFacing(face.normal, camera)) : part.faces;
  const ordered = faces.map((face, index) => {
    const depths = face.points.map((point) => projectPoint(point, camera).depth);
    return {
      face,
      index,
      depth: depths.reduce((sum, value) => sum + value, 0) / depths.length,
      sortDepth: Math.min(...depths),
    };
  }).sort((left, right) => left.sortDepth - right.sortDepth);
  const useHsr = style.surface.mode !== "xray" && style.material.opacity >= 0.999;
  const children: AuthorChild[] = ordered.flatMap(({ face, index, depth }) => {
    const projected = face.points.map((point) => projectPoint(point, camera));
    const faceId = faceIds.get(face) ?? -1;
    const color = shadeFace(face, part, partIndex, style, camera, depth);
    const opacity = faceOpacity(face, part, style);
    const fragments: ProjectedPoint[][] = [];
    for (let triangle = 1; triangle + 1 < projected.length; triangle++) {
      const points = [projected[0]!, projected[triangle]!, projected[triangle + 1]!];
      fragments.push(...(useHsr && opacity >= 0.999
        ? visibleFragments(points, faceId, depthBuffer, box)
        : [points]));
    }
    return fragments.map((fragment, fragmentIndex) => shapePath(
      `${partId}:face:${index}:${fragmentIndex}`,
      box,
      fragment,
      color,
      opacity,
    ));
  });

  if (style.edges.mode !== "none" && style.edges.width > 0 && style.edges.opacity > 0) {
    for (const edge of collectEdges(faces, camera)) {
      const feature = isFeatureEdge(edge, style.edges.featureAngle);
      const silhouette = edge.facing.includes(true) && edge.facing.includes(false);
      if (style.edges.mode === "feature" && !feature && !(style.edges.silhouette && silhouette)) continue;
      const segments = style.edges.hiddenLines
        ? visibleSegments(edge, camera, depthBuffer, box)
        : [{ a: projectPoint(edge.a, camera), b: projectPoint(edge.b, camera) }];
      for (const segment of segments) {
        const depth = (segment.a.depth + segment.b.depth) / 2;
        children.push(line({
          id: `${partId}:edge:${children.length}`,
          from: [segment.a.x, segment.a.y],
          to: [segment.b.x, segment.b.y],
          style: {
            stroke: {
              color: style.edges.color,
              width: style.edges.width * edgeDepthScale(depth, camera, style),
              opacity: style.edges.opacity * (1 - style.edges.depthWeight * 0.18 * clamp(depth / camera.distance, -1, 1)),
            },
          },
        }));
      }
    }
  }
  return group({ id: partId, name: part.label ?? part.name, box: [0, 0, box.width, box.height], children });
}

export function vectorizeModel3D(options: VectorizeModel3DOptions): Group {
  const style = options.style ?? resolveModel3DStyle();
  const viewed = applyView(options.scene, options.view ?? {
    angle: { yaw: -0.55, pitch: 0.32, roll: 0 },
    projection: "orthographic",
    explode: 0,
  });
  const camera = fitCamera(viewed.scene, options.view ?? {
    angle: { yaw: -0.55, pitch: 0.32, roll: 0 },
    projection: "orthographic",
    explode: 0,
  }, options.box, options.objectFit ?? "contain");
  const allFaces = viewed.scene.parts.flatMap((part) => part.faces);
  const faceIds = new Map<Face3D, number>(allFaces.map((face, index) => [face, index]));
  const shouldRender = (face: Face3D) => !style.material.backfaceCull || cameraFacing(face.normal, camera);
  const depthBuffer = buildDepthBuffer(allFaces, faceIds, camera, options.box, shouldRender);
  const children: AuthorChild[] = [
    ...renderGroundShadow(options.id, viewed.scene, camera, options.box, style),
    ...renderScreenShadow(options.id, viewed.scene, camera, options.box, style),
  ];
  const orderedParts = viewed.scene.parts.map((part, index) => ({
    part,
    index,
    depth: part.faces.reduce((sum, face) => sum + face.points.reduce((faceSum, point) => faceSum + projectPoint(point, camera).depth, 0) / face.points.length, 0) / part.faces.length,
  })).sort((left, right) => left.depth - right.depth);
  for (const { part, index } of orderedParts) {
    children.push(renderPart(options.id, part, index, camera, options.box, style, depthBuffer, faceIds));
  }
  return group({
    id: options.id,
    ...(options.name ? { name: options.name } : {}),
    ...(options.opacity !== undefined ? { opacity: options.opacity } : {}),
    box: [0, 0, options.box.width, options.box.height],
    children,
  });
}
