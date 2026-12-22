import { createHash } from "node:crypto";
import {
  diagnostic,
  sortDiagnostics,
  type AssetTable,
  type BackgroundDef,
  type ChartSpecDef,
  type ChartExSpecDef,
  type ChartNodeDef,
  type CompileResult,
  type Crop,
  type DeckDoc,
  type DeckMeta,
  type Diagnostic,
  type DocNode,
  type EquationNodeDef,
  type GroupNodeDef,
  type HexColor,
  type PictureNodeDef,
  type LoadedAsset,
  type Model3DNodeDef,
  type PaintDef,
  type Rect,
  type ResolvedBackgroundLayer,
  type ResolvedPaint,
  type ResolvedShadow,
  type ResolvedStroke,
  type Scene,
  type SceneAssetManifest,
  type ScenePictureNode,
  type SceneEquationNode,
  type SceneGroupNode,
  type SceneNode,
  type SceneModelInfo,
  type ScenePage,
  type SceneShapeNode,
  type SceneTableNode,
  type ShadowDef,
  type ShapeNodeDef,
  type StrokeDef,
  type SlideTransitionType,
  type TableNodeDef,
  type Theme,
} from "@faslide/core";
import { resolveColor, getColorRole } from "@faslide/core";
import { loadFontRegistry, resolveLibraryFontBytes, type FontRegistry } from "@faslide/fonts";
import { resolveChartSpec } from "./charts/index";
import { resolveChartExSpec } from "./charts/chartex";
import { latexToMathml } from "./formula/index";
import { resolveSlideMotion } from "./motion";
import { normalizeAuthorDeck } from "./authoring/normalize";
import type { AuthorChildren, AuthorNode, Group as AuthorGroup, Presentation, Shape as AuthorShape, ShapeStyleInput } from "@faslide/sdk";
import { applyMetadata, detectModelFormat, Model3DError, optimizeScene, parseModelAsset, type Scene3D } from "@faslide/3d-core";
import { vectorizeModel3D } from "@faslide/3d-vector";
import {
  layoutNodes,
  layoutTable,
  layoutTextBody,
  growShapeFrame,
  shapeTextFrame,
  type ComposeContext,
  type FramedVisualNode,
} from "./layout/index";
import { collectDocumentImageRefs, collectDocumentModelRefs, isLayoutKind, walkDocNodes } from "./walk";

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
  pageHashes: Record<string, string>;
  meta: DeckMeta;
  source?: {
    entryPath: string;
    rootDir: string;
  };
}

