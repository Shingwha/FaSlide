import type { ArrowType, ResolvedPaint, SceneShapeNode } from "@faslide/ir";
import { applyPresetShade, arrowHeadSize, arrowShaftTrim, connectorRoute, evaluatePreset, pathCommandsToD, scaledPathCommandsToD } from "@faslide/contracts";

import { glowFilterDef, paintToSvg, rgbaCss, setAttrs, shadowFilterDef, SVG_NS, strokeAttributes } from "./paint";
import { renderTextBody } from "./text";

/**
 * PowerPoint medium/medium line ends: bounding size 3 × line width, measured against PowerPoint:
 * triangle base 3w × 3w; stealth notched back at 2/3 length; diamond and circle centred on the tip
 * (extending 1.5w beyond the line end).
 */
function buildArrowHead(kind: Exclude<ArrowType, "none">, tipX: number, tipY: number, angleRad: number, stroke: NonNullable<SceneShapeNode["stroke"]>): SVGElement {
  const size = arrowHeadSize(stroke.width);
  const half = size / 2;
  const paint: Record<string, string | number> = { fill: rgbaCss(stroke.color, stroke.opacity ?? 1) };
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const point = (back: number, lateral: number): [number, number] => [
    tipX - back * cos - lateral * sin,
    tipY - back * sin + lateral * cos,
  ];
  if (kind === "oval") {
    const node = document.createElementNS(SVG_NS, "circle");
    setAttrs(node, { cx: tipX, cy: tipY, r: half, ...paint });
    return node;
  }
  let points: Array<[number, number]>;
  if (kind === "stealth") {
    points = [point(0, 0), point(size, half), point((size * 2) / 3, 0), point(size, -half)];
  } else if (kind === "diamond") {
    points = [point(-half, 0), point(0, half), point(half, 0), point(0, -half)];
  } else {
    points = [point(0, 0), point(size, half), point(size, -half)];
  }
  const node = document.createElementNS(SVG_NS, "polygon");
  setAttrs(node, { points: points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" "), ...paint });
  return node;
}

/** Apply a preset path shading token (lighten/darken…) to every colour of a paint. */
function shadePaint(paint: ResolvedPaint, shade: string): ResolvedPaint {
  if (paint.kind === "solid") return { ...paint, color: applyPresetShade(paint.color, shade) };
  if (paint.kind === "linearGradient" || paint.kind === "radialGradient") {
    return { ...paint, stops: paint.stops.map((stop) => ({ ...stop, color: applyPresetShade(stop.color, shade) })) };
  }
  return { ...paint, foreground: applyPresetShade(paint.foreground, shade), background: applyPresetShade(paint.background, shade) };
}

/** Move `from` toward `toward` by `amount` px (clamped to the segment length). */
function trimPoint(from: { x: number; y: number }, toward: { x: number; y: number }, amount: number): { x: number; y: number } {
  if (!(amount > 0)) return { ...from };
  const dx = toward.x - from.x;
  const dy = toward.y - from.y;
  const length = Math.hypot(dx, dy);
  if (!(length > 1e-6)) return { ...from };
  const k = Math.min(amount, length);
  return { x: from.x + (dx / length) * k, y: from.y + (dy / length) * k };
}

let uid = 0;
const nextId = (prefix: string) => `${prefix}-${++uid}`;

