import type {
  ArrowType,
  GeometryDef,
  ImageMaskDef,
  ResolvedBackgroundLayer,
  ResolvedPaint,
  ResolvedTableCellBorder,
  Scene,
  SceneChartExNode,
  SceneChartNode,
  SceneFormulaNode,
  SceneGroupNode,
  SceneImageNode,
  SceneNode,
  ScenePage,
  SceneShapeNode,
  SceneTableNode,
} from "@faslide/core";
import { renderChartSvg } from "./chart";
import { renderChartExSvg } from "./chartex";
import {
  cssGradient,
  paintToSvg,
  parseColor,
  rgbaCss,
  setAttrs,
  shadowFilterDef,
  SVG_NS,
  strokeAttributes,
} from "./paint";
import { renderTextBody } from "./text";

export interface SceneResources {
  /** face id -> URL of the TTF asset */
  fonts?: Record<string, string>;
  /** image asset id (as referenced in Scene) -> URL */
  images?: Record<string, string>;
}

export interface SceneRendererOptions {
  /** Disable font loading (e.g. SSR/unit environments). */
  loadFonts?: boolean;
}

let uid = 0;
const nextId = (prefix: string) => `${prefix}-${++uid}`;

/* -------------------------------------------------------------------------- */
/* Font loading                                                               */
/* -------------------------------------------------------------------------- */

const loadedFontKeys = new Set<string>();

/**
 * Register browser @font-face entries for every face in the scene using the same TTF assets as
 * the server-side shaping/layout code. Returns when all available faces have loaded (or failed).
 */
export async function loadSceneFonts(scene: Scene, resources: SceneResources = {}): Promise<void> {
  if (typeof document === "undefined" || typeof FontFace === "undefined") return;
  const tasks: Promise<unknown>[] = [];
  for (const face of Object.values(scene.assets.fonts)) {
    const url = resources.fonts?.[face.id];
    if (!url) continue;
    const key = `${face.family}|${face.weight}|${face.style}|${url}`;
    if (loadedFontKeys.has(key)) continue;
    loadedFontKeys.add(key);
    try {
      const cssFormat = face.format === "otf" ? "opentype" : "truetype";
      const fontFace = new FontFace(face.family, `url(${JSON.stringify(url)}) format("${cssFormat}")`, {
        weight: String(face.weight),
        style: face.style,
        display: "swap",
      });
      (document.fonts as unknown as { add(face: FontFace): void }).add(fontFace);
      tasks.push(fontFace.load().catch(() => undefined));
    } catch {
      // Unsupported FontFace options in an old browser: keep CSS font fallback.
    }
  }
  await Promise.all(tasks);
  try {
    await document.fonts.ready;
  } catch {
    /* ignore */
  }
}

/* -------------------------------------------------------------------------- */
/* Geometry and shapes                                                        */
/* -------------------------------------------------------------------------- */

function pathCommandsToD(geometry: Extract<GeometryDef, { kind: "path" }>): string {
  let d = "";
  for (const cmd of geometry.commands) {
    switch (cmd.type) {
      case "M":
        d += `M${cmd.x} ${cmd.y} `;
        break;
      case "L":
        d += `L${cmd.x} ${cmd.y} `;
        break;
      case "Q":
        d += `Q${cmd.cx} ${cmd.cy} ${cmd.x} ${cmd.y} `;
        break;
      case "C":
        d += `C${cmd.c1x} ${cmd.c1y} ${cmd.c2x} ${cmd.c2y} ${cmd.x} ${cmd.y} `;
        break;
      case "Z":
        d += "Z ";
        break;
    }
  }
  return d.trim();
}

