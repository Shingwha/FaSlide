import type { ResolvedBackgroundLayer, Scene, SceneChartExNode, SceneChartNode, SceneEquationNode, SceneGroupNode, SceneNode, ScenePage } from "@faslide/ir";

import { renderChartSvg } from "./chart";
import { renderChartExSvg } from "./chartex";
import { loadSceneFonts, type SceneResources } from "./fonts";
import { renderImage, renderImageContent } from "./image";
import { cssGradient, rgbaCss } from "./paint";
import { renderShape } from "./shape";
import { renderTable } from "./table";

function renderGroup(node: SceneGroupNode, resources: SceneResources, selectable: boolean): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-group";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "group";
  const layer = document.createElement("div");
  layer.className = "sf-group-children";
  layer.dataset.groupId = node.id;
  for (const child of node.children) layer.appendChild(buildNode(child, resources, selectable));
  el.appendChild(layer);
  return el;
}

function renderChartHost(node: SceneChartNode | SceneChartExNode, content: SVGSVGElement): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-chart";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = node.kind;
  el.appendChild(content);
  return el;
}

function buildBackgroundLayer(layer: ResolvedBackgroundLayer, scene: Scene, resources: SceneResources): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-bg-layer";
  if (layer.kind === "solid") {
    el.style.background = rgbaCss(layer.color, layer.opacity ?? 1);
  } else if (layer.kind === "linearGradient") {
    el.style.backgroundImage = cssGradient(layer.angle, layer.stops);
  } else {
    if (layer.opacity !== undefined && layer.opacity < 1) el.style.opacity = String(layer.opacity);
    el.appendChild(renderImageContent(layer.frame ?? scene.size, layer.asset, layer.crop, undefined, layer.fit, resources));
  }
  return el;
}

function nodeSignature(node: SceneNode, resources: SceneResources): string {
  const url = node.kind === "picture" ? resources.images?.[node.asset] ?? "" : "";
  return JSON.stringify(node) + "|" + url;
}

function renderEquation(node: SceneEquationNode): HTMLElement {
  const el = document.createElement("div");
  el.className = "sf-node sf-equation";
  el.dataset.nodeId = node.id;
  el.dataset.nodeKind = "equation";
  el.style.display = "flex";
  el.style.alignItems = "center";
  el.style.justifyContent = node.align === "left" ? "flex-start" : node.align === "right" ? "flex-end" : "center";
  el.style.color = node.color;
  el.style.fontSize = `${node.fontSize}px`;
  el.style.lineHeight = "1.25";
  el.style.overflow = "visible";
  const holder = document.createElement("div");
  holder.style.maxWidth = "100%";
  holder.style.fontFamily = "'Cambria Math','STIX Two Math','Latin Modern Math',math";
  holder.innerHTML = node.mathml;
  el.appendChild(holder);
  return el;
}

interface NodeEntry {
  signature: string;
  element: HTMLElement;
}

function buildNode(node: SceneNode, resources: SceneResources, selectable: boolean): HTMLElement {
  let el: HTMLElement;
  switch (node.kind) {
    case "shape":
      el = renderShape(node, selectable);
      break;
    case "group":
      el = renderGroup(node, resources, selectable);
      break;
    case "picture":
      el = renderImage(node, resources);
      break;
    case "table":
      el = renderTable(node, selectable);
      break;
    case "chart":
      el = renderChartHost(node, renderChartSvg(node.chart, node.frame.width, node.frame.height));
      break;
    case "chartex":
      el = renderChartHost(node, renderChartExSvg(node.chart, node.frame.width, node.frame.height));
      break;
    default:
      el = renderEquation(node);
  }
  el.style.left = `${node.frame.x}px`;
  el.style.top = `${node.frame.y}px`;
  el.style.width = `${node.frame.width}px`;
  el.style.height = `${node.frame.height}px`;
  // Shapes and pictures apply their opacity to each paint/effect (like PowerPoint); groups are
  // resolved into their children by the compiler, so only native non-paint nodes keep CSS opacity.
  if (node.opacity !== undefined && node.opacity < 1 && node.kind !== "shape" && node.kind !== "picture" && node.kind !== "group") {
    el.style.opacity = String(node.opacity);
  }
  el.dataset.nodeLayer = node.layer ?? "content";
  return el;
}

export interface ScenePageOptions {
  /** Expose page text as selectable, assistive-technology-readable content. */
  selectable?: boolean;
}

