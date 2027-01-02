import { defineSlide, type Slide } from "@faslide/sdk";
import { boxFaces, sphereFaces, terrainFaces } from "../lib/geometry";
import { renderOrbits } from "../lib/orbits";
import { groundShadow, renderFaces, type Face } from "../lib/render";
import theme from "../theme";
import { SlideFrame } from "../ui/frame";
import { StudyTitle } from "../ui/labels";

export function structureSlide(): Slide {
  const faces: Face[] = [];
  const addBox = (center: { x: number; y: number; z: number }, size: { x: number; y: number; z: number }): void => {
    faces.push(...boxFaces(center, size));
  };
  addBox({ x: 0, y: -174, z: 0 }, { x: 360, y: 24, z: 280 });
  for (const x of [-132, 132]) {
    for (const z of [-102, 102]) addBox({ x, y: -22, z }, { x: 32, y: 280, z: 32 });
  }
  for (const y of [-122, -42, 38, 118]) addBox({ x: 0, y, z: 0 }, { x: 300, y: 16, z: 240 });
  addBox({ x: 0, y: 166, z: 0 }, { x: 180, y: 50, z: 160 });
  addBox({ x: 138, y: 72, z: 0 }, { x: 190, y: 20, z: 130 });

  const camera = { yaw: -0.62, pitch: 0.3, scale: 1.02, centerX: 850, centerY: 356, distance: 1050, perspective: true };
  return defineSlide({
    id: "structure",
    transition: { effect: "fade" },
    background: theme.colors.inverse,
    children: [
      StudyTitle({ id: "structure-heading", title: "Structure", subtitle: "体量、空隙与平衡。", inverse: true }),
      groundShadow({ id: "structure-shadow", cx: 858, cy: 574, rx: 210, ry: 28, opacity: 0.05, color: "#FFFFFF" }),
      renderFaces({ id: "structure-tower", faces, camera, toneRange: [0.56, 1], outline: true, outlineColor: "#444444", outlineWidth: 0.65 }),
      SlideFrame({ id: "structure-frame", index: "05", title: "Structure", caption: "空白也是结构的一部分。", inverse: true }),
    ],
  });
}

export function terrainSlide(): Slide {
  const camera = { yaw: -0.55, pitch: 0.58, scale: 1, centerX: 640, centerY: 392, distance: 1200, perspective: true };
  const faces = terrainFaces({ center: { x: 0, y: 0, z: 0 }, width: 900, depth: 520, columns: 26, rows: 18, height: 80 });
  return defineSlide({
    id: "terrain",
    transition: { effect: "fade" },
    background: theme.colors.background,
    children: [
      StudyTitle({ id: "terrain-heading", title: "Terrain", subtitle: "地貌成为一张可阅读的深度图。" }),
      renderFaces({ id: "terrain-surface", faces, camera, toneRange: [0.7, 0.98], outline: true, wireframe: true, outlineColor: "#B5B5B5", outlineWidth: 0.4 }),
      SlideFrame({ id: "terrain-frame", index: "06", title: "Terrain", caption: "起伏、谷地与脊线，在灰度中浮现。" }),
    ],
  });
}

export function orbitSlide(): Slide {
  const center = { x: 0, y: 0, z: 0 };
  const viewCamera = { scale: 0.72, centerX: 800, centerY: 390, distance: 1100, perspective: true };
  const sphereCamera = { yaw: -0.42, pitch: 0.28, scale: 0.9, centerX: 800, centerY: 390 };
  return defineSlide({
    id: "orbit",
    transition: { effect: "fade" },
    background: theme.colors.background,
    children: [
      StudyTitle({ id: "orbit-heading", title: "Orbit", subtitle: "粒子沿看不见的轨迹运行。" }),
      renderOrbits({
        id: "orbit-system",
        center,
        camera: viewCamera,
        orbits: [
          { radius: 135, tiltX: 0.2, tiltY: 0, tiltZ: 0, count: 18, dotRadius: 2.4 },
          { radius: 185, tiltX: 1.1, tiltY: 0.3, tiltZ: 0.2, count: 24, dotRadius: 2.8 },
          { radius: 235, tiltX: -0.7, tiltY: 0.5, tiltZ: -0.3, count: 28, dotRadius: 3.1 },
          { radius: 285, tiltX: 0.45, tiltY: -0.4, tiltZ: 0.8, count: 32, dotRadius: 3.4 },
          { radius: 335, tiltX: 1.35, tiltY: 0.2, tiltZ: -0.5, count: 36, dotRadius: 3.7 },
        ],
      }),
      renderFaces({ id: "orbit-core", faces: sphereFaces(center, 62, 24, 12), camera: sphereCamera, toneRange: [0.06, 0.72] }),
      SlideFrame({ id: "orbit-frame", index: "07", title: "Orbit", caption: "秩序来自轨迹，变化来自偏移。" }),
    ],
  });
}