/** Native full-page transitions accepted by SlideDoc.transition and written as p:transition. */
export const SLIDE_TRANSITIONS: readonly SlideTransitionType[] = ["fade", "push", "wipe", "cover", "dissolve", "zoom"];
const SLIDE_TRANSITION_SET = new Set<string>(SLIDE_TRANSITIONS);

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
    for (const item of resolved.diagnostics) {
      ctx.diagnostics.push({ ...item, pageId: ctx.pageId, nodeId: ctx.nodeId });
    }
    if (!resolved.chart) return null;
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
  for (const item of resolved.diagnostics) {
    ctx.diagnostics.push({ ...item, pageId: ctx.pageId, nodeId: ctx.nodeId });
  }
  if (!resolved.chart) return null;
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
  error(code: string, message: string, where: { pageId?: string; nodeId?: string; details?: Record<string, unknown> } = {}): void {
    this.items.push(diagnostic("error", code, message, where));
  }
  warning(code: string, message: string, where: { pageId?: string; nodeId?: string; details?: Record<string, unknown> } = {}): void {
    this.items.push(diagnostic("warning", code, message, where));
  }
  uniqueSorted(): Diagnostic[] {
    const seen = new Set<string>();
    const out: Diagnostic[] = [];
    for (const item of this.items) {
      const key = [item.severity, item.code, item.pageId ?? "", item.nodeId ?? "", item.message].join("|");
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

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function flattenAuthorNodes(value: AuthorChildren): AuthorNode[] {
  if (Array.isArray(value)) return value.flatMap((item) => flattenAuthorNodes(item));
  return value ? [value as AuthorNode] : [];
}

function generatedFill(value: unknown): PaintDef | null | undefined {
  if (value === undefined) return undefined;
  if (value === "none") return null;
  if (typeof value === "string") return { kind: "solid", color: value };
  if (value && typeof value === "object" && "color" in value) {
    const fill = value as { color: string; opacity?: number };
    return { kind: "solid", color: fill.color, ...(fill.opacity !== undefined ? { opacity: fill.opacity } : {}) };
  }
  return undefined;
}

function generatedStroke(value: unknown): StrokeDef | null | undefined {
  if (value === undefined) return undefined;
  if (value === "none") return null;
  if (typeof value === "string") return { color: value, width: 1, dash: "solid" };
  if (value && typeof value === "object" && "color" in value) {
    const stroke = value as { color: string; width?: unknown; dasharray?: string; opacity?: number };
    return {
      color: stroke.color,
      width: typeof stroke.width === "number" ? stroke.width : 1,
      dash: stroke.dasharray ? "dash" : "solid",
      ...(stroke.opacity !== undefined ? { opacity: stroke.opacity } : {}),
    };
  }
  return undefined;
}

function toCoreRect(frame: { left: number; top: number; width: number; height: number }): Rect {
  return { x: frame.left, y: frame.top, width: frame.width, height: frame.height };
}

function generatedGroupToDoc(node: AuthorGroup): GroupNodeDef {
  if (!node.frame) throw new Error("Generated model group has no frame.");
  const children = flattenAuthorNodes(node.children).map((child): GroupNodeDef["children"][number] => {
    if (child.kind === "group") return generatedGroupToDoc(child);
    if (child.kind !== "shape" || !child.frame) throw new Error(`Generated model child ${child.kind} is not supported.`);
    const shape: AuthorShape = child;
    const style = shape.style as ShapeStyleInput | undefined;
    const out: ShapeNodeDef = {
      kind: "shape",
      id: shape.id,
      name: shape.name,
      frame: toCoreRect(shape.frame!),
      opacity: shape.opacity,
      geometry: cloneJson(shape.geometry) as ShapeNodeDef["geometry"],
      fill: generatedFill(style?.fill),
      stroke: generatedStroke(style?.stroke),
    };
    return out;
  });
  return {
    kind: "group",
    id: node.id,
    name: node.name,
    opacity: node.opacity,
    frame: toCoreRect(node.frame),
    children,
  };
}

function guessMime(asset: LoadedAsset): string {
  return asset.mime || "application/octet-stream";
}

function computeCoverCrop(asset: { width: number; height: number }, box: { width: number; height: number }): Crop {
  const assetAspect = asset.width / asset.height;
  const boxAspect = box.width / box.height;
  if (!Number.isFinite(assetAspect) || !Number.isFinite(boxAspect) || assetAspect <= 0 || boxAspect <= 0) {
    return { left: 0, top: 0, right: 0, bottom: 0 };
  }
  if (assetAspect > boxAspect) {
    const total = 1 - boxAspect / assetAspect;
    return { left: total / 2, top: 0, right: total / 2, bottom: 0 };
  }
  const total = 1 - assetAspect / boxAspect;
  return { left: 0, top: total / 2, right: 0, bottom: total / 2 };
}

function fitContainFrame(box: { x: number; y: number; width: number; height: number }, asset: { width: number; height: number }): Rect {
  const assetAspect = asset.width / asset.height;
  const boxAspect = box.width / box.height;
  if (!Number.isFinite(assetAspect) || assetAspect <= 0 || !Number.isFinite(boxAspect) || boxAspect <= 0) {
    return { ...box };
  }
  if (assetAspect > boxAspect) {
    const h = box.width / assetAspect;
    return { x: box.x, y: box.y + (box.height - h) / 2, width: box.width, height: h };
  }
  const w = box.height * assetAspect;
  return { x: box.x + (box.width - w) / 2, y: box.y, width: w, height: box.height };
}

interface ResolveCtx {
  theme: Theme;
  schemeName: string;
  bag: DiagnosticsBag;
  assets: AssetTable;
  modelCache: Map<string, Scene3D>;
  pageId: string;
  nodeId?: string;
}

function colorRoleOrDiag(ctx: ResolveCtx, role: string): string {
  const value = getColorRole(ctx.theme, ctx.schemeName, role);
  if (!value) {
    ctx.bag.error("THEME_UNKNOWN_ROLE", `Color role ${JSON.stringify(role)} does not exist in scheme ${JSON.stringify(ctx.schemeName)}.`, {
      pageId: ctx.pageId,
      nodeId: ctx.nodeId,
    });
    return "#ff00ff";
  }
  return resolveColor(ctx.theme, ctx.schemeName, role);
}

function resolvePaint(paint: PaintDef | null | undefined, ctx: ResolveCtx): ResolvedPaint | undefined {
  if (paint == null) return undefined;
  if (paint.kind === "solid") {
    return {
      kind: "solid",
      color: colorRoleOrDiag(ctx, paint.color),
      ...(paint.opacity !== undefined ? { opacity: paint.opacity } : {}),
    };
  }
  return {
    kind: "linearGradient",
    angle: paint.angle,
    stops: paint.stops.map((stop) => ({
      position: stop.position,
      color: colorRoleOrDiag(ctx, stop.color),
      ...(stop.opacity !== undefined ? { opacity: stop.opacity } : {}),
    })),
  };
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
      ctx.bag.error("THEME_UNKNOWN_SHADOW", `Unknown shadow token ${JSON.stringify(shadow)}.`, { pageId: ctx.pageId, nodeId: ctx.nodeId });
      return undefined;
    }
    def = { ...token };
  } else def = shadow;
  return {
    color: colorRoleOrDiag(ctx, def.color),
    blur: def.blur,
    offsetX: def.offsetX,
    offsetY: def.offsetY,
    ...(def.opacity !== undefined ? { opacity: def.opacity } : {}),
  };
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
        ctx.bag.error("ASSET_MISSING", `Missing background image asset: ${layer.asset}.`, { pageId: ctx.pageId });
        continue;
      }
      layers.push({
        kind: "image",
        asset: layer.asset,
        fit: layer.fit,
        ...(layer.crop ? { crop: { ...layer.crop } } : {}),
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
    let laid = layoutTextBody(node.text, textFrame, ctx);
    if (node.text.fit === "growShape" && laid.requiredHeight > textFrame.height + 0.5) {
      frame = growShapeFrame(node.geometry, frame, laid.requiredHeight);
      textFrame = shapeTextFrame(node.geometry, frame);
      laid = layoutTextBody(node.text, textFrame, ctx);
    } else if (node.text.fit !== "growShape") {
      if (laid.requiredHeight > textFrame.height + 0.5) {
        ctx.diagnostics.push(
          diagnostic(
            "warning",
            "LAYOUT_OVERFLOW",
            `Text may overflow shape ${node.id ?? ""}: required height ${laid.requiredHeight.toFixed(1)}px, available ${textFrame.height.toFixed(1)}px. PowerPoint may render text outside the box.`,
            {
              pageId: ctx.pageId,
              nodeId: node.id,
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
              pageId: ctx.pageId,
              nodeId: node.id,
              details: { kind: "text", axis: "x", required: laid.maxLineWidth, available: laid.innerWidth },
            },
          ),
        );
      }
    }
    text = laid.body;
  }
  const fill = resolvePaint(node.fill, resolve);
  const stroke = resolveStroke(node.stroke, resolve, node.geometry.kind === "line");
  const shadow = resolveShadow(node.shadow, resolve);
  return {
    kind: "shape",
    id: node.id ?? "shape",
    ...(node.name ? { name: node.name } : {}),
    ...(node.tags ? { tags: [...node.tags] } : {}),
    ...(node.locked !== undefined ? { locked: node.locked } : {}),
    layer: node.layer ?? "content",
    opacity: node.opacity ?? 1,
    frame,
    geometry: cloneJson(node.geometry),
    ...(fill ? { fill } : {}),
    ...(stroke ? { stroke } : {}),
    ...(shadow ? { shadow } : {}),
    ...(text ? { text } : {}),
  };
}