export interface SceneRendererOptions extends ScenePageOptions {
  /** Disable font loading (e.g. SSR/unit environments). */
  loadFonts?: boolean;
}

function pageLabel(page: ScenePage): string {
  return `Page ${page.index + 1}${page.name ? ` · ${page.name}` : ""}`;
}

export class ScenePageView {
  readonly element: HTMLElement;
  private readonly bg: HTMLElement;
  private readonly nodesLayer: HTMLElement;
  private readonly nodeEntries = new Map<string, NodeEntry>();
  private readonly selectable: boolean;
  private bgSignature = "";
  private resources: SceneResources;
  private page: ScenePage;

  constructor(scene: Scene, page: ScenePage, resources: SceneResources = {}, options: ScenePageOptions = {}) {
    this.resources = resources;
    this.page = page;
    this.selectable = options.selectable === true;
    this.element = document.createElement("div");
    this.element.className = this.pageClassName;
    this.element.dataset.pageId = page.id;
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", pageLabel(page));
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

  private get pageClassName(): string {
    return this.selectable ? "sf-page sf-selectable" : "sf-page";
  }

  update(scene: Scene, page: ScenePage, resources: SceneResources = this.resources): void {
    this.page = page;
    this.resources = resources;
    this.element.className = this.pageClassName;
    this.element.style.width = `${scene.size.width}px`;
    this.element.style.height = `${scene.size.height}px`;
    this.element.dataset.pageId = page.id;
    this.element.setAttribute("aria-label", pageLabel(page));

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
        const element = buildNode(node, resources, this.selectable);
        if (entry) entry.element.replaceWith(element);
        entry = { signature, element };
        this.nodeEntries.set(node.id, entry);
      }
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

  destroy(): void {
    this.nodeEntries.clear();
    this.element.replaceChildren();
  }
}

export class SceneRenderer {
  scene: Scene;
  resources: SceneResources;
  private readonly views = new Map<string, ScenePageView>();
  private readonly options: SceneRendererOptions;
  private destroyed = false;

  constructor(scene: Scene, resources: SceneResources = {}, options: SceneRendererOptions = {}) {
    this.scene = scene;
    this.resources = resources;
    this.options = options;
    if (options.loadFonts !== false) void loadSceneFonts(scene, resources);
  }

  update(scene: Scene, resources: SceneResources = this.resources): void {
    if (this.destroyed) return;
    this.scene = scene;
    this.resources = resources;
    if (this.options.loadFonts !== false) void loadSceneFonts(scene, resources);
    const seen = new Set<string>();
    for (const page of scene.pages) {
      seen.add(page.id);
      const existing = this.views.get(page.id);
      if (existing) existing.update(scene, page, resources);
      else this.views.set(page.id, new ScenePageView(scene, page, resources, this.options));
    }
    for (const [id, view] of this.views) {
      if (seen.has(id)) continue;
      view.destroy();
      this.views.delete(id);
    }
  }

  getPage(pageId: string): HTMLElement {
    if (this.destroyed) throw new Error("SceneRenderer: renderer has been destroyed");
    let view = this.views.get(pageId);
    if (!view) {
      const page = this.scene.pages.find((p) => p.id === pageId);
      if (!page) throw new Error(`SceneRenderer: page not found: ${pageId}`);
      view = new ScenePageView(this.scene, page, this.resources, this.options);
      this.views.set(pageId, view);
    }
    return view.element;
  }

  view(pageId: string): ScenePageView | undefined {
    return this.views.get(pageId);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const view of this.views.values()) view.destroy();
    this.views.clear();
  }
}

export function createSceneRenderer(scene: Scene, resources: SceneResources = {}, options: SceneRendererOptions = {}): SceneRenderer {
  return new SceneRenderer(scene, resources, options);
}

export function renderScenePage(scene: Scene, pageOrIndex: ScenePage | number | string, resources: SceneResources = {}, options: ScenePageOptions = {}): HTMLElement {
  const page =
    typeof pageOrIndex === "object"
      ? pageOrIndex
      : typeof pageOrIndex === "number"
        ? scene.pages[pageOrIndex]
        : scene.pages.find((p) => p.id === pageOrIndex);
  if (!page) throw new Error("renderScenePage: page not found");
  return new ScenePageView(scene, page, resources, options).element;
}