/** Scale a path command list into pixel space (used by image masks via CSS clip-path: path()). */
function scaledPathCommandsToD(commands: Extract<GeometryDef, { kind: "path" }>["commands"], sx: number, sy: number): string {
  const n = (value: number) => Math.round(value * 1000) / 1000;
  let d = "";
  for (const cmd of commands) {
    switch (cmd.type) {
      case "M":
        d += `M${n(cmd.x * sx)} ${n(cmd.y * sy)} `;
        break;
      case "L":
        d += `L${n(cmd.x * sx)} ${n(cmd.y * sy)} `;
        break;
      case "Q":
        d += `Q${n(cmd.cx * sx)} ${n(cmd.cy * sy)} ${n(cmd.x * sx)} ${n(cmd.y * sy)} `;
        break;
      case "C":
        d += `C${n(cmd.c1x * sx)} ${n(cmd.c1y * sy)} ${n(cmd.c2x * sx)} ${n(cmd.c2y * sy)} ${n(cmd.x * sx)} ${n(cmd.y * sy)} `;
        break;
      case "Z":
        d += "Z ";
        break;
    }
  }
  return d.trim();
}

/** SVG arrowhead whose tip sits on the endpoint and points along angleRad (direction of travel outward). */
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

function buildShapeSvg(node: SceneShapeNode): SVGSVGElement {
  const w = Math.max(0, node.frame.width);
  const h = Math.max(0, node.frame.height);
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "sf-shape-svg");
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  svg.setAttribute("viewBox", `0 0 ${Math.max(1, w)} ${Math.max(1, h)}`);
  svg.setAttribute("aria-hidden", "true");
  const fill = paintToSvg(node.fill, nextId("fill"));
  const shadow = shadowFilterDef(node.shadow, nextId("shadow"));
  const stroke = strokeAttributes(node.stroke);
  let geometryEl: SVGElement;
  const g = node.geometry;
  const attrs: Record<string, string | number | undefined> = {
    fill: fill.fill,
    ...(fill.fillOpacity !== undefined ? { "fill-opacity": fill.fillOpacity } : {}),
    ...stroke,
    ...(shadow.filter ? { filter: shadow.filter } : {}),
  };
  let arrowheads: SVGElement[] = [];
  if (g.kind === "line") {
    const x1 = g.flipH ? w : 0;
    const y1 = g.flipV ? h : 0;
    const x2 = g.flipH ? 0 : w;
    const y2 = g.flipV ? 0 : h;
    geometryEl = document.createElementNS(SVG_NS, "line");
    setAttrs(geometryEl, { x1, y1, x2, y2, fill: "none", ...stroke });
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
  } else {
    geometryEl = document.createElementNS(SVG_NS, "path");
    const sx = g.viewBox.width > 0 ? w / g.viewBox.width : 1;
    const sy = g.viewBox.height > 0 ? h / g.viewBox.height : 1;
    setAttrs(geometryEl, {
      d: pathCommandsToD(g),
      transform: `scale(${sx} ${sy})`,
      "fill-rule": g.fillRule ?? "nonzero",
      ...attrs,
    });
  }
  if (fill.defs || shadow.defs) {
    const defs = document.createElementNS(SVG_NS, "defs");
    // defs may be generated by our own serializer; colors/numbers are strictly validated upstream.
    defs.innerHTML = fill.defs + shadow.defs;
    svg.appendChild(defs);
  }
  svg.appendChild(geometryEl);
  for (const arrow of arrowheads) svg.appendChild(arrow);
  return svg;
}

function renderShape(node: SceneShapeNode): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-shape";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "shape";
  el.appendChild(buildShapeSvg(node));
  if (node.text) el.appendChild(renderTextBody(node.text));
  return el;
}

function renderImageContent(
  frame: { width: number; height: number },
  asset: string,
  crop: { left: number; top: number; right: number; bottom: number } | undefined,
  alt: string | undefined,
  resources: SceneResources,
): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "sf-image";
  const url = resources.images?.[asset];
  if (!url) {
    wrap.classList.add("sf-missing");
    wrap.textContent = `缺失图片：${asset}`;
    return wrap;
  }
  const img = document.createElement("img");
  img.src = url;
  img.alt = alt ?? "";
  img.draggable = false;
  img.decoding = "async";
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