function resolvePicture(node: PictureNodeDef & { frame: Rect }, resolve: ResolveCtx): ScenePictureNode | null {
  const asset = resolve.assets.get(node.asset);
  if (!asset) {
    resolve.bag.error("ASSET_MISSING", `Missing image asset: ${node.asset}.`, { pageId: resolve.pageId, nodeId: resolve.nodeId });
    return null;
  }
  if (asset.kind !== "image") {
    resolve.bag.error("ASSET_UNSUPPORTED", `Asset ${node.asset} is not a supported image.`, { pageId: resolve.pageId, nodeId: resolve.nodeId });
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
  const result = layoutTable(node, node.frame, { ...ctx, pageId: resolve.pageId, nodeId: resolve.nodeId });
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
        pageId: resolve.pageId,
        nodeId: node.id,
      }),
    );
    return null;
  }
}

/** Resolve native groups; child frames are already group-local. */
function resolveGroup(node: GroupNodeDef & { frame: Rect }, ctx: ComposeContext, resolve: ResolveCtx): SceneGroupNode | null {
  const resolveChild = (child: FramedVisualNode): SceneNode | null => {
    if (child.kind === "group") {
      return buildGroup(child as unknown as GroupNodeDef & { frame: Rect }, { ...child.frame });
    }
    return resolveVisualNode({ ...child, frame: { ...child.frame } } as FramedVisualNode, { ...ctx, nodeId: child.id ?? ctx.nodeId }, { ...resolve, nodeId: child.id ?? resolve.nodeId });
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
          pageId: resolve.pageId, nodeId: raw.id ?? absNode.id,
        }));
        continue;
      }
      const resolved = resolveChild(raw);
      if (resolved) children.push(resolved);
    }
    return {
      kind: "group",
      id: absNode.id ?? "group",
      ...(absNode.name ? { name: absNode.name } : {}),
      ...(absNode.tags ? { tags: [...absNode.tags] } : {}),
      ...(absNode.locked !== undefined ? { locked: absNode.locked } : {}),
      layer: absNode.layer ?? "content",
      opacity: absNode.opacity ?? 1,
      frame: { ...sceneFrame },
      children,
    };
  };

  return buildGroup(node, { ...node.frame });
}

