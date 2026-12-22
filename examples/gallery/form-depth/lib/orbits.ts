import type { AuthorChild, AuthorChildren, ColorValue } from "@faslide/sdk";
import { TAU, type Vec3 } from "./math";
import { cameraPoint, type Camera } from "./projection";
import { renderDots, renderPolyline, type Dot3D } from "./render";

export interface OrbitSpec {
  radius: number;
  tiltX: number;
  tiltY: number;
  tiltZ: number;
  count: number;
  phase?: number;
  dotRadius?: number;
}

function orbitPoint(center: Vec3, radius: number, angle: number): Vec3 {
  return {
    x: center.x + Math.cos(angle) * radius,
    y: center.y,
    z: center.z + Math.sin(angle) * radius,
  };
}

export function renderOrbits({ id, center, camera, orbits, color = "#0B0B0B", lineColor = "#777777", lineOpacity = 0.42, dotOpacity = 0.9 }: { id: string; center: Vec3; camera: Camera; orbits: readonly OrbitSpec[]; color?: ColorValue; lineColor?: ColorValue; lineOpacity?: number; dotOpacity?: number }): AuthorChildren {
  const viewCamera: Camera = {
    scale: camera.scale,
    centerX: camera.centerX,
    centerY: camera.centerY,
    distance: camera.distance,
    perspective: camera.perspective,
  };
  const lines: AuthorChild[] = [];
  const dots: Dot3D[] = [];

  orbits.forEach((orbit, orbitIndex) => {
    const rotation: Camera = { yaw: orbit.tiltY, pitch: orbit.tiltX, roll: orbit.tiltZ };
    const points = Array.from({ length: 97 }, (_, index) => cameraPoint(
      orbitPoint(center, orbit.radius, (index / 96) * TAU),
      rotation,
    ));
    lines.push(renderPolyline({
      id: `${id}-ring-${orbitIndex}`,
      points,
      camera: viewCamera,
      color: lineColor,
      width: orbitIndex % 2 === 0 ? 1.1 : 0.7,
      opacity: lineOpacity,
      closed: true,
    }));
    for (let index = 0; index < orbit.count; index++) {
      const angle = (index / orbit.count) * TAU + (orbit.phase ?? orbitIndex * 0.37);
      dots.push({
        point: cameraPoint(orbitPoint(center, orbit.radius, angle), rotation),
        radius: orbit.dotRadius ?? 2.6 + (index % 4) * 0.55,
        opacity: dotOpacity * (0.55 + (index % 5) * 0.1),
        tone: 0.08 + (index % 6) * 0.12,
      });
    }
  });

  return [...lines, renderDots({ id, dots, camera: viewCamera, color, opacity: dotOpacity })];
}
