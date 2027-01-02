import { createHash } from "node:crypto";
import { CAPABILITIES, diagnostic, SCHEMA_VERSION, sortDiagnostics, transitionEffectDef, type Capability, type CapabilityReport, type CapabilityUsage, type Crop, type Diagnostic, type DiagnosticLocator, type NodeOrigin, type Rect } from "@faslide/contracts";
import { type AssetTable, type BackgroundDef, type ChartSpecDef, type ChartExSpecDef, type ChartNodeDef, type CompileResult, type DeckDoc, type DeckMeta, type DocNode, type EquationNodeDef, type GroupNodeDef, type HexColor, type PictureNodeDef, type LoadedAsset, type MotionSpec, type PaintDef, type ResolvedBackgroundLayer, type ResolvedGlow, type ResolvedPaint, type ResolvedShadow, type ResolvedStroke, type Scene, type SceneAssetManifest, type SceneGeometryDef, type ScenePictureNode, type SceneEquationNode, type SceneGroupNode, type SceneNode, type ScenePage, type SceneShapeNode, type SceneTableNode, type ShadowDef, type ShapeNodeDef, type StrokeDef, type TableNodeDef, type Theme } from "@faslide/ir";

import { resolveColor, getColorRole } from "@faslide/ir";

import { loadFontRegistry, resolveLibraryFontBytes, type FontRegistry } from "@faslide/fonts";
import { resolveChartSpec } from "./charts/index";
import { resolveChartExSpec } from "./charts/chartex";
import { latexToMathml } from "./formula/index";
import { resolveSlideMotion, type MotionTargetInfo } from "./motion";
import { normalizeAuthorDeck } from "./authoring/normalize";
import { resolveConnectors } from "./connector";
import { resolveGlowValue, resolvePaintValue, resolveShadowValue } from "./resolve/values";
import type { Presentation } from "@faslide/sdk";
import {
  layoutNodes,
  layoutTable,
  layoutTextBody,
  growShapeFrame,
  shapeTextFrame,
  type ComposeContext,
  type FramedVisualNode,
} from "./layout/index";
import { collectDocumentImageRefs, isLayoutKind, walkDocNodes } from "./walk";
import { nodeDiagnosticLocator } from "./locator";

export interface CompileOptions {
  assets?: AssetTable;
  fonts?: FontRegistry;
  /** Explicit opt-in for network downloads during compilation. The default is offline. */
  allowFontDownload?: boolean;
}

export interface Compilation {
  scene: Scene;
  assets: AssetTable;
  fonts?: FontRegistry;
  diagnostics: Diagnostic[];
  capabilities: CapabilityReport;
  pageHashes: Record<string, string>;
  meta: DeckMeta;
  /** Authored section ids in order (explicit ids or compiler defaults). */
  sectionIds: string[];
  source?: {
    entryPath: string;
    rootDir: string;
  };
}

/**
 * Load all theme font faces through one location-independent path.
 * `builtin:<file>` resolves through the font library (cache → download);
 * project-relative custom sources come from the supplied asset table.
 */
async function loadThemeFonts(theme: Theme, assets: AssetTable = new Map(), allowDownload = false): Promise<FontRegistry> {
  return loadFontRegistry(theme.fontFaces, async (source) => {
    const supplied = assets.get(source);
    if (supplied) return supplied.bytes;
    if (source.startsWith("builtin:")) {
      const face = Object.values(theme.fontFaces).find((candidate) => candidate.source === source);
      if (!face) throw new Error(`Built-in font source has no registered family: ${source}`);
      return resolveLibraryFontBytes(face.family, { allowDownload });
    }
    return null;
  });
}