function resolveModel3D(node: Model3DNodeDef & { frame: Rect }, ctx: ComposeContext, resolve: ResolveCtx): SceneGroupNode | null {
  const at = { pageId: resolve.pageId, nodeId: node.id };
  const asset = resolve.assets.get(node.asset);
  if (!asset) {
    resolve.bag.error("MODEL_ASSET_MISSING", `Missing model asset: ${node.asset}.`, at);
    return null;
  }
  if (asset.kind !== "model") {
    resolve.bag.error("MODEL_FORMAT_UNSUPPORTED", `Asset ${node.asset} is not a supported model.`, at);
    return null;
  }
  if (asset.metadataError) {
    resolve.bag.error("MODEL_INVALID_GEOMETRY", `Invalid metadata sidecar for ${node.asset}: ${asset.metadataError}`, at);
    return null;
  }
  const cacheKey = `${node.asset}:${asset.hash}`;
  let scene = resolve.modelCache.get(cacheKey);
  if (!scene) {
    try {
      let parsed = parseModelAsset(node.asset, asset.bytes);
      if (asset.metadata !== undefined) {
        if (!asset.metadata || typeof asset.metadata !== "object" || Array.isArray(asset.metadata)) {
          throw new Model3DError("MODEL_INVALID_GEOMETRY", `Metadata sidecar for ${node.asset} must be an object.`);
        }
        const metadata = applyMetadata(parsed, asset.metadata as Parameters<typeof applyMetadata>[1]);
        for (const partId of metadata.unknownParts) {
          resolve.bag.warning("MODEL_PART_UNKNOWN", `Metadata references unknown model part ${JSON.stringify(partId)}.`, { ...at, details: { partId } });
        }
        parsed = metadata.scene;
      }
      const preserveTriangles = asset.metadata !== undefined
        && typeof asset.metadata === "object"
        && asset.metadata !== null
        && !Array.isArray(asset.metadata)
        && (asset.metadata as { preserveTriangles?: unknown }).preserveTriangles === true;
      scene = optimizeScene(parsed, { mergeCoplanar: !preserveTriangles, maxFaces: 5000, maxParts: 256 });
      resolve.modelCache.set(cacheKey, scene);
    } catch (error) {
      const code = error instanceof Model3DError ? error.code : "MODEL_INVALID_GEOMETRY";
      resolve.bag.error(code, `Could not resolve model ${node.asset}: ${error instanceof Error ? error.message : String(error)}`, at);
      return null;
    }
  }
  for (const partId of node.view.parts ?? []) {
    if (!scene.parts.some((part) => part.id === partId)) {
      resolve.bag.warning("MODEL_PART_UNKNOWN", `View references unknown model part ${JSON.stringify(partId)}.`, { ...at, details: { partId } });
    }
  }
  try {
    const generated = vectorizeModel3D({
      id: node.id ?? "model",
      scene,
      box: { width: node.frame.width, height: node.frame.height },
      objectFit: node.fit,
      view: node.view,
      style: node.style,
      opacity: node.opacity,
      name: node.name,
    });
    const groupNode = generatedGroupToDoc(generated);
    groupNode.frame = { ...node.frame };
    const resolved = resolveGroup(groupNode, ctx, resolve);
    if (resolved && node.alt) resolved.alt = node.alt;
    return resolved;
  } catch (error) {
    const code = error instanceof Model3DError ? error.code : "MODEL_INVALID_GEOMETRY";
    resolve.bag.error(code, `Could not render model ${node.asset}: ${error instanceof Error ? error.message : String(error)}`, at);
    return null;
  }
}

