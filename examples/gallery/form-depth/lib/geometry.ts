import { TAU, add, type Vec3 } from "./math";
import type { Face } from "./render";

export function boxFaces(center: Vec3, size: Vec3): Face[] {
  const x = size.x / 2;
  const y = size.y / 2;
  const z = size.z / 2;
  const vertices: Vec3[] = [
    { x: -x, y: -y, z: -z },
    { x: x, y: -y, z: -z },
    { x: x, y: y, z: -z },
    { x: -x, y: y, z: -z },
    { x: -x, y: -y, z: z },
    { x: x, y: -y, z: z },
    { x: x, y: y, z: z },
    { x: -x, y: y, z: z },
  ].map((point) => add(center, point));
  return [
    [0, 3, 2, 1],
    [4, 5, 6, 7],
    [0, 4, 7, 3],
    [1, 2, 6, 5],
    [0, 1, 5, 4],
    [3, 7, 6, 2],
  ].map((indices) => ({ points: indices.map((index) => vertices[index]!) }));
}

export function cylinderFaces(center: Vec3, radius: number, height: number, segments = 28): Face[] {
  const faces: Face[] = [];
  const bottom: Vec3[] = [];
  const top: Vec3[] = [];
  for (let index = 0; index < segments; index++) {
    const angle = (index / segments) * TAU;
    const x = center.x + Math.cos(angle) * radius;
    const z = center.z + Math.sin(angle) * radius;
    bottom.push({ x, y: center.y - height / 2, z });
    top.push({ x, y: center.y + height / 2, z });
  }
  for (let index = 0; index < segments; index++) {
    const next = (index + 1) % segments;
    faces.push({ points: [bottom[index]!, top[index]!, top[next]!, bottom[next]!] });
  }
  faces.push({ points: bottom });
  faces.push({ points: [...top].reverse() });
  return faces;
}

export function spherePoint(center: Vec3, radius: number, latitude: number, longitude: number): Vec3 {
  const ring = Math.cos(latitude) * radius;
  return {
    x: center.x + Math.cos(longitude) * ring,
    y: center.y + Math.sin(latitude) * radius,
    z: center.z + Math.sin(longitude) * ring,
  };
}

export function sphereFaces(center: Vec3, radius: number, segments = 24, rings = 12): Face[] {
  const faces: Face[] = [];
  for (let ring = 0; ring < rings; ring++) {
    const latitudeA = -Math.PI / 2 + (ring / rings) * Math.PI;
    const latitudeB = -Math.PI / 2 + ((ring + 1) / rings) * Math.PI;
    for (let segment = 0; segment < segments; segment++) {
      const longitudeA = (segment / segments) * TAU;
      const longitudeB = ((segment + 1) / segments) * TAU;
      faces.push({
        points: [
          spherePoint(center, radius, latitudeA, longitudeA),
          spherePoint(center, radius, latitudeA, longitudeB),
          spherePoint(center, radius, latitudeB, longitudeB),
          spherePoint(center, radius, latitudeB, longitudeA),
        ],
      });
    }
  }
  return faces;
}

export function sphereGridLines(center: Vec3, radius: number, segments = 48, rings = 10): Vec3[][] {
  const lines: Vec3[][] = [];
  for (let ring = 1; ring < rings; ring++) {
    const latitude = -Math.PI / 2 + (ring / rings) * Math.PI;
    lines.push(Array.from({ length: segments + 1 }, (_, index) => spherePoint(center, radius, latitude, (index / segments) * TAU)));
  }
  for (let segment = 0; segment < 12; segment++) {
    const longitude = (segment / 12) * TAU;
    lines.push(Array.from({ length: segments + 1 }, (_, index) => spherePoint(center, radius, -Math.PI / 2 + (index / segments) * Math.PI, longitude)));
  }
  return lines;
}

export function torusPoint(center: Vec3, majorRadius: number, minorRadius: number, majorAngle: number, minorAngle: number): Vec3 {
  const ring = majorRadius + Math.cos(minorAngle) * minorRadius;
  return {
    x: center.x + Math.cos(majorAngle) * ring,
    y: center.y + Math.sin(minorAngle) * minorRadius,
    z: center.z + Math.sin(majorAngle) * ring,
  };
}

export function torusFaces(center: Vec3, majorRadius: number, minorRadius: number, majorSegments = 40, minorSegments = 10): Face[] {
  const faces: Face[] = [];
  for (let major = 0; major < majorSegments; major++) {
    const majorA = (major / majorSegments) * TAU;
    const majorB = ((major + 1) / majorSegments) * TAU;
    for (let minor = 0; minor < minorSegments; minor++) {
      const minorA = (minor / minorSegments) * TAU;
      const minorB = ((minor + 1) / minorSegments) * TAU;
      faces.push({
        points: [
          torusPoint(center, majorRadius, minorRadius, majorA, minorA),
          torusPoint(center, majorRadius, minorRadius, majorB, minorA),
          torusPoint(center, majorRadius, minorRadius, majorB, minorB),
          torusPoint(center, majorRadius, minorRadius, majorA, minorB),
        ],
      });
    }
  }
  return faces;
}

export function twistedRibbonFaces({ center, length, width, amplitude, twist, segments = 56, phase = 0 }: { center: Vec3; length: number; width: number; amplitude: number; twist: number; segments?: number; phase?: number }): Face[] {
  const faces: Face[] = [];
  const edge = (index: number, side: -1 | 1): Vec3 => {
    const t = index / segments;
    const angle = t * twist + phase;
    const across = side * width / 2;
    const wave = Math.sin(t * TAU) * amplitude + Math.sin(t * TAU * 2) * amplitude * 0.22;
    return {
      x: center.x + (t - 0.5) * length,
      y: center.y + wave + Math.sin(angle) * across,
      z: center.z + Math.cos(angle) * across,
    };
  };
  for (let index = 0; index < segments; index++) {
    faces.push({
      points: [edge(index, -1), edge(index, 1), edge(index + 1, 1), edge(index + 1, -1)],
      tone: 0.42 + (index / segments) * 0.42,
    });
  }
  return faces;
}

export function terrainFaces({ center, width, depth, columns = 24, rows = 18, height = 70 }: { center: Vec3; width: number; depth: number; columns?: number; rows?: number; height?: number }): Face[] {
  const faces: Face[] = [];
  const point = (column: number, row: number): Vec3 => {
    const x = (column / columns - 0.5) * width;
    const z = (row / rows - 0.5) * depth;
    const y = Math.sin(x * 0.018) * Math.cos(z * 0.015) * height
      + Math.sin((x + z) * 0.011) * height * 0.42
      + Math.cos((x - z) * 0.022) * height * 0.18;
    return { x: center.x + x, y: center.y + y, z: center.z + z };
  };
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = point(column, row);
      const b = point(column + 1, row);
      const c = point(column + 1, row + 1);
      const d = point(column, row + 1);
      faces.push({ points: [a, b, c, d], tone: 0.76 + ((a.y - center.y) / height + 1) * 0.08 });
    }
  }
  return faces;
}
