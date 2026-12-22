import { ellipse, path, type AuthorChild, type AuthorChildren, type ColorValue, type PathCommand } from "@faslide/sdk";
import { clamp, cross, dot, grayscale, lerp, normalize, sub, type Vec3 } from "./math";
import { projectPoint, type Camera, type ProjectedPoint } from "./projection";

export interface Face {
  points: readonly Vec3[];
  tone?: number;
  opacity?: number;
  stroke?: ColorValue;
  strokeWidth?: number;
}

export interface RenderFacesOptions {
  id: string;
  faces: readonly Face[];
  camera: Camera;
  light?: Vec3;
  toneRange?: readonly [number, number];
  opacity?: number;
  outline?: boolean;
  wireframe?: boolean;
  outlineColor?: ColorValue;
  outlineWidth?: number;
}

interface DepthFace {
  face: Face;
  depth: number;
  index: number;
}

function faceTone(face: Face, light: Vec3, range: readonly [number, number]): number {
  if (face.tone !== undefined) return face.tone;
  if (face.points.length < 3) return lerp(range[0], range[1], 0.5);
  const normal = normalize(cross(sub(face.points[1]!, face.points[0]!), sub(face.points[2]!, face.points[0]!)));
  const illumination = Math.abs(dot(normal, normalize(light)));
  return lerp(range[0], range[1], illumination);
}

function commandsFor(points: readonly ProjectedPoint[], closed: boolean): PathCommand[] {
  const commands: PathCommand[] = points.map((point, index) => index === 0
    ? { type: "M", x: point.x, y: point.y }
    : { type: "L", x: point.x, y: point.y });
  if (closed) commands.push({ type: "Z" });
  return commands;
}

export function renderFaces({ id, faces, camera, light = { x: -0.4, y: 0.8, z: 0.6 }, toneRange = [0.12, 0.92], opacity = 1, outline = false, wireframe = false, outlineColor = "#777777", outlineWidth = 0.8 }: RenderFacesOptions): AuthorChildren {
  const ordered: DepthFace[] = faces.map((face, index) => ({
    face,
    index,
    depth: face.points.reduce((sum, point) => sum + projectPoint(point, camera).depth, 0) / Math.max(1, face.points.length),
  })).sort((left, right) => left.depth - right.depth);

  return ordered.map(({ face, index }) => {
    const projected = face.points.map((point) => projectPoint(point, camera));
    const tone = faceTone(face, light, toneRange);
    const stroke = face.stroke ?? (outline ? outlineColor : "none");
    return path({
      id: `${id}-face-${index}`,
      frame: [0, 0, 1280, 720],
      viewBox: { width: 1280, height: 720 },
      commands: commandsFor(projected, true),
      style: {
        fill: wireframe ? "none" : { color: grayscale(tone), opacity: face.opacity ?? opacity },
        stroke: stroke === "none" ? "none" : { color: stroke, width: face.strokeWidth ?? outlineWidth, opacity: face.opacity ?? opacity },
      },
    });
  });
}

export interface RenderPolylineOptions {
  id: string;
  points: readonly Vec3[];
  camera: Camera;
  color: ColorValue;
  width?: number;
  opacity?: number;
  closed?: boolean;
  dasharray?: string;
}

export function renderPolyline({ id, points, camera, color, width = 1, opacity = 1, closed = false, dasharray }: RenderPolylineOptions): AuthorChild {
  const projected = points.map((point) => projectPoint(point, camera));
  return path({
    id,
    frame: [0, 0, 1280, 720],
    viewBox: { width: 1280, height: 720 },
    commands: commandsFor(projected, closed),
    style: {
      fill: "none",
      stroke: { color, width, opacity, ...(dasharray ? { dasharray } : {}) },
    },
  });
}

export interface Dot3D {
  point: Vec3;
  radius: number;
  opacity?: number;
  tone?: number;
}

export function renderDots({ id, dots, camera, color = "#0B0B0B", opacity = 1 }: { id: string; dots: readonly Dot3D[]; camera: Camera; color?: ColorValue; opacity?: number }): AuthorChildren {
  return dots
    .map((dot, index) => ({ dot, index, projected: projectPoint(dot.point, camera) }))
    .sort((left, right) => left.projected.depth - right.projected.depth)
    .map(({ dot, index, projected }) => {
      const depthScale = camera.perspective ? clamp(1 + projected.depth / 1400, 0.65, 1.5) : 1;
      const radius = dot.radius * depthScale;
      return ellipse({
        id: `${id}-dot-${index}`,
        frame: [projected.x - radius, projected.y - radius, radius * 2, radius * 2],
        style: { fill: { color: dot.tone === undefined ? color : grayscale(dot.tone), opacity: dot.opacity ?? opacity }, stroke: "none" },
      });
    });
}

export function groundShadow({ id, cx, cy, rx, ry, opacity = 0.08, color = "#000000" }: { id: string; cx: number; cy: number; rx: number; ry: number; opacity?: number; color?: ColorValue }): AuthorChild {
  return ellipse({
    id,
    frame: [cx - rx, cy - ry, rx * 2, ry * 2],
    style: { fill: { color, opacity }, stroke: "none" },
  });
}