function resolveVisualNode(node: FramedVisualNode, ctx: ComposeContext, resolve: ResolveCtx): SceneNode | null {
  resolve.nodeId = node.id;
  switch (node.kind) {
    case "shape":
      return resolveShape(node as ShapeNodeDef & { frame: Rect }, { ...ctx, nodeId: node.id }, resolve);
    case "picture":
      return resolvePicture(node as PictureNodeDef & { frame: Rect }, resolve);
    case "model3D":
      return resolveModel3D(node as Model3DNodeDef & { frame: Rect }, ctx, resolve);
    case "table":
      return resolveTable(node as TableNodeDef & { frame: Rect }, ctx, resolve);
    case "chart": {
      const chart = resolveChartNode(node as ChartNodeDef & { frame: Rect }, ctx);
      if (chart) return chart;
      if (!ctx.diagnostics.some((d) => d.severity === "error" && d.nodeId === node.id && d.pageId === resolve.pageId)) {
        ctx.diagnostics.push(
          diagnostic("error", "CAPABILITY_UNSUPPORTED", `Chart node ${node.id ?? ""} has an unsupported chart type.`, {
            pageId: resolve.pageId,
            nodeId: node.id,
          }),
        );
      }
      return null;
    }
    case "equation":
      return resolveEquation(node as EquationNodeDef & { frame: Rect }, ctx, resolve);
    case "group":
      return resolveGroup(node as GroupNodeDef & { frame: Rect }, ctx, resolve);
  }
}

function countSceneShapes(nodes: readonly SceneNode[]): number {
  return nodes.reduce((sum, node) => sum + 1 + (node.kind === "group" ? countSceneShapes(node.children) : 0), 0);
}

