import type { ArrowType, SceneShapeNode } from "@faslide/ir";
import { connectorRoute, evaluatePreset, pathCommandsToD } from "@faslide/contracts";

import { glowFilterDef, paintToSvg, parseColor, rgbaCss, setAttrs, shadowFilterDef, SVG_NS, strokeAttributes } from "./paint";
import { renderTextBody } from "./text";

function buildArrowHead(kind: Exclude<ArrowType, "none">, tipX: number, tipY: number, angleRad: number, stroke: NonNullable<SceneShapeNode["stroke"]>): SVGElement {
  const size = Math.max(8, stroke.width * 4);
  const c = parseColor(stroke.color);
  const opacity = Math.max(0, Math.min(1, c.a * (stroke.opacity ?? 1)));
  const paint: Record<string, string | number> = { fill: rgbaCss(stroke.color, stroke.opacity ?? 1) };
  if (kind === "oval") {
    const node = document.createElementNS(SVG_NS, "ellipse");
    const cx = tipX - (size / 2) * Math.cos(angleRad);
    const cy = tipY - (size / 2) * Math.sin(angleRad);
    setAttrs(node, { cx, cy, rx: size / 2, ry: size * 0.3, transform: `rotate(${(angleRad * 180) / Math.PI} ${cx} ${cy})`, ...paint });
    return node;
  }
  const wing = (offset: number) => [tipX - size * Math.cos(angleRad + offset), tipY - size * Math.sin(angleRad + offset)];
  let points: number[][];
  if (kind === "stealth") {
    points = [[tipX, tipY], wing(-0.45), [tipX - (size / 2) * Math.cos(angleRad), tipY - (size / 2) * Math.sin(angleRad)], wing(0.45)];
  } else if (kind === "diamond") {
    const midX = tipX - (size / 2) * Math.cos(angleRad);
    const midY = tipY - (size / 2) * Math.sin(angleRad);
    const perp = angleRad + Math.PI / 2;
    points = [
      [tipX, tipY],
      [midX - 0.35 * size * Math.cos(perp), midY - 0.35 * size * Math.sin(perp)],
      [tipX - size * Math.cos(angleRad), tipY - size * Math.sin(angleRad)],
      [midX + 0.35 * size * Math.cos(perp), midY + 0.35 * size * Math.sin(perp)],
    ];
  } else {
    points = [[tipX, tipY], wing(-0.45), wing(0.45)];
  }
  const node = document.createElementNS(SVG_NS, "polygon");
  const coords = points.map((point) => [point[0] ?? 0, point[1] ?? 0] as const);
  setAttrs(node, { points: coords.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join(" "), ...paint, "data-arrow-opacity": opacity.toFixed(3) });
  return node;
}