function resolveChartNode(
  node: ChartNodeDef & { frame: Rect },
  ctx: ComposeContext,
): SceneNode | null {
  let chartTheme = ctx.theme;
  const override = node.chartStyle;
  if (override) {
    const effective: any = { ...ctx.theme.data.chart };
    effective.fontStack = override.fontStack;
    effective.titleFontStack = override.roles.title.font;
    effective.labelFontStack = override.roles.label.font;
    effective.axisFontStack = override.roles.axis.font;
    effective.legendFontStack = override.roles.legend.font;
    effective.titleSize = override.roles.title.size;
    effective.titleColor = override.roles.title.color;
    effective.labelSize = override.roles.label.size;
    effective.labelColor = override.roles.label.color;
    effective.axisSize = override.roles.axis.size;
    effective.axisColor = override.roles.axis.color;
    effective.legendSize = override.roles.legend.size;
    effective.legendColor = override.roles.legend.color;
    effective.gridColor = override.gridColor;
    effective.gridWidth = override.gridWidth;
    effective.gridDasharray = override.gridDasharray;
    effective.gridVisible = override.gridVisible;
    effective.chartArea = override.chartArea;
    effective.plotArea = override.plotArea;
    effective.axes = override.axes;
    effective.series = override.series;
    effective.dataLabels = override.dataLabels;
    effective.roleDecorations = Object.fromEntries(
      (["title", "label", "axis", "legend"] as const).map((role) => [role, {
        italic: override.roles[role].italic,
        underline: override.roles[role].underline,
        tracking: override.roles[role].tracking,
        fontWeight: override.roles[role].fontWeight,
        strike: override.roles[role].strike,
      }]),
    );
    const scheme = ctx.theme.colors[ctx.schemeName] as any;
    const data = {
      ...scheme.data,
      ...(override.palette ? { categorical: [...override.palette] } : {}),
    };
    chartTheme = {
      ...ctx.theme,
      data: { ...ctx.theme.data, chart: effective },
      colors: { ...ctx.theme.colors, [ctx.schemeName]: { ...scheme, data } },
    };
  }
  if (node.spec.type === "treemap" || node.spec.type === "sunburst") {
    const resolved = resolveChartExSpec(node.spec as ChartExSpecDef, chartTheme, ctx.schemeName);
    const locator = nodeDiagnosticLocator(ctx.origin, ctx.pageId, ctx.nodeId);
    for (const item of resolved.diagnostics) {
      ctx.diagnostics.push({ ...item, phase: "compile", ...(locator ? { locator: item.locator ?? locator } : {}) });
    }
    if (!resolved.chart || resolved.diagnostics.some((item) => item.severity === "error")) return null;
    ctx.diagnostics.push(diagnostic("info", "CAPABILITY_VERSION", `${node.spec.type} uses ChartEx and requires modern desktop PowerPoint.`, {
      phase: "compile",
      ...(locator ? { locator } : {}),
      details: { minimumPowerPoint: "2016", fallback: "image" },
    }));
    return {
      kind: "chartex",
      id: node.id ?? "chart",
      ...(node.name ? { name: node.name } : {}),
      ...(node.tags ? { tags: [...node.tags] } : {}),
      ...(node.locked !== undefined ? { locked: node.locked } : {}),
      layer: node.layer ?? "content",
      opacity: 1,
      frame: { ...node.frame! },
      chart: resolved.chart,
    };
  }
  const resolved = resolveChartSpec(node.spec as ChartSpecDef, chartTheme, ctx.schemeName);
  const locator = nodeDiagnosticLocator(ctx.origin, ctx.pageId, ctx.nodeId);
  for (const item of resolved.diagnostics) {
    ctx.diagnostics.push({ ...item, phase: "compile", ...(locator ? { locator: item.locator ?? locator } : {}) });
  }
  if (!resolved.chart || resolved.diagnostics.some((item) => item.severity === "error")) return null;
  if (resolved.chart.type === "waterfall") {
    ctx.diagnostics.push(diagnostic("warning", "CAPABILITY_APPROXIMATION", "Waterfall is exported as a stacked-column approximation.", {
      phase: "compile",
      ...(locator ? { locator } : {}),
    }));
  }
  return {
    kind: "chart",
    id: node.id ?? "chart",
    ...(node.name ? { name: node.name } : {}),
    ...(node.tags ? { tags: [...node.tags] } : {}),
    ...(node.locked !== undefined ? { locked: node.locked } : {}),
    layer: node.layer ?? "content",
    opacity: 1,
    frame: { ...node.frame! },
    chart: resolved.chart,
  };
}