function buildEmptyScene(doc: DeckDoc): Scene {
  return {
    schema: 1,
    name: doc.meta?.title ?? "Untitled",
    size: { width: doc.size?.width ?? 1280, height: doc.size?.height ?? 720 },
    meta: { ...doc.meta, title: doc.meta?.title ?? "Untitled" },
    fontEmbedding: doc.fontEmbedding ?? "subset",
    pages: [],
    assets: { fonts: {}, images: {}, models: {} },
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
  if (!doc || doc.schema !== 1) {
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

  const neededModels = collectDocumentModelRefs(doc);
  const modelManifest: Record<string, SceneModelInfo> = {};
  for (const assetId of neededModels) {
    const asset = assets.get(assetId);
    if (!asset || asset.kind !== "model") continue;
    const extension = assetId.toLowerCase().match(/\.([^.]+)$/)?.[1];
    const format = asset.format ?? (extension === "glb" || extension === "obj" || extension === "stl" ? extension : undefined);
    if (!format) continue;
    try {
      detectModelFormat(assetId, asset.bytes);
      modelManifest[assetId] = { id: assetId, format, hash: asset.hash };
    } catch {
      // resolveModel3D reports the structured format diagnostic with page and node context.
    }
  }

  const pages: ScenePage[] = [];
  const pageHashes: Record<string, string> = {};
  const modelCache = new Map<string, Scene3D>();
  const ids = new Set<string>();
  let pageIndex = 0;
  for (const section of doc.sections ?? []) {
    if (section.id) {
      if (ids.has(section.id)) bag.error("DOC_DUPLICATE_ID", `Duplicate section id: ${section.id}.`);
      ids.add(section.id);
    }
    for (const slide of section.slides) {
      const schemeName = doc.theme.defaultScheme;
      if (!doc.theme.colors?.[schemeName]?.tokens) {
        bag.error("THEME_UNKNOWN_SCHEME", `Unknown theme color scheme: ${schemeName}.`, { pageId: slide.id });
      }
      if (!slide.id) bag.error("DOC_INVALID", "Slide id must be non-empty.", { pageId: slide.id });
      if (slide.id) {
        if (ids.has(slide.id)) bag.error("DOC_DUPLICATE_ID", `Duplicate section or slide id: ${slide.id}.`, { pageId: slide.id });
        ids.add(slide.id);
      }
      const nodeIds: string[] = [];
      walkDocNodes(slide.nodes, (node) => {
        if (node.id) nodeIds.push(node.id);
      });
      const seenNodes = new Set<string>();
      for (const id of nodeIds) {
        if (seenNodes.has(id)) bag.error("DOC_DUPLICATE_ID", `Duplicate node id on the same page: ${id}.`, { pageId: slide.id, nodeId: id });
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
        modelCache,
        pageId: slide.id,
      });
      const framed = layoutNodes(slide.nodes, ctx);
      const resolved: SceneNode[] = [];
      for (const node of framed) {
        const ctxForNode = { ...ctx, nodeId: node.id };
        const sceneNode = resolveVisualNode(node, ctxForNode, {
          theme: doc.theme,
          schemeName,
          bag,
          assets,
          modelCache,
          pageId: slide.id,
          nodeId: node.id,
        });
        if (sceneNode) resolved.push(sceneNode);
      }
      if (countSceneShapes(resolved) > 20000) {
        bag.error("MODEL_FACE_BUDGET_EXCEEDED", `Slide ${slide.id} exceeds the vector shape budget of 20000.`, { pageId: slide.id, details: { shapes: countSceneShapes(resolved), budget: 20000 } });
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
        if (typeof slide.transition === "string" && SLIDE_TRANSITION_SET.has(slide.transition)) {
          page.transition = slide.transition as SlideTransitionType;
        } else {
          bag.error("TRANSITION_UNSUPPORTED", `Unsupported slide transition ${JSON.stringify(slide.transition)}; use one of ${SLIDE_TRANSITIONS.join(", ")}.`, { pageId: slide.id });
        }
      }
      const containerIds = new Set<string>();
      walkDocNodes(slide.nodes, (node) => {
        if (node.id && isLayoutKind(node.kind)) containerIds.add(node.id);
      });
      // Normalization already rejects unsupported motion targets with structured diagnostics.
      const authorAnimations: unknown[] = slide.animations ?? [];
      if (authorAnimations.length > 0) {
        const motionResult = resolveSlideMotion(authorAnimations, { pageId: slide.id, nodeIds: new Set(ordered.map((node) => node.id)), containerIds });
        for (const item of motionResult.diagnostics) bag.add(item);
        if (motionResult.animations.length > 0) page.motion = { animations: motionResult.animations };
      }
      pages.push(page);
      pageHashes[page.id] = hashString(JSON.stringify(page), 24);
    }
  }

  const scene: Scene = {
    schema: 1,
    name: doc.meta.title,
    size: { ...doc.size },
    meta: { ...doc.meta },
    fontEmbedding: doc.fontEmbedding ?? "subset",
    pages,
    assets: { fonts: fontManifest, images: imageManifest, models: modelManifest },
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
    meta: normalized.doc.meta,
  };
}
