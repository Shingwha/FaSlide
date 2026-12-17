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
  type Diagnostic,
  type DocNode,
  type FormulaNodeDef,
  type GroupNodeDef,
  type HexColor,
  type ImageNodeDef,
  type LoadedAsset,
  type PaintDef,
  type Rect,
  type ResolvedBackgroundLayer,
  type ResolvedPaint,
  type ResolvedShadow,
  type ResolvedStroke,
  type Scene,
  type SceneAssetManifest,
  type SceneImageNode,
  type SceneFormulaNode,
  type SceneGroupNode,
  type SceneNode,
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
import type { DeckSpec } from "@faslide/sdk";
import {
  layoutNodes,
  layoutTable,
  layoutTextBody,
  type ComposeContext,
  type FramedVisualNode,
} from "./layout/index";
import { collectDocumentImageRefs, isLayoutKind, walkDocNodes } from "./walk";

export interface CompileOptions {
  assets?: AssetTable;
  fonts?: FontRegistry;
  /** Explicit opt-in for network downloads during compilation. The default is offline. */
  allowFontDownload?: boolean;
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
  const override = (node as any).__chartStyle as Record<string, any> | undefined;
  if (override) {
    const effective: any = { ...ctx.theme.data.chart };
    for (const [from, to] of [["titleSize", "titleSize"], ["labelSize", "labelSize"], ["axisSize", "axisSize"], ["legendSize", "legendSize"], ["titleColor", "titleColor"], ["labelColor", "labelColor"], ["axisColor", "axisColor"], ["gridColor", "gridColor"]] as const) {
      if (override[from] !== undefined) effective[to] = override[from];
    }
    for (const part of ["title", "label", "axis", "legend"] as const) {
      const key = override[`${part}StyleKey`];
      const role = key ? ctx.theme.type[key] : undefined;
      if (role) {
        if (part === "title" || part === "legend" || part === "axis") {
          effective[`${part}Size`] = role.size;
          effective[`${part}Color`] = role.color;
        }
        if (part === "label") {
          effective.labelSize = role.size;
          effective.labelColor = role.color;
        }
        if (part === "legend") effective.legendSize = role.size;
      }
    }
    if (override.legendColor) effective.labelColor = override.legendColor;
    if (typeof override.font === "string" && ctx.theme.fontStacks[override.font]) effective.fontStack = override.font;
    const scheme = ctx.theme.colors[ctx.schemeName] as any;
    const data = {
      ...scheme.data,
      ...(override.categorical ? { categorical: override.categorical } : {}),
      ...(override.sequential ? { sequential: override.sequential } : {}),
      ...(override.diverging ? { diverging: override.diverging } : {}),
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
  pageId: string;
  nodeId?: string;
}

function colorRoleOrDiag(ctx: ResolveCtx, role: string): string {
  const value = getColorRole(ctx.theme, ctx.schemeName, role);
  if (!value) {
    ctx.bag.error("THEME_UNKNOWN_ROLE", `配色方案 ${ctx.schemeName} 中不存在颜色角色 ${role}`, {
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
      ctx.bag.error("THEME_UNKNOWN_SHADOW", `Theme 中不存在阴影 token：${shadow}`, { pageId: ctx.pageId, nodeId: ctx.nodeId });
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
        ctx.bag.error("ASSET_MISSING", `背景图片资源缺失：${layer.asset}`, { pageId: ctx.pageId });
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
    let laid = layoutTextBody(node.text, frame, ctx);
    if (node.text.fit === "growShape" && laid.requiredHeight > frame.height + 0.5) {
      frame = { ...frame, height: laid.requiredHeight };
      laid = layoutTextBody(node.text, frame, ctx);
    } else if (node.text.fit !== "growShape") {
      if (laid.requiredHeight > frame.height + 0.5) {
        ctx.diagnostics.push(
          diagnostic(
            "error",
            "LAYOUT_OVERFLOW",
            `文字超出 Shape ${node.id ?? ""} 高度（需要 ${laid.requiredHeight.toFixed(1)}，实际 ${frame.height}）`,
            { pageId: ctx.pageId, nodeId: node.id },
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
    // Native ChartML has no whole-frame transparency. The optional modifier is ignored before Scene finalization.
    opacity: 1,
    frame,
    geometry: cloneJson(node.geometry),
    ...(fill ? { fill } : {}),
    ...(stroke ? { stroke } : {}),
    ...(shadow ? { shadow } : {}),
    ...(text ? { text } : {}),
  };
}

function resolveImage(node: ImageNodeDef & { frame: Rect }, resolve: ResolveCtx): SceneImageNode | null {
  const asset = resolve.assets.get(node.asset);
  if (!asset) {
    resolve.bag.error("ASSET_MISSING", `图片资源缺失：${node.asset}`, { pageId: resolve.pageId, nodeId: resolve.nodeId });
    return null;
  }
  if (asset.kind !== "image") {
    resolve.bag.error("ASSET_UNSUPPORTED", `资源 ${node.asset} 不是图片`, { pageId: resolve.pageId, nodeId: resolve.nodeId });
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
    kind: "image",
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

function resolveFormula(node: FormulaNodeDef & { frame: Rect }, ctx: ComposeContext, resolve: ResolveCtx): SceneFormulaNode | null {
  try {
    const color = resolveColor(ctx.theme, ctx.schemeName, node.color ?? "text");
    const mathml = latexToMathml(node.latex);
    const fontSize = Math.max(8, Math.min(200, Number.isFinite(node.fontSize) ? Number(node.fontSize) : 32));
    return {
      kind: "formula",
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
      diagnostic("error", "FORMULA_INVALID", `公式节点 ${node.id ?? ""} 无法解析：${error instanceof Error ? error.message : String(error)}`, {
        pageId: resolve.pageId,
        nodeId: node.id,
      }),
    );
    return null;
  }
}

/** 递归解析原生组合：子节点保持相对 group.frame 左上角的局部坐标，不经过流式排版。 */
function resolveGroup(node: GroupNodeDef & { frame: Rect }, ctx: ComposeContext, resolve: ResolveCtx): SceneGroupNode | null {
  const absFrame = node.frame;
  const opacityUnsupported = (child: SceneNode): boolean =>
    child.kind === "table" || child.kind === "chart" || child.kind === "chartex" || child.kind === "formula" ||
    (child.kind === "group" && child.children.some(opacityUnsupported));

  const resolveChild = (child: FramedVisualNode, origin: Rect): SceneNode | null => {
    if (child.kind === "group") {
      const nestedFrame = {
        x: child.frame.x - origin.x, y: child.frame.y - origin.y,
        width: child.frame.width, height: child.frame.height,
      };
      return buildGroup(child as unknown as GroupNodeDef & { frame: Rect }, nestedFrame);
    }
    const local = { ...child, frame: { x: child.frame.x - origin.x, y: child.frame.y - origin.y, width: child.frame.width, height: child.frame.height } };
    return resolveVisualNode(local as FramedVisualNode, { ...ctx, nodeId: child.id ?? ctx.nodeId }, { ...resolve, nodeId: child.id ?? resolve.nodeId });
  };

  const buildGroup = (absNode: GroupNodeDef & { frame: Rect }, sceneFrame: Rect): SceneGroupNode => {
    const children: SceneNode[] = [];
    const rawChildren = (absNode.children ?? []) as unknown as FramedVisualNode[];
    for (const raw of rawChildren) {
      // Nested layout containers use canvas coordinates and expand here, before native group-local conversion.
      if (isLayoutKind(raw.kind)) {
        const expanded = layoutNodes([raw as unknown as DocNode], { ...ctx, nodeId: raw.id ?? ctx.nodeId });
        for (const child of expanded) {
          const resolved = resolveChild(child, absFrame);
          if (resolved) children.push(resolved);
        }
        continue;
      }
      if (!raw.frame) {
        ctx.diagnostics.push(diagnostic("error", "DOC_MISSING_FRAME", `组合 ${absNode.id ?? ""} 的子节点 ${raw.id ?? ""} 缺少合法位置`, {
          pageId: resolve.pageId, nodeId: raw.id ?? absNode.id,
        }));
        continue;
      }
      const resolved = resolveChild(raw, absFrame);
      if (resolved) children.push(resolved);
    }
    const hasUnsupportedAlpha = children.some(opacityUnsupported);
    return {
      kind: "group",
      id: absNode.id ?? "group",
      ...(absNode.name ? { name: absNode.name } : {}),
      ...(absNode.tags ? { tags: [...absNode.tags] } : {}),
      ...(absNode.locked !== undefined ? { locked: absNode.locked } : {}),
      layer: absNode.layer ?? "content",
      opacity: hasUnsupportedAlpha ? 1 : absNode.opacity ?? 1,
      frame: { ...sceneFrame },
      children,
    };
  };

  return buildGroup(node, { ...absFrame });
}

function resolveVisualNode(node: FramedVisualNode, ctx: ComposeContext, resolve: ResolveCtx): SceneNode | null {
  resolve.nodeId = node.kind === "shape" || node.kind === "image" || node.kind === "table" || node.kind === "formula" ? node.id : undefined;
  switch (node.kind) {
    case "shape":
      return resolveShape(node as ShapeNodeDef & { frame: Rect }, { ...ctx, nodeId: node.id }, resolve);
    case "image":
      return resolveImage(node as ImageNodeDef & { frame: Rect }, resolve);
    case "table":
      return resolveTable(node as TableNodeDef & { frame: Rect }, ctx, resolve);
    case "chart": {
      const chart = resolveChartNode(node as ChartNodeDef & { frame: Rect }, ctx);
      if (chart) return chart;
      if (!ctx.diagnostics.some((d) => d.severity === "error" && d.nodeId === node.id && d.pageId === resolve.pageId)) {
        ctx.diagnostics.push(
          diagnostic("error", "CAPABILITY_UNSUPPORTED", `图表节点 ${node.id ?? ""} 的图表类型不受支持`, {
            pageId: resolve.pageId,
            nodeId: node.id,
          }),
        );
      }
      return null;
    }
    case "formula":
      return resolveFormula(node as FormulaNodeDef & { frame: Rect }, ctx, resolve);
    case "group":
      return resolveGroup(node as GroupNodeDef & { frame: Rect }, ctx, resolve);
  }
}

function buildEmptyScene(doc: DeckDoc): Scene {
  return {
    schema: 1,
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
  if (!doc || doc.schema !== 1) {
    bag.error("DOC_INVALID", `不支持的文档 schema：${String((doc as { schema?: unknown } | undefined)?.schema)}`);
    const scene = buildEmptyScene(doc ?? ({} as DeckDoc));
    return { result: { scene, diagnostics: bag.uniqueSorted(), pageHashes: {} } };
  }
  if (!doc.meta?.title) bag.error("DOC_INVALID", "DeckDoc.meta.title 不能为空");
  const sizeOk = validSize(doc.size ?? { width: 0, height: 0 });
  if (!sizeOk) bag.error("DOC_INVALID", "DeckDoc.size 必须为正数宽高");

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
      bag.error("ASSET_MISSING", `缺少图片资源：${assetId}`);
      continue;
    }
    if (asset.kind !== "image" || !asset.width || !asset.height) {
      bag.error("ASSET_UNSUPPORTED", `图片资源缺少尺寸或类型：${assetId}`);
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
      bag.error("FONT_MISSING", `主题字体 face 未加载：${faceId}`);
    }
  }

  const pages: ScenePage[] = [];
  const pageHashes: Record<string, string> = {};
  const ids = new Set<string>();
  let pageIndex = 0;
  for (const section of doc.sections ?? []) {
    if (section.id) {
      if (ids.has(section.id)) bag.error("DOC_DUPLICATE_ID", `重复的 Section id：${section.id}`);
      ids.add(section.id);
    }
    for (const slide of section.slides) {
      const schemeName = doc.theme.defaultScheme;
      if (!doc.theme.colors?.[schemeName]?.tokens) {
        bag.error("THEME_UNKNOWN_SCHEME", `主题配色方案不存在：${schemeName}`, { pageId: slide.id });
      }
      if (!slide.id) bag.error("DOC_INVALID", "Slide.id 不能为空", { pageId: slide.id });
      if (slide.id) {
        if (ids.has(slide.id)) bag.error("DOC_DUPLICATE_ID", `重复的 id：${slide.id}`, { pageId: slide.id });
        ids.add(slide.id);
      }
      const nodeIds: string[] = [];
      walkDocNodes(slide.nodes, (node) => {
        if (node.id) nodeIds.push(node.id);
      });
      const seenNodes = new Set<string>();
      for (const id of nodeIds) {
        if (seenNodes.has(id)) bag.error("DOC_DUPLICATE_ID", `同一页存在重复节点 id：${id}`, { pageId: slide.id, nodeId: id });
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
          pageId: slide.id,
          nodeId: node.id,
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
        if (typeof slide.transition === "string" && SLIDE_TRANSITION_SET.has(slide.transition)) {
          page.transition = slide.transition as SlideTransitionType;
        } else {
          bag.error("TRANSITION_UNSUPPORTED", `不支持的页面切换效果：${String(slide.transition)}；支持：${SLIDE_TRANSITIONS.join(", ")}`, { pageId: slide.id });
        }
      }
      const containerIds = new Set<string>();
      walkDocNodes(slide.nodes, (node) => {
        if (node.id && isLayoutKind(node.kind)) containerIds.add(node.id);
      });
      // Formula-bearing nodes are wrapped in mc:AlternateContent for Office compatibility.
      // PowerPoint rejects p:timing lookups into that wrapper, so reject those targets at compile time.
      const unsupportedTargetReasons = new Map<string, string>();
      const nodeHasFormula = (node: SceneNode): boolean =>
        node.kind === "formula" ||
        (node.kind === "shape" && !!node.text?.paragraphs.some((paragraph) => paragraph.lines.some((line) => line.spans.some((span) => span.formula)))) ||
        (node.kind === "table" && node.cells.some((cell) => cell.text?.paragraphs.some((paragraph) => paragraph.lines.some((line) => line.spans.some((span) => span.formula))))) ||
        (node.kind === "group" && node.children.some((child) => nodeHasFormula(child as SceneNode)));
      for (const node of ordered) {
        if (nodeHasFormula(node)) {
          unsupportedTargetReasons.set(
            node.id,
            `目标 ${node.id} 含原生公式（mc:AlternateContent 包裹，含子组合内的公式），PowerPoint 无法安全地将对象动画绑定到该包装；请改为动画同页的普通元素，或移除该节点动画`,
          );
        }
      }
      const authorAnimations = ((slide as any).__animations ?? []).filter((motion: any) => motion.__allowed === true).map((motion: any) => {
        const { __allowed: _allowed, ...spec } = motion;
        return spec;
      });
      if (authorAnimations.length > 0) {
        const safeAnimations = authorAnimations.filter((motion: any) => {
          const target = ordered.find((node) => node.id === motion.target);
          return !(target && (unsupportedTargetReasons.has(motion.target) || nodeHasFormula(target)));
        });
        if (safeAnimations.length > 0) {
          const motionResult = resolveSlideMotion(safeAnimations, { pageId: slide.id, nodeIds: new Set(ordered.map((node) => node.id)), containerIds, unsupportedTargetReasons: new Map() });
          for (const item of motionResult.diagnostics) bag.add(item);
          if (motionResult.animations.length > 0) page.motion = { animations: motionResult.animations };
        }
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
    assets: { fonts: fontManifest, images: imageManifest },
  };
  return { result: { scene, diagnostics: bag.uniqueSorted(), pageHashes }, fonts };
}

/**
 * Compile an authored DeckSpec. This is the only public compiler input contract;
 * normalization and capability elision happen before the Scene is finalized.
 */
export async function compileDeck(source: DeckSpec, options: CompileOptions = {}): Promise<CompileResult> {
  const normalized = normalizeAuthorDeck(source);
  const { result } = await compileNormalizedDeck(normalized.doc, options);
  return { ...result, diagnostics: sortDiagnostics([...normalized.diagnostics, ...result.diagnostics]) };
}