/** CSS clip-path / border-radius projection of the image mask. */
function applyImageMaskCss(content: HTMLElement, mask: ImageMaskDef | undefined, frame: { width: number; height: number }): void {
  if (!mask || mask.kind === "rect") return;
  if (mask.kind === "roundRect") {
    const r = Math.max(0, Math.min(mask.radius, frame.width / 2, frame.height / 2));
    content.style.borderRadius = `${r}px`;
  } else if (mask.kind === "ellipse") {
    content.style.borderRadius = "50%";
  } else {
    const d = imageMaskPathD(mask, frame.width, frame.height);
    if (d) content.style.clipPath = `path('${d}')`;
  }
}

/** SVG stroke outline that follows the image mask (drawn above the clipped picture). */
function buildImageOutlineSvg(node: SceneImageNode): SVGSVGElement | null {
  if (!node.border) return null;
  const w = Math.max(0, node.frame.width);
  const h = Math.max(0, node.frame.height);
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "sf-image-outline");
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  svg.setAttribute("viewBox", `0 0 ${Math.max(1, w)} ${Math.max(1, h)}`);
  svg.setAttribute("aria-hidden", "true");
  const attrs: Record<string, string | number> = { fill: "none", ...strokeAttributes(node.border) };
  const mask = node.mask;
  let shape: SVGElement;
  if (!mask || mask.kind === "rect") {
    shape = document.createElementNS(SVG_NS, "rect");
    setAttrs(shape, { x: 0, y: 0, width: w, height: h, ...attrs });
  } else if (mask.kind === "roundRect") {
    const r = Math.max(0, Math.min(mask.radius, w / 2, h / 2));
    shape = document.createElementNS(SVG_NS, "rect");
    setAttrs(shape, { x: 0, y: 0, width: w, height: h, rx: r, ry: r, ...attrs });
  } else if (mask.kind === "ellipse") {
    shape = document.createElementNS(SVG_NS, "ellipse");
    setAttrs(shape, { cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2, ...attrs });
  } else {
    const d = imageMaskPathD(mask, w, h);
    if (!d) return null;
    shape = document.createElementNS(SVG_NS, "path");
    setAttrs(shape, { d, ...attrs });
  }
  svg.appendChild(shape);
  return svg;
}

function renderImage(node: SceneImageNode, resources: SceneResources): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-image-node";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "image";
  const frame = document.createElement("div");
  frame.className = "sf-image-frame";
  if (node.shadow) {
    const { offsetX, offsetY, blur, color, opacity } = node.shadow;
    const alpha = parseColor(color).a * (opacity ?? 1);
    frame.style.filter = `drop-shadow(${offsetX}px ${offsetY}px ${Math.max(0, blur / 2)}px ${rgbaCss(color, alpha / Math.max(0.0001, parseColor(color).a))})`;
  }
  const content = renderImageContent(node.frame, node.asset, node.crop, node.alt, resources);
  applyImageMaskCss(content, node.mask, node.frame);
  frame.appendChild(content);
  const outline = buildImageOutlineSvg(node);
  if (outline) frame.appendChild(outline);
  el.appendChild(frame);
  return el;
}

/** 原生组合：容器定位到 group.frame，子节点以局部坐标直接定位，保留各自 data-node-id。 */
function renderGroup(node: SceneGroupNode, resources: SceneResources): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-group";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "group";
  const layer = document.createElement("div");
  layer.className = "sf-group-children";
  layer.dataset.groupId = node.id;
  for (const child of node.children) layer.appendChild(buildNode(child, resources));
  el.appendChild(layer);
  return el;
}

/* -------------------------------------------------------------------------- */
/* Tables & charts                                                            */
/* -------------------------------------------------------------------------- */