class DiagnosticsBag {
  readonly items: Diagnostic[] = [];
  add(item: Diagnostic): void {
    this.items.push(item);
  }
  error(code: string, message: string, input: { locator?: DiagnosticLocator; details?: Record<string, unknown> } = {}): void {
    this.items.push(diagnostic("error", code, message, { phase: "compile", ...(input.locator ? { locator: input.locator } : {}), ...(input.details ? { details: input.details } : {}) }));
  }
  uniqueSorted(): Diagnostic[] {
    const seen = new Set<string>();
    const out: Diagnostic[] = [];
    for (const item of this.items) {
      const key = [item.severity, item.code, JSON.stringify(item.locator ?? {}), item.message].join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return sortDiagnostics(out);
  }
}

function validSize(size: { width: number; height: number }): boolean {
  return Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0;
}

function hashString(value: string, length = 16): string {
  return createHash("sha256").update(value).digest("hex").slice(0, length);
}

export function collectCapabilityReport(scene: Scene): CapabilityReport {
  const items: CapabilityUsage[] = [];
  const add = (capability: Capability, pageId?: string, nodeId?: string) => {
    items.push({
      id: capability.id,
      level: capability.level,
      ...(pageId ? { pageId } : {}),
      ...(nodeId ? { nodeId } : {}),
      ...(capability.minimumPowerPoint ? { minimumPowerPoint: capability.minimumPowerPoint } : {}),
      ...(capability.fallback ? { fallback: capability.fallback } : {}),
      ...(capability.note ? { note: capability.note } : {}),
    });
  };
  const visit = (node: SceneNode, pageId: string) => {
    if (node.kind === "group") {
      node.children.forEach((child) => visit(child, pageId));
      return;
    }
    if (node.kind === "equation") add(CAPABILITIES.equation, pageId, node.id);
    if (node.kind === "picture" && scene.assets.images[node.asset]?.mime === "image/svg+xml") {
      add(CAPABILITIES.svgImage, pageId, node.id);
    }
    if (node.kind === "chart") {
      add(node.chart.type === "waterfall" ? CAPABILITIES.waterfall : CAPABILITIES.chart, pageId, node.id);
    }
    if (node.kind === "chartex") {
      add(node.chart.type === "treemap" ? CAPABILITIES.treemap : CAPABILITIES.sunburst, pageId, node.id);
    }
  };
  for (const page of scene.pages) {
    page.nodes.forEach((node) => visit(node, page.id));
    if (page.motion) add(CAPABILITIES.objectAnimation, page.id);
    if (page.transition) {
      add(CAPABILITIES.slideTransition, page.id);
      if (page.transition.effect === "morph") add(CAPABILITIES.morphTransition, page.id);
    }
  }
  add(CAPABILITIES.fontEmbedding);
  return { items };
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function guessMime(asset: LoadedAsset): string {
  return asset.mime || "application/octet-stream";
}

function computeCoverCrop(asset: { width: number; height: number }, frame: { width: number; height: number }): Crop {
  const assetAspect = asset.width / asset.height;
  const frameAspect = frame.width / frame.height;
  if (!Number.isFinite(assetAspect) || !Number.isFinite(frameAspect) || assetAspect <= 0 || frameAspect <= 0) {
    return { left: 0, top: 0, right: 0, bottom: 0 };
  }
  if (assetAspect > frameAspect) {
    const total = 1 - frameAspect / assetAspect;
    return { left: total / 2, top: 0, right: total / 2, bottom: 0 };
  }
  const total = 1 - assetAspect / frameAspect;
  return { left: 0, top: total / 2, right: 0, bottom: total / 2 };
}

function fitContainFrame(frame: { x: number; y: number; width: number; height: number }, asset: { width: number; height: number }): Rect {
  const assetAspect = asset.width / asset.height;
  const frameAspect = frame.width / frame.height;
  if (!Number.isFinite(assetAspect) || assetAspect <= 0 || !Number.isFinite(frameAspect) || frameAspect <= 0) {
    return { ...frame };
  }
  if (assetAspect > frameAspect) {
    const h = frame.width / assetAspect;
    return { x: frame.x, y: frame.y + (frame.height - h) / 2, width: frame.width, height: h };
  }
  const w = frame.height * assetAspect;
  return { x: frame.x + (frame.width - w) / 2, y: frame.y, width: w, height: frame.height };
}

interface ResolveCtx {
  theme: Theme;
  schemeName: string;
  bag: DiagnosticsBag;
  assets: AssetTable;
  pageId: string;
  nodeId?: string;
  origin?: NodeOrigin;
  /** Slide box used to resolve background image fit/crop once for every renderer. */
  slideSize?: { width: number; height: number };
}

function colorRoleOrDiag(ctx: ResolveCtx, role: string): string {
  const value = getColorRole(ctx.theme, ctx.schemeName, role);
  if (!value) {
    ctx.bag.error("THEME_UNKNOWN_ROLE", `Color role ${JSON.stringify(role)} does not exist in scheme ${JSON.stringify(ctx.schemeName)}.`, {
      locator: nodeDiagnosticLocator(ctx.origin, ctx.pageId, ctx.nodeId),
    });
    return "#ff00ff";
  }
  return resolveColor(ctx.theme, ctx.schemeName, role);
}

function resolvePaint(paint: PaintDef | null | undefined, ctx: ResolveCtx): ResolvedPaint | undefined {
  return resolvePaintValue(paint, (role) => colorRoleOrDiag(ctx, role)) ?? undefined;
}

function resolveStroke(stroke: ShapeNodeDef["stroke"], ctx: ResolveCtx, keepArrows = false): ResolvedStroke | undefined {
  if (!stroke) return undefined;
  const arrow = (value: StrokeDef["startArrow"] | undefined) => (value && value !== "none" ? value : undefined);
  const startArrow = keepArrows ? arrow(stroke.startArrow) : undefined;
  const endArrow = keepArrows ? arrow(stroke.endArrow) : undefined;
  return {
    color: colorRoleOrDiag(ctx, stroke.color),
    width: stroke.width,
    dash: stroke.dash ?? "solid",
    ...(stroke.dasharray !== undefined ? { dasharray: stroke.dasharray } : {}),
    ...(stroke.linecap !== undefined ? { linecap: stroke.linecap } : {}),
    ...(stroke.linejoin !== undefined ? { linejoin: stroke.linejoin } : {}),
    ...(stroke.opacity !== undefined ? { opacity: stroke.opacity } : {}),
    ...(startArrow ? { startArrow } : {}),
    ...(endArrow ? { endArrow } : {}),
  };
}

function resolveShadow(shadow: ShapeNodeDef["shadow"], ctx: ResolveCtx): ResolvedShadow | undefined {
  if (!shadow) return undefined;
  let def: ShadowDef;
  if (typeof shadow === "string") {
    const token = ctx.theme.shadows[shadow];
    if (!token) {
      ctx.bag.error("THEME_UNKNOWN_SHADOW", `Unknown shadow token ${JSON.stringify(shadow)}.`, { locator: nodeDiagnosticLocator(ctx.origin, ctx.pageId, ctx.nodeId) });
      return undefined;
    }
    def = { ...token };
  } else def = shadow;
  return resolveShadowValue(def, (role) => colorRoleOrDiag(ctx, role));
}

function resolveGlow(glow: ShapeNodeDef["glow"], ctx: ResolveCtx): ResolvedGlow | undefined {
  if (!glow) return undefined;
  return resolveGlowValue(glow, (role) => colorRoleOrDiag(ctx, role));
}

function resolveBackground(
  bg: BackgroundDef | undefined,
  ctx: ResolveCtx,
): ResolvedBackgroundLayer[] {
  if (!bg || !bg.layers.length) {
    return [{ kind: "solid", color: colorRoleOrDiag(ctx, "background") }];
  }
  const layers: ResolvedBackgroundLayer[] = [];
  for (const layer of bg.layers) {
    if (layer.kind === "solid") {
      layers.push({ kind: "solid", color: colorRoleOrDiag(ctx, layer.color), ...(layer.opacity !== undefined ? { opacity: layer.opacity } : {}) });
    } else if (layer.kind === "linearGradient") {
      layers.push({
        kind: "linearGradient",
        angle: layer.angle,
        stops: layer.stops.map((stop) => ({
          position: stop.position,
          color: colorRoleOrDiag(ctx, stop.color),
          ...(stop.opacity !== undefined ? { opacity: stop.opacity } : {}),
        })),
      });
    } else {
      const asset = ctx.assets.get(layer.asset);
      if (!asset) {
        ctx.bag.error("ASSET_MISSING", `Missing background image asset: ${layer.asset}.`, { locator: { slideId: ctx.pageId } });
        continue;
      }
      const dims = asset.width && asset.height ? { width: asset.width, height: asset.height } : null;
      let frame = ctx.slideSize ? { x: 0, y: 0, width: ctx.slideSize.width, height: ctx.slideSize.height } : undefined;
      let crop = layer.crop ? { ...layer.crop } : undefined;
      if (frame && dims) {
        if (layer.fit === "contain") {
          frame = fitContainFrame(frame, dims);
          crop = crop ?? { left: 0, top: 0, right: 0, bottom: 0 };
        } else if (!crop) {
          crop = computeCoverCrop(dims, frame);
        }
      }
      layers.push({
        kind: "image",
        asset: layer.asset,
        fit: layer.fit,
        ...(frame ? { frame } : {}),
        ...(crop ? { crop } : {}),
        ...(layer.opacity !== undefined ? { opacity: layer.opacity } : {}),
      });
    }
  }
  return layers.length ? layers : [{ kind: "solid", color: colorRoleOrDiag(ctx, "background") }];
}

function resolveShape(node: ShapeNodeDef & { frame: Rect }, ctx: ComposeContext, resolve: ResolveCtx): SceneShapeNode | null {
  let frame = { ...node.frame };
  let text = undefined;
  if (node.text) {
    let textFrame = shapeTextFrame(node.geometry, frame);
    let laid = layoutTextBody(node.text, textFrame, ctx, { x: textFrame.x - frame.x, y: textFrame.y - frame.y });
    if (node.text.fit === "growShape" && laid.requiredHeight > textFrame.height + 0.5) {
      frame = growShapeFrame(node.geometry, frame, laid.requiredHeight);
      textFrame = shapeTextFrame(node.geometry, frame);
      laid = layoutTextBody(node.text, textFrame, ctx, { x: textFrame.x - frame.x, y: textFrame.y - frame.y });
    } else if (node.text.fit !== "growShape") {
      if (laid.requiredHeight > textFrame.height + 0.5) {
        ctx.diagnostics.push(
          diagnostic(
            "warning",
            "LAYOUT_OVERFLOW",
            `Text may overflow shape ${node.id ?? ""}: required height ${laid.requiredHeight.toFixed(1)}px, available ${textFrame.height.toFixed(1)}px. PowerPoint may render text outside the box.`,
            {
              phase: "compile",
              locator: nodeDiagnosticLocator(node.origin, ctx.pageId, node.id),
              details: { kind: "text", axis: "y", required: laid.requiredHeight, available: textFrame.height },
            },
          ),
        );
      }
      if (laid.horizontalOverflow) {
        ctx.diagnostics.push(
          diagnostic(
            "warning",
            "LAYOUT_OVERFLOW",
            `Text may overflow shape ${node.id ?? ""} horizontally: longest line ${laid.maxLineWidth.toFixed(1)}px, available ${laid.innerWidth.toFixed(1)}px.`,
            {
              phase: "compile",
              locator: nodeDiagnosticLocator(node.origin, ctx.pageId, node.id),
              details: { kind: "text", axis: "x", required: laid.maxLineWidth, available: laid.innerWidth },
            },
          ),
        );
      }
    }
    text = laid.body;
  }
  const fill = resolvePaint(node.fill, resolve);
  const stroke = resolveStroke(node.stroke, resolve, node.geometry.kind === "line" || node.geometry.kind === "connector");
  const shadow = resolveShadow(node.shadow, resolve);
  const glow = resolveGlow(node.glow, resolve);
  return {
    kind: "shape",
    id: node.id ?? "shape",
    ...(node.name ? { name: node.name } : {}),
    ...(node.tags ? { tags: [...node.tags] } : {}),
    ...(node.locked !== undefined ? { locked: node.locked } : {}),
    layer: node.layer ?? "content",
    opacity: node.opacity ?? 1,
    frame,
    geometry: cloneJson(node.geometry) as SceneGeometryDef,
    ...(fill ? { fill } : {}),
    ...(stroke ? { stroke } : {}),
    ...(shadow ? { shadow } : {}),
    ...(glow ? { glow } : {}),
    ...(text ? { text } : {}),
  };
}

function resolvePicture(node: PictureNodeDef & { frame: Rect }, resolve: ResolveCtx): ScenePictureNode | null {
  const asset = resolve.assets.get(node.asset);
  if (!asset) {
    resolve.bag.error("ASSET_MISSING", `Missing image asset: ${node.asset}.`, { locator: nodeDiagnosticLocator(node.origin, resolve.pageId, resolve.nodeId) });
    return null;
  }
  if (asset.kind !== "image") {
    resolve.bag.error("ASSET_UNSUPPORTED", `Asset ${node.asset} is not a supported image.`, { locator: nodeDiagnosticLocator(node.origin, resolve.pageId, resolve.nodeId) });
    return null;
  }
  const dims = asset.width && asset.height ? { width: asset.width, height: asset.height } : null;
  let frame = { ...node.frame };
  let crop: Crop | undefined = node.crop ? { ...node.crop } : undefined;
  if (node.fit === "contain") {
    if (dims) frame = fitContainFrame(frame, dims);
    crop = crop ?? { left: 0, top: 0, right: 0, bottom: 0 };
  } else if (!crop && dims) {
    crop = computeCoverCrop(dims, frame);
  }
  const border = resolveStroke(node.border, resolve);
  const shadow = resolveShadow(node.shadow, resolve);
  return {
    kind: "picture",
    id: node.id ?? "image",
    ...(node.name ? { name: node.name } : {}),
    ...(node.tags ? { tags: [...node.tags] } : {}),
    ...(node.locked !== undefined ? { locked: node.locked } : {}),
    layer: node.layer ?? "content",
    opacity: node.opacity ?? 1,
    frame,
    asset: node.asset,
    fit: node.fit,
    ...(crop ? { crop } : {}),
    ...(node.alt ? { alt: node.alt } : {}),
    ...(node.mask ? { mask: cloneJson(node.mask) } : {}),
    ...(border ? { border } : {}),
    ...(shadow ? { shadow } : {}),
  };
}

function resolveTable(node: TableNodeDef & { frame: Rect }, ctx: ComposeContext, resolve: ResolveCtx): SceneTableNode {
  const result = layoutTable(node, node.frame, { ...ctx, pageId: resolve.pageId, nodeId: resolve.nodeId, origin: node.origin });
  return {
    kind: "table",
    id: node.id ?? "table",
    ...(node.name ? { name: node.name } : {}),
    ...(node.tags ? { tags: [...node.tags] } : {}),
    ...(node.locked !== undefined ? { locked: node.locked } : {}),
    layer: node.layer ?? "content",
    // Native tables cannot carry a whole-object alpha; ignore the optional modifier in the normalized Scene.
    opacity: 1,
    frame: { ...node.frame, height: result.totalHeight },
    columnWidths: result.columnWidths,
    rowHeights: result.rowHeights,
    cells: result.cells,
    borderColor: result.borderColor,
    borderWidth: result.borderWidth,
  };
}

function resolveEquation(node: EquationNodeDef & { frame: Rect }, ctx: ComposeContext, resolve: ResolveCtx): SceneEquationNode | null {
  try {
    const color = resolveColor(ctx.theme, ctx.schemeName, node.color ?? "text");
    const mathml = latexToMathml(node.latex);
    const fontSize = Math.max(8, Math.min(200, Number.isFinite(node.fontSize) ? Number(node.fontSize) : 32));
    return {
      kind: "equation",
      id: node.id ?? "formula",
      ...(node.name ? { name: node.name } : {}),
      ...(node.tags ? { tags: [...node.tags] } : {}),
      ...(node.locked !== undefined ? { locked: node.locked } : {}),
      layer: node.layer ?? "content",
      opacity: node.opacity ?? 1,
      frame: { ...node.frame },
      latex: node.latex,
      mathml,
      fontSize,
      color: color as HexColor,
      align: node.align ?? "center",
    };
  } catch (error) {
    ctx.diagnostics.push(
      diagnostic("error", "FORMULA_INVALID", `Formula node ${node.id ?? ""} could not be parsed: ${error instanceof Error ? error.message : String(error)}`, {
        phase: "compile",
        locator: nodeDiagnosticLocator(node.origin, resolve.pageId, node.id),
      }),
    );
    return null;
  }
}

/** Resolve native groups; child frames are already group-local. */
/** Multiply a group's opacity into its descendants (PowerPoint has no group alpha; it fades each child). */
function applyOpacityToNode(node: SceneNode, multiplier: number): void {
  if (node.kind === "group") {
    for (const child of node.children) applyOpacityToNode(child, multiplier);
    return;
  }
  node.opacity = Math.max(0, Math.min(1, (node.opacity ?? 1) * multiplier));
}

function resolveGroup(node: GroupNodeDef & { frame: Rect }, ctx: ComposeContext, resolve: ResolveCtx): SceneGroupNode | null {
  const resolveChild = (child: FramedVisualNode): SceneNode | null => {
    if (child.kind === "group") {
      return buildGroup(child as unknown as GroupNodeDef & { frame: Rect }, { ...child.frame });
    }
    return resolveVisualNode({ ...child, frame: { ...child.frame } } as FramedVisualNode, { ...ctx, nodeId: child.id ?? ctx.nodeId, origin: child.origin }, { ...resolve, nodeId: child.id ?? resolve.nodeId, origin: child.origin });
  };

  const buildGroup = (absNode: GroupNodeDef & { frame: Rect }, sceneFrame: Rect): SceneGroupNode => {
    const children: SceneNode[] = [];
    const rawChildren = (absNode.children ?? []) as unknown as FramedVisualNode[];
    for (const raw of rawChildren) {
      // Nested layout containers use group-local coordinates.
      if (isLayoutKind(raw.kind)) {
        const expanded = layoutNodes([raw as unknown as DocNode], { ...ctx, nodeId: raw.id ?? ctx.nodeId });
        for (const child of expanded) {
          const resolved = resolveChild(child);
          if (resolved) children.push(resolved);
        }
        continue;
      }
      if (!raw.frame) {
        ctx.diagnostics.push(diagnostic("error", "DOC_MISSING_FRAME", `Child ${raw.id ?? ""} of group ${absNode.id ?? ""} has no valid frame.`, {
          phase: "compile",
          locator: nodeDiagnosticLocator(raw.origin ?? absNode.origin, resolve.pageId, raw.id ?? absNode.id),
        }));
        continue;
      }
      const resolved = resolveChild(raw);
      if (resolved) children.push(resolved);
    }
    const groupOpacity = Math.max(0, Math.min(1, absNode.opacity ?? 1));
    if (groupOpacity < 0.9995) {
      for (const child of children) applyOpacityToNode(child, groupOpacity);
    }
    return {
      kind: "group",
      id: absNode.id ?? "group",
      ...(absNode.name ? { name: absNode.name } : {}),
      ...(absNode.tags ? { tags: [...absNode.tags] } : {}),
      ...(absNode.locked !== undefined ? { locked: absNode.locked } : {}),
      layer: absNode.layer ?? "content",
      opacity: 1,
      frame: { ...sceneFrame },
      children,
    };
  };

  return buildGroup(node, { ...node.frame });
}

function resolveVisualNode(node: FramedVisualNode, ctx: ComposeContext, resolve: ResolveCtx): SceneNode | null {
  resolve.nodeId = node.kind === "shape" || node.kind === "picture" || node.kind === "table" || node.kind === "equation" ? node.id : undefined;
  resolve.origin = node.origin;
  const localCtx: ComposeContext = { ...ctx, nodeId: node.id, origin: node.origin };
  switch (node.kind) {
    case "shape":
      return resolveShape(node as ShapeNodeDef & { frame: Rect }, localCtx, resolve);
    case "picture":
      return resolvePicture(node as PictureNodeDef & { frame: Rect }, resolve);
    case "table":
      return resolveTable(node as TableNodeDef & { frame: Rect }, localCtx, resolve);
    case "chart": {
      const chart = resolveChartNode(node as ChartNodeDef & { frame: Rect }, localCtx);
      if (chart) return chart;
      const locator = nodeDiagnosticLocator(node.origin, resolve.pageId, node.id);
      if (!ctx.diagnostics.some((d) => d.severity === "error" && d.locator?.nodeId === node.id && d.locator?.slideId === resolve.pageId)) {
        ctx.diagnostics.push(
          diagnostic("error", "CAPABILITY_UNSUPPORTED", `Chart node ${node.id ?? ""} has an unsupported chart type.`, {
            phase: "compile",
            ...(locator ? { locator } : {}),
          }),
        );
      }
      return null;
    }
    case "equation":
      return resolveEquation(node as EquationNodeDef & { frame: Rect }, ctx, resolve);
    case "group":
      return resolveGroup(node as GroupNodeDef & { frame: Rect }, localCtx, resolve);
  }
}

function buildEmptyScene(doc: DeckDoc): Scene {
  return {
    schema: SCHEMA_VERSION,
    name: doc.meta?.title ?? "Untitled",
    size: { width: doc.size?.width ?? 1280, height: doc.size?.height ?? 720 },
    meta: { ...doc.meta, title: doc.meta?.title ?? "Untitled" },
    fontEmbedding: doc.fontEmbedding ?? "subset",
    pages: [],
    assets: { fonts: {}, images: {} },
  };
}

export interface CompileRun {
  result: CompileResult;
  fonts?: FontRegistry;
}

/**
 * Compile an already normalized DeckDoc into the deterministic Scene while retaining the loaded
 * font registry for project callers. Pure computation once assets/fonts are available.
 */
export async function compileNormalizedDeck(doc: DeckDoc, options: CompileOptions = {}): Promise<CompileRun> {
  const bag = new DiagnosticsBag();
  const assets: AssetTable = options.assets ?? new Map();
  if (!doc || doc.schema !== SCHEMA_VERSION) {
    bag.error("DOC_INVALID", `Unsupported document schema: ${String((doc as { schema?: unknown } | undefined)?.schema)}.`);
    const scene = buildEmptyScene(doc ?? ({} as DeckDoc));
    return { result: { scene, diagnostics: bag.uniqueSorted(), pageHashes: {} } };
  }
  if (!doc.meta?.title) bag.error("DOC_INVALID", "DeckDoc.meta.title must be non-empty.");
  const sizeOk = validSize(doc.size ?? { width: 0, height: 0 });
  if (!sizeOk) bag.error("DOC_INVALID", "DeckDoc.size must have positive finite width and height.");
  if (!doc.theme || !doc.theme.colors || !doc.theme.fontFaces) {
    bag.error("THEME_INVALID", "A materialized theme is required before compilation.");
    return { result: { scene: buildEmptyScene(doc), diagnostics: bag.uniqueSorted(), pageHashes: {} } };
  }

  let fonts: FontRegistry;
  if (options.fonts) {
    fonts = options.fonts;
  } else {
    try {
      fonts = await loadThemeFonts(doc.theme, assets, options.allowFontDownload === true);
    } catch (error) {
      bag.error("FONT_MISSING", `Failed to load a theme font: ${(error as Error).message}`);
      const scene = buildEmptyScene(doc);
      return { result: { scene, diagnostics: bag.uniqueSorted(), pageHashes: {} } };
    }
  }
  // A local font's family name comes from its own bytes, never from the filename or caller.
  for (const [faceId, def] of Object.entries(doc.theme.fontFaces)) {
    if (!fonts.has(faceId)) continue;
    def.family = fonts.get(faceId).familyName;
  }

  // Collect referenced images and validate them up front.
  const neededImages = collectDocumentImageRefs(doc);

  const imageManifest: SceneAssetManifest["images"] = {};
  for (const assetId of neededImages) {
    const asset = assets.get(assetId);
    if (!asset) {
      bag.error("ASSET_MISSING", `Missing image asset: ${assetId}.`);
      continue;
    }
    if (asset.kind !== "image" || !asset.width || !asset.height) {
      bag.error("ASSET_UNSUPPORTED", `Image asset is missing dimensions or has an unsupported type: ${assetId}.`);
      continue;
    }
    imageManifest[assetId] = {
      id: assetId,
      mime: guessMime(asset),
      width: asset.width,
      height: asset.height,
      hash: asset.hash,
    };
  }
  const fontManifest: SceneAssetManifest["fonts"] = {};
  for (const faceId of Object.keys(doc.theme.fontFaces)) {
    try {
      const font = fonts.get(faceId);
      fontManifest[faceId] = {
        id: faceId,
        family: font.familyName,
        weight: font.def.weight,
        style: font.def.style,
        format: font.def.format,
        source: doc.theme.fontFaces[faceId]!.source,
        embed: font.def.embed,
        hash: font.hash,
      };
    } catch {
      bag.error("FONT_MISSING", `Theme font face was not loaded: ${faceId}.`);
    }
  }

  const pages: ScenePage[] = [];
  const pageHashes: Record<string, string> = {};
  const ids = new Set<string>();
  let pageIndex = 0;
  for (const section of doc.sections ?? []) {
    if (section.id) {
      if (ids.has(section.id)) bag.error("DOC_DUPLICATE_ID", `Duplicate section id: ${section.id}.`);
      ids.add(section.id);
    }
    for (let sectionSlideIndex = 0; sectionSlideIndex < section.slides.length; sectionSlideIndex++) {
      const slide = section.slides[sectionSlideIndex]!;
      const slideNumber = pages.length + 1;
      const slideLocator = { slideId: slide.id, slideNumber, sectionId: section.id, sectionSlideIndex };
      const schemeName = doc.theme.defaultScheme;
      if (!doc.theme.colors?.[schemeName]?.tokens) {
        bag.error("THEME_UNKNOWN_SCHEME", `Unknown theme color scheme: ${schemeName}.`, { locator: slideLocator });
      }
      if (!slide.id) bag.error("DOC_INVALID", "Slide id must be non-empty.", { locator: slideLocator });
      if (slide.id) {
        if (ids.has(slide.id)) bag.error("DOC_DUPLICATE_ID", `Duplicate section or slide id: ${slide.id}.`, { locator: slideLocator });
        ids.add(slide.id);
      }
      const nodeIds: string[] = [];
      const originById = new Map<string, NodeOrigin>();
      walkDocNodes(slide.nodes, (node) => {
        if (node.id) {
          nodeIds.push(node.id);
          if (node.origin) originById.set(node.id, node.origin);
        }
      });
      const seenNodes = new Set<string>();
      for (const id of nodeIds) {
        if (seenNodes.has(id)) bag.error("DOC_DUPLICATE_ID", `Duplicate node id on the same slide: ${id}.`, { locator: nodeDiagnosticLocator(originById.get(id), slide.id, id) });
        seenNodes.add(id);
      }
      const ctx: ComposeContext = {
        theme: doc.theme,
        schemeName,
        fonts,
        diagnostics: bag.items,
        pageId: slide.id,
        assets,
      };
      const bgDef = slide.background ?? section.background ?? doc.defaults?.background;
      const background = resolveBackground(bgDef, {
        theme: doc.theme,
        schemeName,
        bag,
        assets,
        pageId: slide.id,
        slideSize: doc.size,
      });
      const framed = layoutNodes(slide.nodes, ctx);
      const connectors = resolveConnectors(framed, { pageId: slide.id, diagnostics: bag.items });
      const resolved: SceneNode[] = [];
      for (const node of framed) {
        let current: FramedVisualNode = node;
        if (node.kind === "shape" && node.geometry.kind === "connector") {
          const connector = connectors.get(node.id ?? "");
          if (!connector) continue;
          current = { ...node, frame: connector.frame, geometry: connector.geometry } as unknown as FramedVisualNode;
        }
        const ctxForNode = { ...ctx, nodeId: current.id, origin: current.origin };
        const sceneNode = resolveVisualNode(current, ctxForNode, {
          theme: doc.theme,
          schemeName,
          bag,
          assets,
          pageId: slide.id,
          nodeId: current.id,
          origin: current.origin,
        });
        if (sceneNode) resolved.push(sceneNode);
      }
      // chrome layer is painted beneath ordinary content; preserve relative order inside each layer.
      const ordered = [
        ...resolved.filter((node) => node.layer === "chrome"),
        ...resolved.filter((node) => node.layer !== "chrome"),
      ];
      const page: ScenePage = {
        id: slide.id,
        index: pageIndex++,
        ...(slide.name ? { name: slide.name } : {}),
        background,
        nodes: ordered,
        ...(slide.notes ? { notes: slide.notes } : {}),
      };
      if (slide.transition !== undefined) {
        const def = transitionEffectDef(slide.transition.effect);
        page.transition = {
          effect: slide.transition.effect,
          duration: slide.transition.duration ?? def.defaultDuration,
          ...(slide.transition.advanceAfter !== undefined ? { advanceAfter: slide.transition.advanceAfter } : {}),
          ...(slide.transition.by !== undefined ? { by: slide.transition.by } : {}),
        };
      }
      const containerIds = new Set<string>();
      const groupChildIds = new Set<string>();
      const markGroupChildren = (nodes: readonly DocNode[]): void => {
        for (const node of nodes) {
          if (node.kind === "group") walkDocNodes(node.children, (child) => { if (child.id) groupChildIds.add(child.id); });
          else if (node.kind === "container") markGroupChildren(node.children);
        }
      };
      markGroupChildren(slide.nodes);
      walkDocNodes(slide.nodes, (node) => {
        if (node.id && isLayoutKind(node.kind)) containerIds.add(node.id);
      });
      const authorAnimations: MotionSpec[] = slide.animations ?? [];
      if (authorAnimations.length > 0) {
        const targets = new Map<string, MotionTargetInfo>();
        for (const node of ordered) targets.set(node.id, { kind: node.kind, hasText: node.kind === "shape" && node.text !== undefined });
        const motionResult = resolveSlideMotion(authorAnimations, { pageId: slide.id, targets, containerIds, groupChildIds, origins: originById });
        for (const item of motionResult.diagnostics) bag.add(item);
        if (motionResult.motion) page.motion = motionResult.motion;
      }
      pages.push(page);
      pageHashes[page.id] = hashString(JSON.stringify(page), 24);
    }
  }

  const scene: Scene = {
    schema: SCHEMA_VERSION,
    name: doc.meta.title,
    size: { ...doc.size },
    meta: { ...doc.meta },
    fontEmbedding: doc.fontEmbedding ?? "subset",
    pages,
    assets: { fonts: fontManifest, images: imageManifest },
  };
  return { result: { scene, diagnostics: bag.uniqueSorted(), pageHashes }, fonts };
}

/**
 * Compile an authored Presentation. This is the only public compiler input contract;
 * normalization and capability elision happen before the Scene is finalized.
 */
export async function compileDeck(source: Presentation, options: CompileOptions = {}): Promise<Compilation> {
  const normalized = normalizeAuthorDeck(source);
  const assets = options.assets ?? new Map();
  const { result, fonts } = await compileNormalizedDeck(normalized.doc, { ...options, assets });
  return {
    ...result,
    assets,
    ...(fonts ? { fonts } : {}),
    diagnostics: sortDiagnostics([...normalized.diagnostics, ...result.diagnostics]),
    capabilities: collectCapabilityReport(result.scene),
    meta: normalized.doc.meta,
    sectionIds: normalized.doc.sections.map((section) => section.id),
  };
}
