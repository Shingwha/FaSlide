import type { ImageMaskDef, ScenePictureNode } from "@faslide/ir";
import { evaluatePreset, pathCommandsToD, scaledPathCommandsToD } from "@faslide/contracts";

import { parseColor, rgbaCss, setAttrs, SVG_NS, strokeAttributes } from "./paint";
import type { SceneResources } from "./fonts";

export function renderImageContent(
  frame: { width: number; height: number },
  asset: string,
  crop: { left: number; top: number; right: number; bottom: number } | undefined,
  alt: string | undefined,
  fit: "cover" | "contain",
  resources: SceneResources,
): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "sf-image";
  const url = resources.images?.[asset];
  if (!url) {
    wrap.classList.add("sf-missing");
    wrap.textContent = `Missing image: ${asset}`;
    return wrap;
  }
  const img = document.createElement("img");
  img.src = url;
  img.alt = alt ?? "";
  img.draggable = false;
  img.decoding = "async";
  img.style.objectFit = fit;
  const cropActive = crop && (Math.abs(crop.left) + Math.abs(crop.top) + Math.abs(crop.right) + Math.abs(crop.bottom) > 1e-6);
  if (cropActive) {
    wrap.style.overflow = "hidden";
    const cw = Math.max(0.01, 1 - crop.left - crop.right);
    const ch = Math.max(0.01, 1 - crop.top - crop.bottom);
    img.style.position = "absolute";
    img.style.width = `${frame.width / cw}px`;
    img.style.height = `${frame.height / ch}px`;
    img.style.left = `${(-crop.left / cw) * frame.width}px`;
    img.style.top = `${(-crop.top / ch) * frame.height}px`;
    img.style.maxWidth = "none";
  }
  wrap.appendChild(img);
  return wrap;
}

function imageMaskPathD(mask: Extract<ImageMaskDef, { kind: "path" }>, width: number, height: number): string | null {
  if (!(mask.viewBox.width > 0) || !(mask.viewBox.height > 0)) return null;
  return scaledPathCommandsToD(mask.commands, width / mask.viewBox.width, height / mask.viewBox.height);
}

function presetPaths(mask: Extract<ImageMaskDef, { kind: "preset" }>, width: number, height: number) {
  return evaluatePreset(mask.name, { width, height, ...(mask.adjustments ? { adjustments: mask.adjustments } : {}) }).paths;
}

function presetMaskPaths(mask: Extract<ImageMaskDef, { kind: "preset" }>, width: number, height: number): string[] {
  return presetPaths(mask, width, height).filter((path) => path.role !== "detail").map((path) => pathCommandsToD(path.commands));
}

function presetOutlinePaths(mask: Extract<ImageMaskDef, { kind: "preset" }>, width: number, height: number): string[] {
  return presetPaths(mask, width, height).filter((path) => path.stroke || path.role === "detail").map((path) => pathCommandsToD(path.commands));
}

function applyImageMaskCss(content: HTMLElement, mask: ImageMaskDef | undefined, frame: { width: number; height: number }): void {
  if (!mask || mask.kind === "rect") return;
  if (mask.kind === "roundRect") {
    const r = Math.max(0, Math.min(mask.radius, frame.width / 2, frame.height / 2));
    content.style.borderRadius = `${r}px`;
  } else if (mask.kind === "ellipse") {
    content.style.borderRadius = "50%";
  } else if (mask.kind === "preset") {
    const d = presetMaskPaths(mask, frame.width, frame.height).join(" ");
    if (d) content.style.clipPath = `path('${d}')`;
  } else {
    const d = imageMaskPathD(mask, frame.width, frame.height);
    if (d) content.style.clipPath = `path('${d}')`;
  }
}

function imageMaskOutlineShapes(mask: ImageMaskDef | undefined, w: number, h: number, attrs: Record<string, string | number>): SVGElement[] | null {
  const pathShape = (d: string): SVGElement => {
    const el = document.createElementNS(SVG_NS, "path");
    setAttrs(el, { d, ...attrs });
    return el;
  };
  if (!mask || mask.kind === "rect") {
    const el = document.createElementNS(SVG_NS, "rect");
    setAttrs(el, { x: 0, y: 0, width: w, height: h, ...attrs });
    return [el];
  }
  if (mask.kind === "roundRect") {
    const r = Math.max(0, Math.min(mask.radius, w / 2, h / 2));
    const el = document.createElementNS(SVG_NS, "rect");
    setAttrs(el, { x: 0, y: 0, width: w, height: h, rx: r, ry: r, ...attrs });
    return [el];
  }
  if (mask.kind === "ellipse") {
    const el = document.createElementNS(SVG_NS, "ellipse");
    setAttrs(el, { cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2, ...attrs });
    return [el];
  }
  if (mask.kind === "preset") {
    const shapes = presetOutlinePaths(mask, w, h).map(pathShape);
    return shapes.length ? shapes : null;
  }
  const d = imageMaskPathD(mask, w, h);
  return d ? [pathShape(d)] : null;
}

function buildImageOutlineSvg(node: ScenePictureNode, opacityMultiplier = 1): SVGSVGElement | null {
  if (!node.border) return null;
  const w = Math.max(0, node.frame.width);
  const h = Math.max(0, node.frame.height);
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "sf-image-outline");
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  svg.setAttribute("viewBox", `0 0 ${Math.max(1, w)} ${Math.max(1, h)}`);
  svg.setAttribute("aria-hidden", "true");
  const attrs: Record<string, string | number> = { fill: "none", ...strokeAttributes(node.border, opacityMultiplier) };
  const shapes = imageMaskOutlineShapes(node.mask, w, h, attrs);
  if (!shapes) return null;
  for (const shape of shapes) svg.appendChild(shape);
  return svg;
}

export function renderImage(node: ScenePictureNode, resources: SceneResources): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-image-node";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "image";
  const frame = document.createElement("div");
  frame.className = "sf-image-frame";
  const opacity = Math.max(0, Math.min(1, node.opacity ?? 1));
  if (node.shadow) {
    const { offsetX, offsetY, blur, color, opacity: shadowOpacity } = node.shadow;
    const alpha = parseColor(color).a * (shadowOpacity ?? 1) * opacity;
    // CSS drop-shadow blur radius is 2 × standard deviation, matching the shape filter's blur / 2.
    frame.style.filter = `drop-shadow(${offsetX}px ${offsetY}px ${Math.max(0, blur)}px ${rgbaCss(color, alpha / Math.max(0.0001, parseColor(color).a))})`;
  }
  const content = renderImageContent(node.frame, node.asset, node.crop, node.alt, node.fit, resources);
  if (opacity < 1) content.style.opacity = String(opacity);
  applyImageMaskCss(content, node.mask, node.frame);
  frame.appendChild(content);
  const outline = buildImageOutlineSvg(node, opacity);
  if (outline) frame.appendChild(outline);
  el.appendChild(frame);
  return el;
}