function tableCellBackground(paint: ResolvedPaint | undefined): string {
  if (!paint) return "transparent";
  if (paint.kind === "solid") return rgbaCss(paint.color, paint.opacity ?? 1);
  return cssGradient(paint.angle, paint.stops);
}

const TABLE_BORDER_CSS: Record<ResolvedTableCellBorder["dash"], string> = { solid: "solid", dash: "dashed", dot: "dotted" };

function renderTable(node: SceneTableNode): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-table";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "table";
  el.style.width = `${node.frame.width}px`;
  el.style.height = `${node.frame.height}px`;
  const xOffsets: number[] = [];
  const yOffsets: number[] = [];
  let x = 0;
  for (const w of node.columnWidths) {
    xOffsets.push(x);
    x += w;
  }
  let y = 0;
  for (const h of node.rowHeights) {
    yOffsets.push(y);
    y += h;
  }
  for (const cell of node.cells) {
    const div = document.createElement("div");
    div.className = "sf-table-cell";
    div.dataset.cellRow = String(cell.row);
    div.dataset.cellCol = String(cell.col);
    const cw = node.columnWidths.slice(cell.col, cell.col + cell.colSpan).reduce((a, b) => a + b, 0);
    const ch = node.rowHeights.slice(cell.row, cell.row + cell.rowSpan).reduce((a, b) => a + b, 0);
    const s = div.style;
    s.left = `${xOffsets[cell.col] ?? 0}px`;
    s.top = `${yOffsets[cell.row] ?? 0}px`;
    s.width = `${cw}px`;
    s.height = `${ch}px`;
    s.background = tableCellBackground(cell.fill);
    const borders = cell.borders ?? {
      top: node.borderWidth > 0 ? { color: node.borderColor, width: node.borderWidth, dash: "solid" as const } : null,
      right: node.borderWidth > 0 ? { color: node.borderColor, width: node.borderWidth, dash: "solid" as const } : null,
      bottom: node.borderWidth > 0 ? { color: node.borderColor, width: node.borderWidth, dash: "solid" as const } : null,
      left: node.borderWidth > 0 ? { color: node.borderColor, width: node.borderWidth, dash: "solid" as const } : null,
    };
    for (const [side, cssSide] of [["top", "Top"], ["right", "Right"], ["bottom", "Bottom"], ["left", "Left"]] as const) {
      const border = borders[side];
      if (border && border.width > 0) s[`border${cssSide}` as "borderTop"] = `${border.width}px ${TABLE_BORDER_CSS[border.dash] ?? "solid"} ${rgbaCss(border.color)}`;
      else s[`border${cssSide}` as "borderTop"] = "none";
    }
    if (cell.text) div.appendChild(renderTextBody(cell.text));
    el.appendChild(div);
  }
  return el;
}

function renderChart(node: SceneChartNode): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-chart";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "chart";
  el.appendChild(renderChartSvg(node.chart, node.frame.width, node.frame.height));
  return el;
}

function renderChartEx(node: SceneChartExNode): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-chart";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "chartex";
  el.appendChild(renderChartExSvg(node.chart, node.frame.width, node.frame.height));
  return el;
}

/* -------------------------------------------------------------------------- */
/* Backgrounds & pages                                                        */
/* -------------------------------------------------------------------------- */

function buildBackgroundLayer(layer: ResolvedBackgroundLayer, scene: Scene, resources: SceneResources): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-bg-layer";
  if (layer.kind === "solid") {
    el.style.background = rgbaCss(layer.color, layer.opacity ?? 1);
  } else if (layer.kind === "linearGradient") {
    el.style.backgroundImage = cssGradient(layer.angle, layer.stops);
  } else {
    if (layer.opacity !== undefined && layer.opacity < 1) el.style.opacity = String(layer.opacity);
    el.appendChild(renderImageContent(scene.size, layer.asset, layer.crop, undefined, resources));
  }
  return el;
}

function nodeSignature(node: SceneNode, resources: SceneResources): string {
  const url = node.kind === "image" ? resources.images?.[node.asset] ?? "" : "";
  return JSON.stringify(node) + "|" + url;
}