function buildShapeSvg(node: SceneShapeNode): SVGSVGElement {
  const w = Math.max(0, node.frame.width);
  const h = Math.max(0, node.frame.height);
  const opacity = Math.max(0, Math.min(1, node.opacity ?? 1));
  // Axis-aligned lines and connectors can collapse one axis; center them in a 1px viewport so the stroke is still painted.
  const isStrokeLine = node.geometry.kind === "line" || node.geometry.kind === "connector";
  const padX = isStrokeLine && w === 0 ? 0.5 : 0;
  const padY = isStrokeLine && h === 0 ? 0.5 : 0;
  const viewW = Math.max(1, w);
  const viewH = Math.max(1, h);
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "sf-shape-svg");
  svg.setAttribute("width", String(viewW));
  svg.setAttribute("height", String(viewH));
  svg.setAttribute("viewBox", `0 0 ${viewW} ${viewH}`);
  if (padX) svg.style.left = "-0.5px";
  if (padY) svg.style.top = "-0.5px";
  svg.setAttribute("aria-hidden", "true");
  const shadow = shadowFilterDef(node.shadow, nextId("shadow"), opacity);
  const glow = glowFilterDef(node.glow, nextId("glow"), opacity);
  const filterAttr = [shadow.filter, glow.filter].filter(Boolean).join(" ");
  const stroke = strokeAttributes(node.stroke, opacity);
  const defs: string[] = [shadow.defs, glow.defs];
  let geometryEl: SVGElement;
  const g = node.geometry;
  let arrowheads: SVGElement[] = [];
  if (g.kind === "connector") {
    const route = g.route ?? connectorRoute(g.routing, g.axis, g.flipH, g.flipV, w, h);
    const pts = route.points.map((point) => ({ x: point.x + padX, y: point.y + padY }));
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    const trimStart = node.stroke ? arrowShaftTrim(node.stroke.startArrow, node.stroke.width) : 0;
    const trimEnd = node.stroke ? arrowShaftTrim(node.stroke.endArrow, node.stroke.width) : 0;
    if (route.kind === "straight") {
      const shaftStart = trimPoint(first, last, trimStart);
      const shaftEnd = trimPoint(last, first, trimEnd);
      geometryEl = document.createElementNS(SVG_NS, "line");
      setAttrs(geometryEl, { x1: shaftStart.x, y1: shaftStart.y, x2: shaftEnd.x, y2: shaftEnd.y, fill: "none", ...stroke, ...(filterAttr ? { filter: filterAttr } : {}) });
    } else {
      const control1 = pts[1]!;
      const control2 = pts[2]!;
      const shaftStart = trimPoint(first, control1, trimStart);
      const shaftEnd = trimPoint(last, control2, trimEnd);
      const d = route.kind === "elbow"
        ? `M${shaftStart.x} ${shaftStart.y} L${control1.x} ${control1.y} L${control2.x} ${control2.y} L${shaftEnd.x} ${shaftEnd.y}`
        : `M${shaftStart.x} ${shaftStart.y} C${control1.x} ${control1.y} ${control2.x} ${control2.y} ${shaftEnd.x} ${shaftEnd.y}`;
      geometryEl = document.createElementNS(SVG_NS, "path");
      setAttrs(geometryEl, { d, fill: "none", ...stroke, ...(filterAttr ? { filter: filterAttr } : {}) });
    }
    if (node.stroke) {
      const start = node.stroke.startArrow;
      const end = node.stroke.endArrow;
      if (route.kind === "straight") {
        const angle = Math.atan2(last.y - first.y, last.x - first.x);
        if (start && start !== "none") arrowheads.push(buildArrowHead(start, first.x, first.y, angle + Math.PI, node.stroke));
        if (end && end !== "none") arrowheads.push(buildArrowHead(end, last.x, last.y, angle, node.stroke));
      } else {
        const control1 = pts[1]!;
        const control2 = pts[2]!;
        const startAngle = Math.atan2(control1.y - first.y, control1.x - first.x);
        const endAngle = Math.atan2(last.y - control2.y, last.x - control2.x);
        if (start && start !== "none") arrowheads.push(buildArrowHead(start, first.x, first.y, startAngle + Math.PI, node.stroke));
        if (end && end !== "none") arrowheads.push(buildArrowHead(end, last.x, last.y, endAngle, node.stroke));
      }
    }
  } else if (g.kind === "line") {
    const x1 = (g.flipH ? w : 0) + padX;
    const y1 = (g.flipV ? h : 0) + padY;
    const x2 = (g.flipH ? 0 : w) + padX;
    const y2 = (g.flipV ? 0 : h) + padY;
    const trimStart = node.stroke ? arrowShaftTrim(node.stroke.startArrow, node.stroke.width) : 0;
    const trimEnd = node.stroke ? arrowShaftTrim(node.stroke.endArrow, node.stroke.width) : 0;
    const shaftStart = trimPoint({ x: x1, y: y1 }, { x: x2, y: y2 }, trimStart);
    const shaftEnd = trimPoint({ x: x2, y: y2 }, { x: x1, y: y1 }, trimEnd);
    geometryEl = document.createElementNS(SVG_NS, "line");
    setAttrs(geometryEl, { x1: shaftStart.x, y1: shaftStart.y, x2: shaftEnd.x, y2: shaftEnd.y, fill: "none", ...stroke, ...(filterAttr ? { filter: filterAttr } : {}) });
    if (node.stroke) {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const start = node.stroke.startArrow;
      const end = node.stroke.endArrow;
      if (start && start !== "none") arrowheads.push(buildArrowHead(start, x1, y1, angle + Math.PI, node.stroke));
      if (end && end !== "none") arrowheads.push(buildArrowHead(end, x2, y2, angle, node.stroke));
    }
  } else if (g.kind === "ellipse") {
    const fill = paintToSvg(node.fill, nextId("fill"), { x: 0, y: 0, width: w, height: h }, opacity);
    defs.push(fill.defs);
    geometryEl = document.createElementNS(SVG_NS, "ellipse");
    setAttrs(geometryEl, {
      cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2,
      fill: fill.fill,
      ...(fill.fillOpacity !== undefined ? { "fill-opacity": fill.fillOpacity } : {}),
      ...stroke,
      ...(filterAttr ? { filter: filterAttr } : {}),
    });
  } else if (g.kind === "roundRect") {
    const fill = paintToSvg(node.fill, nextId("fill"), { x: 0, y: 0, width: w, height: h }, opacity);
    defs.push(fill.defs);
    const r = Math.max(0, Math.min(g.radius, w / 2, h / 2));
    geometryEl = document.createElementNS(SVG_NS, "rect");
    setAttrs(geometryEl, {
      x: 0, y: 0, width: w, height: h, rx: r, ry: r,
      fill: fill.fill,
      ...(fill.fillOpacity !== undefined ? { "fill-opacity": fill.fillOpacity } : {}),
      ...stroke,
      ...(filterAttr ? { filter: filterAttr } : {}),
    });
  } else if (g.kind === "rect") {
    const fill = paintToSvg(node.fill, nextId("fill"), { x: 0, y: 0, width: w, height: h }, opacity);
    defs.push(fill.defs);
    geometryEl = document.createElementNS(SVG_NS, "rect");
    setAttrs(geometryEl, {
      x: 0, y: 0, width: w, height: h,
      fill: fill.fill,
      ...(fill.fillOpacity !== undefined ? { "fill-opacity": fill.fillOpacity } : {}),
      ...stroke,
      ...(filterAttr ? { filter: filterAttr } : {}),
    });
  } else if (g.kind === "preset") {
    const group = document.createElementNS(SVG_NS, "g");
    if (filterAttr) group.setAttribute("filter", filterAttr);
    const preset = evaluatePreset(g.name, { width: w, height: h, ...(g.adjustments ? { adjustments: g.adjustments } : {}) });
    for (const presetPath of preset.paths) {
      const path = document.createElementNS(SVG_NS, "path");
      const paint = presetPath.role === "detail" || !node.fill
        ? undefined
        : presetPath.shade ? shadePaint(node.fill, presetPath.shade) : node.fill;
      const fill = paintToSvg(paint, nextId("fill"), { x: 0, y: 0, width: w, height: h }, opacity);
      defs.push(fill.defs);
      const pathStroke = presetPath.stroke || presetPath.role === "detail" ? stroke : { stroke: "none" };
      setAttrs(path, {
        d: pathCommandsToD(presetPath.commands),
        fill: fill.fill,
        ...(fill.fillOpacity !== undefined && presetPath.role !== "detail" ? { "fill-opacity": fill.fillOpacity } : {}),
        ...pathStroke,
      });
      group.appendChild(path);
    }
    geometryEl = group;
  } else {
    const fill = paintToSvg(node.fill, nextId("fill"), { x: 0, y: 0, width: w, height: h }, opacity);
    defs.push(fill.defs);
    geometryEl = document.createElementNS(SVG_NS, "path");
    const sx = g.viewBox.width > 0 ? w / g.viewBox.width : 1;
    const sy = g.viewBox.height > 0 ? h / g.viewBox.height : 1;
    // Scale the path coordinates instead of the element so the stroke keeps its authored width.
    setAttrs(geometryEl, {
      d: scaledPathCommandsToD(g.commands, sx, sy),
      fill: fill.fill,
      ...(fill.fillOpacity !== undefined ? { "fill-opacity": fill.fillOpacity } : {}),
      ...stroke,
      ...(filterAttr ? { filter: filterAttr } : {}),
    });
  }
  const defsXml = defs.filter(Boolean).join("");
  if (defsXml) {
    const defsEl = document.createElementNS(SVG_NS, "defs");
    defsEl.innerHTML = defsXml;
    svg.appendChild(defsEl);
  }
  svg.appendChild(geometryEl);
  for (const arrow of arrowheads) svg.appendChild(arrow);
  return svg;
}

export function renderShape(node: SceneShapeNode, selectable = false): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-shape";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "shape";
  el.appendChild(buildShapeSvg(node));
  if (node.text) {
    const textEl = renderTextBody(node.text, selectable);
    if (node.opacity !== undefined && node.opacity < 1) textEl.style.opacity = String(node.opacity);
    el.appendChild(textEl);
  }
  return el;
}
