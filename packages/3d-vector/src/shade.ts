import { cameraDirection, type Camera } from "./view";
import { clamp, dot, normalize, type Face3D, type Part3D, type Vec3 } from "@faslide/3d-core";
import type { HexColor, ResolvedModel3DStyle } from "@faslide/sdk";

export function hexToRgb(color: string): [number, number, number] {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return [0.2, 0.2, 0.2];
  const value = Number.parseInt(match[1]!, 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export function toHex(rgb: readonly number[]): HexColor {
  return `#${rgb.map((channel) => Math.round(clamp(channel, 0, 1) * 255).toString(16).padStart(2, "0")).join("")}`;
}

function mix(left: readonly number[], right: readonly number[], amount: number): number[] {
  return left.map((channel, index) => channel + ((right[index] ?? channel) - channel) * amount);
}

function baseColor(face: Face3D, part: Part3D, partIndex: number, style: ResolvedModel3DStyle): number[] {
  if (style.surface.mode === "clay") return [0.68, 0.68, 0.68];
  if (style.surface.mode === "xray") return [0.32, 0.45, 0.62];
  if (style.color.mode === "source") return [...face.color];
  if (style.color.mode === "mono") {
    const gray = face.color[0]! * 0.2126 + face.color[1]! * 0.7152 + face.color[2]! * 0.0722;
    return [gray, gray, gray];
  }
  return hexToRgb(part.color ?? style.color.palette[partIndex % style.color.palette.length]!);
}

export function shadeFace(
  face: Face3D,
  part: Part3D,
  partIndex: number,
  style: ResolvedModel3DStyle,
  camera: Camera,
  depth: number,
): HexColor {
  const normal = normalize(face.normal);
  const key = Math.max(0, dot(normal, normalize(style.lighting.key)));
  const fill = Math.max(0, dot(normal, normalize(style.lighting.fill)));
  const viewNormal = cameraDirection(normal, camera);
  const rim = Math.pow(1 - Math.abs(viewNormal.z), 2) * Math.max(0, dot(normal, normalize(style.lighting.rim)));
  const half = normalize({ x: style.lighting.key.x, y: style.lighting.key.y, z: style.lighting.key.z + 1 });
  const specular = Math.pow(Math.max(0, dot(normal, half)), style.lighting.shininess) * style.lighting.specular;
  const raw = style.lighting.ambient + key * style.lighting.keyIntensity + fill * style.lighting.fillIntensity + rim * style.lighting.rimIntensity;
  const steps = Math.max(1, style.material.shadeSteps);
  const illumination = Math.round(clamp(raw, 0, 1.3) * steps) / steps;
  let color = baseColor(face, part, partIndex, style).map((channel) => channel * illumination);
  color = mix(color, [1, 1, 1], clamp(specular, 0, 0.35));
  if (style.atmosphere.density > 0) {
    const fog = clamp(depth / camera.distance + 0.5, 0, 1) * style.atmosphere.density;
    color = mix(color, hexToRgb(style.atmosphere.color), fog);
  }
  return toHex(color);
}

export function faceOpacity(face: Face3D, part: Part3D, style: ResolvedModel3DStyle): number {
  return clamp(face.opacity * (part.opacity ?? 1) * style.material.opacity, 0, 1);
}

export function edgeDepthScale(depth: number, camera: Camera, style: ResolvedModel3DStyle): number {
  const normalized = clamp(depth / camera.distance, -1, 1);
  return 1 + style.edges.depthWeight * normalized;
}

export function cameraFacing(normal: Vec3, camera: Camera): boolean {
  return cameraDirection(normal, camera).z > 0;
}
