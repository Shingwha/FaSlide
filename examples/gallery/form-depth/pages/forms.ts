import { defineSlide, type Slide } from "@faslide/sdk";
import { boxFaces, cylinderFaces, sphereFaces, torusFaces, twistedRibbonFaces } from "../lib/geometry";
import { groundShadow, renderFaces } from "../lib/render";
import theme from "../theme";
import { SlideFrame } from "../ui/frame";
import { ObjectLabel, StudyTitle } from "../ui/labels";

export function volumeSlide(): Slide {
  const cubeCamera = { yaw: -0.55, pitch: 0.32, scale: 1, centerX: 278, centerY: 382 };
  const cylinderCamera = { yaw: -0.5, pitch: 0.28, scale: 1, centerX: 640, centerY: 382 };
  const sphereCamera = { yaw: -0.45, pitch: 0.25, scale: 1, centerX: 1002, centerY: 372 };
  return defineSlide({
    id: "volume",
    transition: { effect: "fade" },
    background: theme.colors.background,
    children: [
      StudyTitle({ id: "volume-heading", title: "Volume", subtitle: "体量，是空间的起点。" }),
      groundShadow({ id: "volume-shadow-cube", cx: 286, cy: 518, rx: 104, ry: 20, opacity: 0.07 }),
      groundShadow({ id: "volume-shadow-cylinder", cx: 648, cy: 520, rx: 96, ry: 18, opacity: 0.07 }),
      groundShadow({ id: "volume-shadow-sphere", cx: 1008, cy: 516, rx: 106, ry: 21, opacity: 0.07 }),
      renderFaces({ id: "volume-cube", faces: boxFaces({ x: 0, y: 0, z: 0 }, { x: 150, y: 150, z: 150 }), camera: cubeCamera, toneRange: [0.06, 0.52] }),
      renderFaces({ id: "volume-cylinder", faces: cylinderFaces({ x: 0, y: 0, z: 0 }, 72, 180, 32), camera: cylinderCamera, toneRange: [0.16, 0.78] }),
      renderFaces({ id: "volume-sphere", faces: sphereFaces({ x: 0, y: 0, z: 0 }, 92, 28, 14), camera: sphereCamera, toneRange: [0.1, 0.92] }),
      ObjectLabel({ id: "volume-label-cube", x: 278, y: 562, text: "CUBE" }),
      ObjectLabel({ id: "volume-label-cylinder", x: 640, y: 562, text: "CYLINDER" }),
      ObjectLabel({ id: "volume-label-sphere", x: 1002, y: 562, text: "SPHERE" }),
      SlideFrame({ id: "volume-frame", index: "02", title: "Volume", caption: "最基本的形体，建立最初的空间感。" }),
    ],
  });
}

export function viewpointSlide(): Slide {
  const faces = torusFaces({ x: 0, y: 0, z: 0 }, 108, 35, 30, 8);
  const cameras = [
    { yaw: -0.58, pitch: 0.38, scale: 0.82, centerX: 250, centerY: 378, perspective: false },
    { yaw: -0.58, pitch: 0.38, scale: 0.82, centerX: 640, centerY: 378, distance: 720, perspective: true },
    { yaw: 0, pitch: 1.18, scale: 0.82, centerX: 1030, centerY: 378, perspective: false },
  ];
  const labels = ["OBLIQUE", "PERSPECTIVE", "TOP"];
  return defineSlide({
    id: "viewpoint",
    transition: { effect: "fade" },
    background: theme.colors.background,
    children: [
      StudyTitle({ id: "viewpoint-heading", title: "Viewpoint", subtitle: "同一个形体，不同的空间读法。" }),
      ...cameras.flatMap((camera, index) => [
        renderFaces({ id: `viewpoint-object-${index}`, faces, camera, toneRange: [0.58, 0.98], outline: true, outlineColor: "#B5B5B5", outlineWidth: 0.45 }),
        ObjectLabel({ id: `viewpoint-label-${index}`, x: camera.centerX, y: 562, text: labels[index]! }),
      ]),
      SlideFrame({ id: "viewpoint-frame", index: "03", title: "Viewpoint", caption: "视角改变，体积与比例也随之改变。" }),
    ],
  });
}

export function surfaceSlide(): Slide {
  const camera = { yaw: -0.28, pitch: 0.48, scale: 0.92, centerX: 640, centerY: 382, distance: 1050, perspective: true };
  const ribbon = twistedRibbonFaces({
    center: { x: 0, y: 0, z: 0 },
    length: 960,
    width: 170,
    amplitude: 72,
    twist: 7.8,
    segments: 72,
    phase: 0.1,
  });
  return defineSlide({
    id: "surface",
    transition: { effect: "fade" },
    background: theme.colors.background,
    children: [
      StudyTitle({ id: "surface-heading", title: "Surface", subtitle: "曲面在扭转中显露出结构。" }),
      renderFaces({ id: "surface-ribbon", faces: ribbon, camera, toneRange: [0.08, 0.78], outline: true, outlineColor: "#9A9A9A", outlineWidth: 0.55 }),
      SlideFrame({ id: "surface-frame", index: "04", title: "Surface", caption: "一条带，也可以成为一片地形。" }),
    ],
  });
}