function shadeColor(hex: string, modifier: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return hex;
  const value = Number.parseInt(match[1]!, 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  const target = modifier.startsWith("lighten") ? 255 : 0;
  const amount = modifier === "lighten" || modifier === "darken" ? 0.45 : 0.22;
  return `#${channels.map((channel) => Math.round(channel + (target - channel) * amount).toString(16).padStart(2, "0")).join("")}`;
}

let uid = 0;
const nextId = (prefix: string) => `${prefix}-${++uid}`;

function buildShapeSvg(node: SceneShapeNode): SVGSVGElement {
  const w = Math.max(0, node.frame.width);
  const h = Math.max(0, node.frame.height);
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
  const fill = paintToSvg(node.fill, nextId("fill"));
  const shadow = shadowFilterDef(node.shadow, nextId("shadow"));
  const glow = glowFilterDef(node.glow, nextId("glow"));
  const filterAttr = [shadow.filter, glow.filter].filter(Boolean).join(" ");
  const stroke = strokeAttributes(node.stroke);
  let geometryEl: SVGElement;
  const g = node.geometry;
  const attrs: Record<string, string | number | undefined> = {
    fill: fill.fill,
    ...(fill.fillOpacity !== undefined ? { "fill-opacity": fill.fillOpacity } : {}),
    ...stroke,
    ...(filterAttr ? { filter: filterAttr } : {}),
  };
  let arrowheads: SVGElement[] = [];
  if (g.kind === "connector") {
    const route = g.route ?? connectorRoute(g.routing, g.axis, g.flipH, g.flipV, w, h);
    const pts = route.points.map((point) => ({ x: point.x + padX, y: point.y + padY }));
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    if (route.kind === "straight") {
      geometryEl = document.createElementNS(SVG_NS, "line");
      setAttrs(geometryEl, { x1: first.x, y1: first.y, x2: last.x, y2: last.y, fill: "none", ...stroke, ...(filterAttr ? { filter: filterAttr } : {}) });
    } else {
      const control1 = pts[1]!;
      const control2 = pts[2]!;
      const d = route.kind === "elbow"
        ? `M${first.x} ${first.y} L${control1.x} ${control1.y} L${control2.x} ${control2.y} L${last.x} ${last.y}`
        : `M${first.x} ${first.y} C${control1.x} ${control1.y} ${control2.x} ${control2.y} ${last.x} ${last.y}`;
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
    geometryEl = document.createElementNS(SVG_NS, "line");
    setAttrs(geometryEl, { x1, y1, x2, y2, fill: "none", ...stroke, ...(filterAttr ? { filter: filterAttr } : {}) });
    if (node.stroke) {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const start = node.stroke.startArrow;
      const end = node.stroke.endArrow;
      if (start && start !== "none") arrowheads.push(buildArrowHead(start, x1, y1, angle + Math.PI, node.stroke));
      if (end && end !== "none") arrowheads.push(buildArrowHead(end, x2, y2, angle, node.stroke));
    }
  } else if (g.kind === "ellipse") {
    geometryEl = document.createElementNS(SVG_NS, "ellipse");
    setAttrs(geometryEl, { cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2, ...attrs });
  } else if (g.kind === "roundRect") {
    const r = Math.max(0, Math.min(g.radius, w / 2, h / 2));
    geometryEl = document.createElementNS(SVG_NS, "rect");
    setAttrs(geometryEl, { x: 0, y: 0, width: w, height: h, rx: r, ry: r, ...attrs });
  } else if (g.kind === "rect") {
    geometryEl = document.createElementNS(SVG_NS, "rect");
    setAttrs(geometryEl, { x: 0, y: 0, width: w, height: h, ...attrs });
  } else if (g.kind === "preset") {
    const group = document.createElementNS(SVG_NS, "g");
    if (filterAttr) group.setAttribute("filter", filterAttr);
    const preset = evaluatePreset(g.name, { width: w, height: h, ...(g.adjustments ? { adjustments: g.adjustments } : {}) });
    for (const presetPath of preset.paths) {
      const path = document.createElementNS(SVG_NS, "path");
      let pathFill = fill.fill;
      if (presetPath.role === "detail") pathFill = "none";
      else if (presetPath.role === "shade" && presetPath.shade && /^#[0-9a-f]{6}$/i.test(pathFill)) pathFill = shadeColor(pathFill, presetPath.shade);
      const pathStroke = presetPath.stroke || presetPath.role === "detail" ? stroke : { stroke: "none" };
      setAttrs(path, {
        d: pathCommandsToD(presetPath.commands),
        fill: pathFill,
        ...(fill.fillOpacity !== undefined && presetPath.role !== "detail" ? { "fill-opacity": fill.fillOpacity } : {}),
        ...pathStroke,
      });
      group.appendChild(path);
    }
    geometryEl = group;
  } else {
    geometryEl = document.createElementNS(SVG_NS, "path");
    const sx = g.viewBox.width > 0 ? w / g.viewBox.width : 1;
    const sy = g.viewBox.height > 0 ? h / g.viewBox.height : 1;
    setAttrs(geometryEl, { d: pathCommandsToD(g.commands), transform: `scale(${sx} ${sy})`, ...attrs });
  }
  if (fill.defs || shadow.defs || glow.defs) {
    const defs = document.createElementNS(SVG_NS, "defs");
    defs.innerHTML = fill.defs + shadow.defs + glow.defs;
    svg.appendChild(defs);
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
  if (node.text) el.appendChild(renderTextBody(node.text, selectable));
  return el;
}