function renderFormula(node: SceneFormulaNode): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-formula";
  el.dataset.nodeKind = "formula";
  el.style.display = "flex";
  el.style.alignItems = "center";
  el.style.justifyContent = node.align === "start" ? "flex-start" : node.align === "end" ? "flex-end" : "center";
  el.style.color = node.color;
  el.style.fontSize = `${node.fontSize}px`;
  el.style.lineHeight = "1.25";
  el.style.overflow = "visible";
  const holder = document.createElement("div");
  holder.style.maxWidth = "100%";
  holder.innerHTML = node.mathml;
  el.appendChild(holder);
  return el;
}

interface NodeEntry {
  signature: string;
  element: HTMLElement;
}

function buildNode(node: SceneNode, resources: SceneResources): HTMLElement {
  const el =
    node.kind === "shape"
      ? renderShape(node)
      : node.kind === "group"
        ? renderGroup(node, resources)
      : node.kind === "image"
        ? renderImage(node, resources)
        : node.kind === "table"
          ? renderTable(node)
          : node.kind === "chart"
            ? renderChart(node)
            : node.kind === "chartex"
              ? renderChartEx(node)
              : renderFormula(node);
  el.style.left = `${node.frame.x}px`;
  el.style.top = `${node.frame.y}px`;
  el.style.width = `${node.frame.width}px`;
  el.style.height = `${node.frame.height}px`;
  if (node.opacity !== undefined && node.opacity < 1) el.style.opacity = String(node.opacity);
  const name = node.name ? ` · ${node.name}` : "";
  el.title = `${node.id}${name}`;
  el.dataset.nodeLayer = node.layer ?? "content";
  return el;
}

/**
 * A keyed DOM view of one ScenePage. Node elements with unchanged content/signature are reused
 * across updates; only changed nodes are rebuilt, so live refresh does not rebuild the stage.
 */
export class ScenePageView {
  readonly element: HTMLElement;
  private readonly bg: HTMLElement;
  private readonly nodesLayer: HTMLElement;
  private readonly nodeEntries = new Map<string, NodeEntry>();
  private bgSignature = "";
  private scene: Scene;
  private resources: SceneResources;
  private page: ScenePage;

  constructor(scene: Scene, page: ScenePage, resources: SceneResources = {}) {
    this.scene = scene;
    this.resources = resources;
    this.page = page;
    this.element = document.createElement("div");
    this.element.className = "sf-page";
    this.element.dataset.pageId = page.id;
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", `第 ${page.index + 1} 页${page.name ? ` · ${page.name}` : ""}`);
    this.bg = document.createElement("div");
    this.bg.className = "sf-page-bg";
    this.nodesLayer = document.createElement("div");
    this.nodesLayer.className = "sf-page-nodes";
    this.element.appendChild(this.bg);
    this.element.appendChild(this.nodesLayer);
    this.element.style.width = `${scene.size.width}px`;
    this.element.style.height = `${scene.size.height}px`;
    this.update(scene, page, resources);
  }

