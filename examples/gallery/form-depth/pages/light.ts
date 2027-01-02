import { group, line, defineSlide, type Slide } from "@faslide/sdk";
import { boxFaces, cylinderFaces, sphereFaces, sphereGridLines, torusFaces } from "../lib/geometry";
import { groundShadow, renderFaces, renderPolyline, type Face } from "../lib/render";
import theme from "../theme";
import { SlideFrame } from "../ui/frame";
import { ObjectLabel, StudyTitle } from "../ui/labels";

export function lightSlide(): Slide {
  const faces = sphereFaces({ x: 0, y: 0, z: 0 }, 105, 24, 12);
  const cameras = [
    { yaw: -0.35, pitch: 0.2, scale: 1, centerX: 270, centerY: 380 },
    { yaw: -0.35, pitch: 0.2, scale: 1, centerX: 640, centerY: 380 },
    { yaw: -0.35, pitch: 0.2, scale: 1, centerX: 1010, centerY: 380 },
  ];
  const lights = [
    { x: -0.9, y: 0.45, z: 0.5 },
    { x: 0.15, y: 1, z: 0.2 },
    { x: 0.8, y: 0.25, z: -0.7 },
  ];
  const labels = ["KEY", "TOP", "RIM"];
  return defineSlide({
    id: "light",
    transition: { effect: "fade" },
    background: theme.colors.background,
    children: [
      StudyTitle({ id: "light-heading", title: "Light", subtitle: "光决定我们看到的体积。" }),
      ...cameras.flatMap((camera, index) => [
        groundShadow({ id: `light-shadow-${index}`, cx: camera.centerX + 8, cy: 508, rx: 92, ry: 17, opacity: 0.06 }),
        renderFaces({ id: `light-object-${index}`, faces, camera, light: lights[index]!, toneRange: [0.06, 0.98] }),
        ObjectLabel({ id: `light-label-${index}`, x: camera.centerX, y: 562, text: labels[index]! }),
      ]),
      SlideFrame({ id: "light-frame", index: "08", title: "Light", caption: "同一种形体，在不同光向下呈现不同性格。" }),
    ],
  });
}

export function materialSlide(): Slide {
  const faces = sphereFaces({ x: 0, y: 0, z: 0 }, 105, 24, 12);
  const cameras = [
    { yaw: -0.35, pitch: 0.2, scale: 1, centerX: 270, centerY: 380 },
    { yaw: -0.35, pitch: 0.2, scale: 1, centerX: 640, centerY: 380 },
    { yaw: -0.35, pitch: 0.2, scale: 1, centerX: 1010, centerY: 380 },
  ];
  const glassCamera = cameras[2]!;
  return defineSlide({
    id: "material",
    transition: { effect: "fade" },
    background: theme.colors.background,
    children: [
      StudyTitle({ id: "material-heading", title: "Material", subtitle: "同一种形体，三种材料语言。" }),
      groundShadow({ id: "material-shadow-plaster", cx: 278, cy: 508, rx: 92, ry: 17, opacity: 0.05 }),
      groundShadow({ id: "material-shadow-graphite", cx: 648, cy: 508, rx: 92, ry: 17, opacity: 0.08 }),
      renderFaces({ id: "material-plaster", faces, camera: cameras[0]!, toneRange: [0.7, 1] }),
      renderFaces({ id: "material-graphite", faces, camera: cameras[1]!, toneRange: [0.03, 0.34] }),
      renderFaces({ id: "material-glass-fill", faces, camera: glassCamera, toneRange: [0.72, 0.9], opacity: 0.1 }),
      ...sphereGridLines({ x: 0, y: 0, z: 0 }, 105, 48, 10).map((points, index) => renderPolyline({
        id: `material-glass-line-${index}`,
        points,
        camera: glassCamera,
        color: "#777777",
        width: 0.65,
        opacity: 0.62,
        closed: true,
      })),
      ObjectLabel({ id: "material-label-plaster", x: 270, y: 562, text: "PLASTER" }),
      ObjectLabel({ id: "material-label-graphite", x: 640, y: 562, text: "GRAPHITE" }),
      ObjectLabel({ id: "material-label-glass", x: 1010, y: 562, text: "GLASS" }),
      SlideFrame({ id: "material-frame", index: "09", title: "Material", caption: "明度、反射与透明度，构成材料的差异。" }),
    ],
  });
}

export function motionSlide(): Slide {
  const faces = torusFaces({ x: 0, y: 0, z: 0 }, 82, 26, 24, 8);
  const centers = [180, 486, 792, 1098];
  const yaws = [-0.95, -0.32, 0.32, 0.95];
  return defineSlide({
    id: "motion",
    transition: { effect: "fade" },
    background: theme.colors.background,
    children: [
      StudyTitle({ id: "motion-heading", title: "Motion", subtitle: "旋转被拆成四个可阅读的瞬间。" }),
      ...centers.flatMap((centerX, index) => {
        const camera = { yaw: yaws[index]!, pitch: 0.38, scale: 0.9, centerX, centerY: 382 };
        return [
          group({
            id: `motion-object-${index}`,
            children: renderFaces({ id: `motion-torus-${index}`, faces, camera, toneRange: [0.08, 0.76], outline: true, outlineColor: "#777777", outlineWidth: 0.5 }),
            animation: { effect: "fade", duration: 420, delay: index * 140 },
          }),
          ObjectLabel({ id: `motion-label-${index}`, x: centerX, y: 562, text: `0${index + 1}` }),
          index < centers.length - 1
            ? line({
                id: `motion-arrow-${index}`,
                from: [centerX + 116, 382],
                to: [centers[index + 1]! - 116, 382],
                endArrow: "triangle",
                style: { stroke: { color: theme.colors.line!, width: 1 } },
              })
            : null,
        ];
      }),
      SlideFrame({ id: "motion-frame", index: "10", title: "Motion", caption: "连续的变化，被整理成清晰的节奏。" }),
    ],
  });
}

export function compositionSlide(): Slide {
  const faces: Face[] = [
    ...sphereFaces({ x: 0, y: 62, z: 0 }, 120, 26, 13),
    ...boxFaces({ x: -190, y: -92, z: 40 }, { x: 120, y: 120, z: 120 }),
    ...cylinderFaces({ x: 190, y: -104, z: -30 }, 55, 170, 28),
    ...torusFaces({ x: 40, y: -150, z: 80 }, 90, 22, 28, 8),
  ];
  const camera = { yaw: -0.55, pitch: 0.28, scale: 0.95, centerX: 835, centerY: 360, distance: 1050, perspective: true };
  return defineSlide({
    id: "composition",
    transition: { effect: "fade" },
    background: theme.colors.inverse,
    children: [
      StudyTitle({ id: "composition-heading", title: "Composition", subtitle: "形体之间，空间开始生长。", inverse: true }),
      groundShadow({ id: "composition-shadow", cx: 842, cy: 574, rx: 250, ry: 30, opacity: 0.05, color: "#FFFFFF" }),
      renderFaces({ id: "composition-objects", faces, camera, toneRange: [0.56, 1], outline: true, outlineColor: "#444444", outlineWidth: 0.6 }),
      SlideFrame({ id: "composition-frame", index: "11", title: "Composition", caption: "比例、距离与留白，形成最终的空间关系。", inverse: true }),
    ],
  });
}