  update(scene: Scene, page: ScenePage, resources: SceneResources = this.resources): void {
    this.scene = scene;
    this.page = page;
    this.resources = resources;
    this.element.className = "sf-page";
    this.element.style.width = `${scene.size.width}px`;
    this.element.style.height = `${scene.size.height}px`;
    this.element.dataset.pageId = page.id;
    this.element.setAttribute("aria-label", `第 ${page.index + 1} 页${page.name ? ` · ${page.name}` : ""}`);

    const bgUrls = page.background.map((l) => (l.kind === "image" ? resources.images?.[l.asset] ?? "" : "")).join("|");
    const bgSignature = JSON.stringify(page.background) + "|" + bgUrls + "|" + scene.size.width + "x" + scene.size.height;
    if (bgSignature !== this.bgSignature) {
      this.bgSignature = bgSignature;
      this.bg.replaceChildren(...page.background.map((layer) => buildBackgroundLayer(layer, scene, resources)));
    }

    const seen = new Set<string>();
    for (const node of page.nodes) {
      const signature = nodeSignature(node, resources);
      let entry = this.nodeEntries.get(node.id);
      if (!entry || entry.signature !== signature) {
        const element = buildNode(node, resources);
        if (entry) entry.element.replaceWith(element);
        entry = { signature, element };
        this.nodeEntries.set(node.id, entry);
      }
      // Keep DOM order aligned with Scene paint order; appendChild reuses existing elements.
      this.nodesLayer.appendChild(entry.element);
      seen.add(node.id);
    }
    for (const [id, entry] of this.nodeEntries) {
      if (seen.has(id)) continue;
      entry.element.remove();
      this.nodeEntries.delete(id);
    }
  }

  get pageId(): string {
    return this.page.id;
  }
}

/**
 * Scene-level renderer. Pages are keyed by stable page id; page views update keyed nodes when
 * the server pushes a fresh Scene after a recompile.
 */
export class SceneRenderer {
  scene: Scene;
  resources: SceneResources;
  private readonly views = new Map<string, ScenePageView>();
  private readonly options: SceneRendererOptions;

  constructor(scene: Scene, resources: SceneResources = {}, options: SceneRendererOptions = {}) {
    this.scene = scene;
    this.resources = resources;
    this.options = options;
    if (options.loadFonts !== false) void loadSceneFonts(scene, resources);
  }

  update(scene: Scene, resources: SceneResources = this.resources): void {
    this.scene = scene;
    this.resources = resources;
    if (this.options.loadFonts !== false) void loadSceneFonts(scene, resources);
    for (const page of scene.pages) {
      const existing = this.views.get(page.id);
      if (existing) existing.update(scene, page, resources);
      else this.views.set(page.id, new ScenePageView(scene, page, resources));
    }
  }

  /** Returns the keyed DOM element for a page id or index (1-based index is accepted via page id lookup). */
  getPage(pageId: string): HTMLElement {
    let view = this.views.get(pageId);
    if (!view) {
      const page = this.scene.pages.find((p) => p.id === pageId);
      if (!page) throw new Error(`SceneRenderer: 页面不存在 ${pageId}`);
      view = new ScenePageView(this.scene, page, this.resources);
      this.views.set(pageId, view);
    }
    return view.element;
  }

  view(pageId: string): ScenePageView | undefined {
    return this.views.get(pageId);
  }
}

export function createSceneRenderer(scene: Scene, resources: SceneResources = {}, options: SceneRendererOptions = {}): SceneRenderer {
  return new SceneRenderer(scene, resources, options);
}

/** Create a detached, fully rendered page element (snapshot/screenshot/thumbnail use). */
export function renderScenePage(scene: Scene, pageOrIndex: ScenePage | number | string, resources: SceneResources = {}): HTMLElement {
  const page =
    typeof pageOrIndex === "object"
      ? pageOrIndex
      : typeof pageOrIndex === "number"
        ? scene.pages[pageOrIndex]
        : scene.pages.find((p) => p.id === pageOrIndex);
  if (!page) throw new Error("renderScenePage: 页面不存在");
  return new ScenePageView(scene, page, resources).element;
}

/** Small helper to find a node record by id within the current scene (read-only inspector use). */
export function findSceneNode(scene: Scene, nodeId: string): { page: ScenePage; node: SceneNode } | null {
  const findIn = (nodes: SceneNode[]): SceneNode | null => {
    for (const node of nodes) {
      if (node.id === nodeId) return node;
      if (node.kind === "group") {
        const nested = findIn(node.children);
        if (nested) return nested;
      }
    }
    return null;
  };
  for (const page of scene.pages) {
    const node = findIn(page.nodes);
    if (node) return { page, node };
  }
  return null;
}
