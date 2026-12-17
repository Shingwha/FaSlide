import {
  diagnostic,
  type BackgroundDef,
  type ChartNodeDef,
  type ChartSpecDef,
  type Diagnostic,
  type DocNode,
  type FormulaNodeDef,
  type GroupNodeDef,
  type ImageNodeDef,
  type PaintDef,
  type ParagraphDef,
  type Rect,
  type RunDef,
  type SectionDoc,
  type ShapeNodeDef,
  type SlideDoc,
  type TableCellDef,
  type TableNodeDef,
  type TextBodyDef,
  type DeckDoc,
} from "@faslide/core";
import type {
  AuthorNode,
  BackgroundInput,
  BoxInput,
  CellSpec,
  ChartSpec,
  DeckSpec,
  GroupSpec,
  ImageSpec,
  Paragraph,
  TableSpec,
  TextContent,
} from "@faslide/sdk";
import { materializeTheme, type AuthorThemeContext } from "./theme";

export interface NormalizeResult {
  doc: DeckDoc;
  diagnostics: Diagnostic[];
  themeCtx?: AuthorThemeContext;
}

function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function boxToFrame(input: BoxInput | undefined): Rect | undefined {
  if (input === undefined) return undefined;
  if (Array.isArray(input)) return { x: input[0], y: input[1], width: input[2], height: input[3] };
  if (isRecord(input)) return { x: input.x, y: input.y, width: input.width, height: input.height };
  return undefined;
}

function cloneFrame(frame: Rect | undefined): Rect | undefined {
  return frame ? { ...frame } : undefined;
}

function contentItems(content: TextContent): Array<string | Paragraph> {
  if (typeof content === "string" || (isRecord(content) && (content as any).__author === "paragraph")) return [content as string | Paragraph];
  if (Array.isArray(content)) return content as Array<string | Paragraph>;
  return [];
}

function normalizeTextBody(
  ctx: AuthorThemeContext,
  content: TextContent,
  options: Record<string, any>,
  where: string,
  at: { pageId?: string; nodeId?: string },
): TextBodyDef {
  const bodyOverrides: Record<string, any> = {};
  for (const key of ["font", "size", "lineHeight", "tracking", "color", "italic", "underline"]) {
    if (options[key] !== undefined) bodyOverrides[key] = options[key];
  }
  const baseRole = options.style === undefined && !Object.keys(bodyOverrides).length
    ? "__baseline"
    : (ctx.registerTextStyle(options.style ?? "__baseline", Object.keys(bodyOverrides).length ? bodyOverrides : undefined, `${where}.style`, at) ?? "__baseline");
  const color = options.color === undefined ? undefined : ctx.resolveColor(options.color, `${where}.color`, at);
  const body: TextBodyDef = {
    role: baseRole,
    paragraphs: [],
    ...(options.align ? { align: options.align } : {}),
    ...(options.verticalAlign ? { verticalAlign: options.verticalAlign } : {}),
    ...(color ? { color } : {}),
  };
  if (options.inset !== undefined) {
    const inset = ctx.resolveInsets(options.inset, `${where}.inset`, at);
    if (inset) body.inset = inset;
  }
  if (options.fit === "growShape" || options.fit === "fixed") body.fit = options.fit;
  const paragraphs: ParagraphDef[] = [];
  for (const item of contentItems(content)) {
    if (typeof item === "string") {
      for (const line of item.split("\n")) paragraphs.push({ runs: [{ text: line }] });
    } else if (isRecord(item) && item.__author === "paragraph") {
      paragraphs.push(normalizeParagraph(ctx, item as Paragraph, `${where}.paragraph[${paragraphs.length}]`, at));
    }
  }
  if (!paragraphs.length) paragraphs.push({ runs: [{ text: "" }] });
  body.paragraphs = paragraphs;
  return body;
}

function registerMark(ctx: AuthorThemeContext, props: Record<string, any>, where: string, at: { pageId?: string; nodeId?: string }): string | undefined {
  const mark: Record<string, any> = {};
  if (props.font !== undefined) {
    const font = ctx.resolveFontName(props.font, `${where}.font`, at);
    if (font) mark.font = font;
  }
  if (props.color !== undefined) {
    const color = ctx.resolveColor(props.color, `${where}.color`, at);
    if (color) mark.color = color;
  }
  if (props.italic !== undefined) mark.italic = props.italic === true;
  if (props.underline !== undefined) mark.underline = props.underline === true;
  if (!Object.keys(mark).length) return undefined;
  const key = `__mark_${hash(JSON.stringify(mark))}`;
  (ctx.theme.marks as any)[key] = mark;
  return key;
}

function hash(value: string): string {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) { h ^= value.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

function normalizeParagraph(ctx: AuthorThemeContext, input: Paragraph, where: string, at: { pageId?: string; nodeId?: string }): ParagraphDef {
  const overrides: Record<string, any> = {};
  for (const key of ["font", "size", "lineHeight", "tracking", "italic", "underline"]) {
    if ((input as any)[key] !== undefined) (overrides as any)[key] = (input as any)[key];
  }
  let role: string | undefined;
  if (input.style !== undefined || Object.keys(overrides).length) {
    role = ctx.registerTextStyle(input.style ?? "__baseline", Object.keys(overrides).length ? overrides : undefined, `${where}.style`, at);
  }
  const color = input.color === undefined ? undefined : ctx.resolveColor(input.color, `${where}.color`, at);
  const runs: RunDef[] = [];
  for (const part of input.parts ?? []) {
    if (typeof part === "string") { runs.push({ text: part }); continue; }
    if (!isRecord(part)) continue;
    if (part.__author === "inlineMath") {
      runs.push({ kind: "formula", latex: part.latex, text: "" } as any);
      continue;
    }
    if (part.__author === "span") {
      const override: Record<string, any> = {};
      for (const key of ["font", "size", "lineHeight", "tracking", "italic", "underline"]) {
        if ((part as any)[key] !== undefined) override[key] = (part as any)[key];
      }
      // Inline spans support font/color/italic/underline through the run-mark model.
      if (part.color !== undefined) override.color = part.color;
      const mark = registerMark(ctx, override, `${where}.span`, at);
      runs.push({ text: part.text, ...(mark ? { marks: [mark] } : {}) });
    }
  }
  if (!runs.length) runs.push({ text: "" });
  return {
    runs,
    ...(role ? { role } : {}),
    ...(input.align ? { align: input.align } : {}),
    ...(input.color !== undefined && color ? { color } : {}),
    ...(input.list ? { list: { ...input.list } } : {}),
    ...(typeof input.spaceBefore === "number" ? { spaceBefore: input.spaceBefore } : {}),
    ...(typeof input.spaceAfter === "number" ? { spaceAfter: input.spaceAfter } : {}),
  };
}

function normalizeGeometry(ctx: AuthorThemeContext, geo: any, where: string, at: any): any | undefined {
  if (!isRecord(geo) || typeof geo.kind !== "string") {
    ctx.diag("DOC_INVALID", `${where}.geometry 必须是几何对象`, at);
    return undefined;
  }
  if (geo.kind === "roundRect") {
    if (geo.radius === undefined) return { kind: "roundRect", radius: 12 };
    const radius = ctx.resolveNumber(geo.radius, "radius", `${where}.geometry.radius`, at);
    if (radius === undefined) return undefined;
    return { kind: "roundRect", radius: Math.max(0, radius) };
  }
  if (geo.kind === "rect" || geo.kind === "ellipse" || geo.kind === "line") return { ...geo };
  if (geo.kind === "path") {
    // The optional even-odd rule is not natively portable; it is ignored consistently for both renderers.
    const { fillRule: _ignored, ...rest } = geo;
    return { ...rest, viewBox: { ...geo.viewBox }, commands: geo.commands.map((cmd: any) => ({ ...cmd })) };
  }
  ctx.diag("DOC_INVALID", `${where}.geometry.kind 不受支持：${String(geo.kind)}`, at);
  return undefined;
}

function normalizeCommonStrokeAndShadow(ctx: AuthorThemeContext, input: any, out: any, where: string, at: any): void {
  if (input.fill !== undefined) {
    const paint = (ctx as any).normalizePaint(input.fill, `${where}.fill`, at);
    if (paint !== undefined) out.fill = paint;
  }
  if (input.stroke !== undefined) {
    const stroke = ctx.resolveStroke(input.stroke, `${where}.stroke`, at);
    if (stroke !== undefined) out.stroke = stroke;
  }
  if (input.shadow !== undefined) {
    const shadow = ctx.resolveShadow(input.shadow, `${where}.shadow`, at);
    if (shadow !== undefined) out.shadow = shadow;
  }
  if (input.opacity !== undefined) out.opacity = input.opacity;
  if (input.id !== undefined) out.id = input.id;
}

function normalizeMotion(ctx: AuthorThemeContext, input: any, out: any, at: any): void {
  if (input.motion === undefined) return;
  const list = Array.isArray(input.motion) ? input.motion : [input.motion];
  out.__motion = list.map((m: any) => ({ ...m }));
}

function normalizeShape(ctx: AuthorThemeContext, input: any, where: string, at: any): ShapeNodeDef | undefined {
  const out: any = { kind: "shape", geometry: normalizeGeometry(ctx, input.geometry, where, at) };
  if (!out.geometry) return undefined;
  const frame = boxToFrame(input.box);
  if (frame) out.frame = frame;
  const appearance = input.appearance !== undefined ? ctx.resolveSurfaceStyle(input.appearance, `${where}.appearance`, at) : undefined;
  if (appearance) {
    if (appearance.fill !== undefined) out.fill = appearance.fill;
    if (appearance.stroke !== undefined) out.stroke = appearance.stroke;
    if (appearance.shadow !== undefined) out.shadow = appearance.shadow;
    if (appearance.radius !== undefined && out.geometry.kind === "roundRect") out.geometry.radius = appearance.radius;
  }
  normalizeCommonStrokeAndShadow(ctx, input, out, where, at);
  if (input.radius !== undefined && input.radius !== null) {
    const radius = ctx.resolveNumber(input.radius, "radius", `${where}.radius`, at);
    if (radius !== undefined && out.geometry.kind === "roundRect") out.geometry.radius = Math.max(0, radius);
  }
  if (input.text !== undefined) {
    out.text = normalizeTextBody(ctx, input.text, {
      style: input.textStyle, color: input.textColor, align: input.textAlign,
      verticalAlign: input.verticalAlign, inset: input.inset, fit: input.fit,
    }, `${where}.text`, at);
  }
  normalizeMotion(ctx, input, out, at);
  return out;
}

function normalizeText(ctx: AuthorThemeContext, input: any, where: string, at: any): ShapeNodeDef | undefined {
  const out: any = { kind: "shape", geometry: { kind: "rect" } };
  const frame = boxToFrame(input.box);
  if (frame) out.frame = frame;
  if (input.id !== undefined) out.id = input.id;
  if (input.opacity !== undefined) out.opacity = input.opacity;
  out.text = normalizeTextBody(ctx, input.text, input, `${where}.text`, at);
  normalizeMotion(ctx, input, out, at);
  return out;
}

function normalizeImage(ctx: AuthorThemeContext, input: ImageSpec, where: string, at: any): ImageNodeDef | undefined {
  if (typeof input.src !== "string" || !input.src.trim()) { ctx.diag("ASSET_MISSING", `${where}.src 不能为空`, at); return undefined; }
  const out: any = { kind: "image", asset: input.src, fit: input.fit ?? "cover" };
  const frame = boxToFrame(input.box);
  if (frame) out.frame = frame;
  if (input.id !== undefined) out.id = input.id;
  if (input.opacity !== undefined) out.opacity = input.opacity;
  if (input.alt) out.alt = input.alt;
  if (input.crop) out.crop = { left: input.crop.left ?? 0, top: input.crop.top ?? 0, right: input.crop.right ?? 0, bottom: input.crop.bottom ?? 0 };
  if (input.border !== undefined) { const s = ctx.resolveStroke(input.border, `${where}.border`, at); if (s !== undefined) out.border = s; }
  if (input.shadow !== undefined) { const s = ctx.resolveShadow(input.shadow, `${where}.shadow`, at); if (s !== undefined) out.shadow = s; }
  if (input.radius !== undefined) { const r = ctx.resolveNumber(input.radius, "radius", `${where}.radius`, at); if (r !== undefined) out.mask = { kind: "roundRect", radius: Math.max(0, r) }; }
  if (input.shape !== undefined && !out.mask) {
    if (input.shape === "rect") out.mask = { kind: "rect" };
    else if (input.shape === "ellipse" || input.shape === "circle") out.mask = { kind: "ellipse" };
    else if (input.shape === "roundRect") out.mask = { kind: "roundRect", radius: 24 };
    else { ctx.diag("DOC_INVALID", `${where}.shape 不受支持：${String(input.shape)}`, at); }
  }
  if (input.mask !== undefined) out.mask = input.mask;
  normalizeMotion(ctx, input, out, at);
  return out;
}

function normalizeFormula(ctx: AuthorThemeContext, input: any, where: string, at: any): FormulaNodeDef | undefined {
  const out: any = { kind: "formula", latex: input.latex };
  const frame = boxToFrame(input.box);
  if (frame) out.frame = frame;
  if (input.id !== undefined) out.id = input.id;
  if (input.fontSize !== undefined) out.fontSize = input.fontSize;
  if (input.color !== undefined) { const c = ctx.resolveColor(input.color, `${where}.color`, at); if (c) out.color = c; }
  if (input.align !== undefined) out.align = input.align;
  if (input.opacity !== undefined) out.opacity = input.opacity;
  normalizeMotion(ctx, input, out, at);
  return out;
}

function normalizeCell(ctx: AuthorThemeContext, input: CellSpec, where: string, at: any, baseStyle: string): TableCellDef {
  const overrides: Record<string, any> = {};
  for (const key of ["font", "size", "color", "italic", "underline"]) if ((input as any)[key] !== undefined) overrides[key] = (input as any)[key];
  if (input.verticalAlign) overrides.verticalAlign = input.verticalAlign;
  if (input.align) overrides.align = input.align;
  const body = normalizeTextBody(ctx, input.text, { style: input.style ?? baseStyle, ...overrides, ...(input.align ? { align: input.align } : {}), ...(input.verticalAlign ? { verticalAlign: input.verticalAlign } : {}) }, `${where}.text`, at);
  const out: any = { text: body };
  if (input.colSpan !== undefined) out.colSpan = input.colSpan;
  if (input.rowSpan !== undefined) out.rowSpan = input.rowSpan;
  if (input.align !== undefined) out.align = input.align;
  if (input.fill !== undefined) { const p = (ctx as any).normalizePaint(input.fill, `${where}.fill`, at); if (p !== undefined) out.fill = p; }
  if (input.padding !== undefined) { const p = ctx.resolveInsets(input.padding, `${where}.padding`, at); if (p) out.padding = p; }
  if (input.borders !== undefined) {
    if (input.borders === null) out.borders = null;
    else {
      const borders: any = {};
      for (const side of ["top", "right", "bottom", "left"] as const) {
        const b = (input.borders as any)[side];
        if (b === undefined) continue;
        if (b === null) { borders[side] = null; continue; }
        const color = b.color === undefined ? undefined : ctx.resolveColor(b.color, `${where}.borders.${side}.color`, at);
        const width = b.width === undefined ? 1 : ctx.resolveNumber(b.width, "strokeWidth", `${where}.borders.${side}.width`, at);
        borders[side] = { ...(color ? { color } : {}), ...(width !== undefined ? { width } : {}), ...(b.dash ? { dash: b.dash } : {}) };
      }
      out.borders = borders;
    }
  }
  return out;
}

function normalizeTable(ctx: AuthorThemeContext, input: TableSpec, where: string, at: any): TableNodeDef | undefined {
  const styleDef = input.style !== undefined ? ctx.resolveTableStyle(input.style, `${where}.style`, at) : undefined;
  const out: any = { kind: "table" };
  const frame = boxToFrame(input.box);
  if (frame) out.frame = frame;
  if (input.id !== undefined) out.id = input.id;
  if (input.opacity !== undefined) out.opacity = input.opacity;
  if (input.headerRows !== undefined) out.headerRows = input.headerRows;
  if (input.rowHeights !== undefined) out.rowHeights = [...input.rowHeights];
  if (input.stripeRows !== undefined) out.stripeRows = input.stripeRows;
  else if (styleDef?.stripeRows !== undefined) out.stripeRows = styleDef.stripeRows;
  if (input.padding !== undefined) {
    const p = ctx.resolveInsets(input.padding, `${where}.padding`, at);
    if (p) out.padding = p;
  } else if (styleDef?.paddingX !== undefined || styleDef?.paddingY !== undefined) {
    const padding: Record<string, number> = {};
    if (styleDef.paddingX !== undefined) { padding.left = styleDef.paddingX; padding.right = styleDef.paddingX; }
    if (styleDef.paddingY !== undefined) { padding.top = styleDef.paddingY; padding.bottom = styleDef.paddingY; }
    out.padding = padding;
  }
  const paintField = (value: any, name: string) => { if (value === undefined) return; const p = (ctx as any).normalizePaint(value, `${where}.${name}`, at); if (p !== undefined) out[name] = p; };
  // Resolved table styles already carry normalized PaintDef values (including null for transparent).
  // Only explicit table props go through the public paint normalizer here.
  for (const field of ["headerFill", "bodyFill", "stripeFill"] as const) {
    if (styleDef?.[field] !== undefined) out[field] = styleDef[field];
  }
  paintField(input.headerFill, "headerFill");
  paintField(input.bodyFill, "bodyFill");
  paintField(input.stripeFill, "stripeFill");
  if (input.border !== undefined) {
    if (input.border === null) out.border = null;
    else {
      const color = input.border.color === undefined ? undefined : ctx.resolveColor(input.border.color, `${where}.border.color`, at);
      const width = input.border.width === undefined ? undefined : ctx.resolveNumber(input.border.width, "strokeWidth", `${where}.border.width`, at);
      out.border = { ...(color ? { color } : {}), ...(width !== undefined ? { width } : {}), ...(input.border.dash ? { dash: input.border.dash } : {}) };
    }
  } else if (styleDef && (styleDef.borderColor || styleDef.borderWidth !== undefined)) {
    out.border = { ...(styleDef.borderColor ? { color: styleDef.borderColor } : {}), ...(styleDef.borderWidth !== undefined ? { width: styleDef.borderWidth } : {}), dash: "solid" };
  }
  out.columns = (input.columns ?? []).map((col) => typeof col === "number" ? { width: col } : { ...col });
  const headerRows = Math.max(0, Math.trunc(input.headerRows ?? 1));
  const resolveDefaultTextStyle = (header: boolean): string => {
    const kind = header ? "header" : "body";
    const directStyle = header ? input.headerStyle : input.bodyStyle;
    const directColor = header ? input.headerColor : input.bodyColor;
    const baseline = header ? ctx.theme.data.table.headerRole : ctx.theme.data.table.bodyRole;
    let key: string | undefined;
    let color: string | undefined;
    if (directStyle !== undefined) {
      // Explicit table-level text style replaces the referenced style's role (and its color).
      key = ctx.registerTextStyle(directStyle, undefined, `${where}.${kind}Style`, at);
      color = directColor === undefined ? undefined : ctx.resolveColor(directColor, `${where}.${kind}Color`, at);
    } else {
      key = header ? styleDef?.headerStyleKey : styleDef?.bodyStyleKey;
      color = directColor === undefined
        ? (header ? styleDef?.headerColor : styleDef?.bodyColor)
        : ctx.resolveColor(directColor, `${where}.${kind}Color`, at);
    }
    let resolvedKey = key ?? baseline;
    if (resolvedKey === undefined) {
      ctx.diag("THEME_UNKNOWN_TYPE", `${where}.${kind}Style 无法解析为文字样式`, at);
      resolvedKey = "__baseline";
    }
    if (color !== undefined) {
      const withColor = ctx.registerTextStyle(resolvedKey, { color }, `${where}.${kind}Style`, at);
      if (withColor) resolvedKey = withColor;
    }
    return resolvedKey;
  };
  const headerBaseStyle = resolveDefaultTextStyle(true);
  const bodyBaseStyle = resolveDefaultTextStyle(false);
  out.rows = (input.rows ?? []).map((row, ri) => row.map((cell, ci) => {
    return normalizeCell(ctx, cell, `${where}.rows[${ri}][${ci}]`, at, ri < headerRows ? headerBaseStyle : bodyBaseStyle);
  }));
  normalizeMotion(ctx, input, out, at);
  return out;
}

function resolveSeriesColors(ctx: AuthorThemeContext, series: any[], where: string, at: any, fallback?: string[]): any[] {
  return (series ?? []).map((s, i) => {
    const out: any = { ...s };
    if (out.color !== undefined) {
      const c = ctx.resolveColor(out.color, `${where}.series[${i}].color`, at);
      if (c) out.color = c; else delete out.color;
    } else if (fallback && fallback.length) {
      out.color = fallback[i % fallback.length];
    }
    return out;
  });
}

function resolveChartStyleDef(ctx: AuthorThemeContext, style: any, where: string, at: any): any | undefined {
  if (style === undefined) return undefined;
  return ctx.resolveChartStyle(style, `${where}.style`, at);
}

function normalizeChartLike(ctx: AuthorThemeContext, input: ChartSpec | any, where: string, at: any): ChartNodeDef | undefined {
  const out: any = { kind: "chart" };
  const frame = boxToFrame(input.box);
  if (frame) out.frame = frame;
  if (input.id !== undefined) out.id = input.id;
  if (input.opacity !== undefined) out.opacity = input.opacity;
  const styleDef = resolveChartStyleDef(ctx, input.style, where, at);
  const spec: any = {
    type: input.type,
    categories: [...(input.categories ?? [])],
  };
  for (const key of ["title", "showLegend", "legendPosition", "showDataLabels", "yAxis", "radarStyle"]) {
    if (input[key] !== undefined) spec[key] = input[key];
  }
  const fallbackPalette: string[] | undefined = styleDef?.categorical;
  // Pie/doughnut must keep series[0].color as an explicit author override: injecting the first
  // palette color here would make the resolver treat a single-series circular chart as monochrome.
  // Uncolored circular charts receive their categorical palette through the resolved chart theme instead.
  const isValueChart = ["column", "bar", "line", "area", "radar", "waterfall"].includes(input.type);
  if (input.series !== undefined) {
    spec.series = resolveSeriesColors(ctx, input.series, where, at, isValueChart ? fallbackPalette : undefined);
  }
  if (input.flows !== undefined) {
    spec.flows = input.flows.map((f: any, i: number) => {
      const next: any = { ...f };
      if (f.color !== undefined) {
        const c = ctx.resolveColor(f.color, `${where}.flows[${i}].color`, at);
        if (c) next.color = c; else delete next.color;
      } else if (fallbackPalette?.length) next.color = fallbackPalette[i % fallbackPalette.length];
      return next;
    });
  }
  // Unknown-for-type fields are already prevented by authoring types; defensive checks live in resolver.
  out.spec = spec;
  if (styleDef) out.__chartStyle = styleDef;
  normalizeMotion(ctx, input, out, at);
  return out;
}

function normalizeHierarchyNodes(ctx: AuthorThemeContext, nodes: any, where: string, at: any, parentPath: string): any[] | undefined {
  if (nodes === undefined) return undefined;
  if (!Array.isArray(nodes)) return nodes as any;
  return nodes.map((input: any, index: number) => {
    const path = parentPath ? `${parentPath}-${index}` : `n${index}`;
    if (!isRecord(input)) return input;
    const out: any = {
      id: typeof input.id === "string" && input.id.trim().length > 0 ? input.id : path,
      name: input.name,
    };
    if (input.value !== undefined) out.value = input.value;
    if (input.color !== undefined) {
      const color = ctx.resolveColor(input.color, `${where}[${index}].color`, at);
      if (color) out.color = color;
    }
    if (input.children !== undefined) out.children = normalizeHierarchyNodes(ctx, input.children, `${where}[${index}].children`, at, path);
    return out;
  });
}

function normalizeHierarchyChart(ctx: AuthorThemeContext, input: any, where: string, at: any): ChartNodeDef | undefined {
  const out: any = { kind: "chart", spec: { type: input.type, nodes: normalizeHierarchyNodes(ctx, input.nodes, `${where}.nodes`, at, "") } };
  const frame = boxToFrame(input.box);
  if (frame) out.frame = frame;
  if (input.id !== undefined) out.id = input.id;
  if (input.opacity !== undefined) out.opacity = input.opacity;
  const styleDef = resolveChartStyleDef(ctx, input.style, where, at);
  for (const key of ["name", "title", "showLegend", "legendPosition", "showDataLabels", "labelContent", "levels"]) {
    if (input[key] !== undefined) out.spec[key] = input[key];
  }
  if (styleDef) out.__chartStyle = styleDef;
  normalizeMotion(ctx, input, out, at);
  return out;
}

function normalizeLayout(ctx: AuthorThemeContext, input: any, where: string, at: any): any {
  const out: any = { kind: input.__author, frame: boxToFrame(input.box) };
  if (input.id !== undefined) out.id = input.id;
  if (input.align !== undefined) out.align = input.align;
  if (input.gap !== undefined) { const g = ctx.resolveNumber(input.gap, "spacing", `${where}.gap`, at); if (g !== undefined) out.gap = g; }
  if (input.columnGap !== undefined) { const g = ctx.resolveNumber(input.columnGap, "spacing", `${where}.columnGap`, at); if (g !== undefined) out.columnGap = g; }
  if (input.rowGap !== undefined) { const g = ctx.resolveNumber(input.rowGap, "spacing", `${where}.rowGap`, at); if (g !== undefined) out.rowGap = g; }
  if (input.padding !== undefined) { const p = ctx.resolveInsets(input.padding, `${where}.padding`, at); if (p) out.padding = p; }
  if (input.columns !== undefined) out.columns = input.columns;
  out.children = (input.children ?? []).map((child: AuthorNode, i: number) => normalizeNode(ctx, child, `${where}.children[${i}]`, { ...at })).filter(Boolean);
  return out;
}

function unionFrames(frames: Rect[]): Rect | undefined {
  if (!frames.length) return undefined;
  const minX = Math.min(...frames.map((f) => f.x));
  const minY = Math.min(...frames.map((f) => f.y));
  const maxX = Math.max(...frames.map((f) => f.x + f.width));
  const maxY = Math.max(...frames.map((f) => f.y + f.height));
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

function declaredFrame(node: any): Rect | undefined {
  if (!isRecord(node)) return undefined;
  if (node.kind === "group") return boxToFrame(node.frame) ?? unionFrames((node.children ?? []).map(declaredFrame).filter(Boolean) as Rect[]);
  if (node.frame) return boxToFrame(node.frame);
  return undefined;
}

function normalizeGroup(ctx: AuthorThemeContext, input: GroupSpec, where: string, at: any): any {
  // Group children remain in canvas coordinates. resolveGroup in the compiler turns them into native
  // local coordinates after laying out any nested layout containers.
  const children = (input.children ?? []).map((child: AuthorNode, i: number) => normalizeNode(ctx, child, `${where}.children[${i}]`, { ...at })).filter(Boolean) as any[];
  const explicit = boxToFrame(input.box);
  const derived = unionFrames(children.map(declaredFrame).filter(Boolean) as Rect[]);
  const frame = explicit ?? derived;
  const out: any = { kind: "group", children };
  if (frame) out.frame = frame;
  if (input.id !== undefined) out.id = input.id;
  if (input.opacity !== undefined) out.opacity = input.opacity;
  normalizeMotion(ctx, input, out, at);
  return out;
}

function normalizeNode(ctx: AuthorThemeContext, input: any, where: string, at: any): any | undefined {
  if (!isRecord(input) || typeof input.__author !== "string") {
    ctx.diag("DOC_INVALID", `${where} 不是 SDK 构造的节点`, at);
    return undefined;
  }
  const nodeAt = { ...at, nodeId: input.id ?? at.nodeId };
  switch (input.__author) {
    case "text": return normalizeText(ctx, input, where, nodeAt);
    case "shape": return normalizeShape(ctx, input, where, nodeAt);
    case "image": return normalizeImage(ctx, input as ImageSpec, where, nodeAt);
    case "formula": return normalizeFormula(ctx, input, where, nodeAt);
    case "table": return normalizeTable(ctx, input as TableSpec, where, nodeAt);
    case "chart":
      return input.type === "treemap" || input.type === "sunburst"
        ? normalizeHierarchyChart(ctx, input, where, nodeAt)
        : normalizeChartLike(ctx, input, where, nodeAt);
    case "stack":
    case "row":
    case "grid": return normalizeLayout(ctx, input, where, nodeAt);
    case "group": return normalizeGroup(ctx, input as GroupSpec, where, nodeAt);
    default:
      ctx.diag("DOC_INVALID", `${where}.__author 不受支持：${String(input.__author)}`, nodeAt);
      return undefined;
  }
}

function normalizeBackground(ctx: AuthorThemeContext, input: any, where: string, at: any): BackgroundDef | undefined {
  if (input === undefined) return undefined;
  if (typeof input === "string" || (isRecord(input) && input.kind === "color")) {
    const c = ctx.resolveColor(input, `${where}`, at);
    return c ? { layers: [{ kind: "solid", color: c }] } : undefined;
  }
  if (isRecord(input) && input.__type === "linearGradient") {
    const stops = (input.stops ?? []).map((stop: any, i: number) => {
      const c = ctx.resolveColor(stop.color, `${where}.stops[${i}].color`, at);
      if (!c) return undefined;
      return { position: stop.position, color: c, ...(stop.opacity !== undefined ? { opacity: stop.opacity } : {}) };
    }).filter(Boolean);
    return stops.length >= 2 ? { layers: [{ kind: "linearGradient", angle: input.angle, stops }] } : undefined;
  }
  if (isRecord(input) && input.__type === "solid") {
    const c = ctx.resolveColor(input.color, `${where}.color`, at);
    return c ? { layers: [{ kind: "solid", color: c, ...(input.opacity !== undefined ? { opacity: input.opacity } : {}) }] } : undefined;
  }
  if (isRecord(input) && typeof input.image === "string") {
    return { layers: [{ kind: "image", asset: input.image, fit: input.fit ?? "cover", ...(input.crop ? { crop: { left: input.crop.left ?? 0, top: input.crop.top ?? 0, right: input.crop.right ?? 0, bottom: input.crop.bottom ?? 0 } } : {}), ...(input.opacity !== undefined ? { opacity: input.opacity } : {}) }] };
  }
  ctx.diag("THEME_INVALID", `${where} 不是合法背景`, at);
  return undefined;
}

function normalizeSize(size: unknown, diags: Diagnostic[]): { width: number; height: number } {
  if (size === undefined || size === "16:9") return { width: 1280, height: 720 };
  if (size === "4:3") return { width: 1024, height: 768 };
  if (isRecord(size)) return { width: size.width, height: size.height };
  diags.push(diagnostic("error", "DOC_INVALID", `不支持的画布尺寸：${JSON.stringify(size)}`));
  return { width: 1280, height: 720 };
}

/**
 * Normalize an authoring DeckSpec into the internal DeckDoc consumed by the layout/chart reso
lution kernel.
 */
export function normalizeAuthorDeck(source: DeckSpec): NormalizeResult {
  const diagnostics: Diagnostic[] = [];
  const publicTheme = source?.theme as any;
  if (!publicTheme || publicTheme.kind !== "theme") {
    diagnostics.push(diagnostic("error", "THEME_INVALID", "defineDeck 需要 defineTheme(...) 生成的主题"));
    return { doc: { schema: 1, meta: { title: "Untitled" }, size: { width: 1280, height: 720 }, theme: undefined as any, sections: [] }, diagnostics };
  }
  const themeCtx = materializeTheme(publicTheme, diagnostics);
  const title = typeof source.title === "string" ? source.title.trim() : "";
  if (!title) diagnostics.push(diagnostic("error", "DOC_INVALID", "演示 title 不能为空"));
  const size = normalizeSize(source.size, diagnostics);
  const meta: any = { title };
  for (const key of ["language", "author", "subject"] as const) if (source[key] !== undefined) meta[key] = source[key];
  const defaults: any = source.defaults?.background !== undefined ? { background: normalizeBackground(themeCtx, source.defaults.background, "defaults.background", {}) } : undefined;
  const sections: SectionDoc[] = [];
  let fontEmbedding: "none" | "subset" | "full" = "subset";
  if (source.fontEmbedding !== undefined && source.fontEmbedding !== "none" && source.fontEmbedding !== "subset" && source.fontEmbedding !== "full") {
    diagnostics.push(diagnostic("error", "DOC_INVALID", `fontEmbedding 仅支持 none/subset/full（收到 ${String(source.fontEmbedding)}）`));
  } else if (source.fontEmbedding !== undefined) {
    fontEmbedding = source.fontEmbedding;
  }
  (source.sections ?? []).forEach((sec: any, si: number) => {
    const sid = typeof sec.id === "string" && sec.id ? sec.id : `section-${si + 1}`;
    const section: any = { id: sid, ...(sec.title ? { title: sec.title } : {}), slides: [] };
    if (sec.background !== undefined) section.background = normalizeBackground(themeCtx, sec.background, `sections[${si}].background`, { pageId: sid });
    (sec.slides ?? []).forEach((slide: any, pi: number) => {
      const pageId = typeof slide.id === "string" && slide.id ? slide.id : `${sid}-slide-${pi + 1}`;
      const normalizedSlide: any = {
        id: pageId,
        ...(slide.notes ? { notes: slide.notes } : {}),
        ...(slide.transition !== undefined ? { transition: slide.transition } : {}),
        nodes: [],
        __animations: [],
      };
      if (slide.background !== undefined) normalizedSlide.background = normalizeBackground(themeCtx, slide.background, `slides[${pageId}].background`, { pageId });
      const nodes: any[] = [];
      (slide.children ?? []).forEach((child: any, ni: number) => {
        const node = normalizeNode(themeCtx, child, `slides[${pageId}].children[${ni}]`, { pageId });
        if (node) nodes.push(node);
      });
      // Assign internal ids only after explicit duplicate checks are meaningful. Existing layout expects ids;
      // deterministic keys do not leak into authoring declarations.
      let auto = 0;
      const assignIds = (node: any): void => {
        if (!node.id) node.id = `${pageId}:n${auto++}`;
        if (node.kind === "group" || node.kind === "stack" || node.kind === "row" || node.kind === "grid") for (const child of node.children ?? []) assignIds(child);
      };
      for (const node of nodes) assignIds(node);
      normalizedSlide.nodes = nodes;
      const collectMotion = (node: any, allowed: boolean, insideGroup: boolean): void => {
        const isLayout = node.kind === "stack" || node.kind === "row" || node.kind === "grid";
        const isGroup = node.kind === "group";
        if (Array.isArray(node.__motion) && allowed && !insideGroup && !isLayout) {
          for (const m of node.__motion) {
            const { motion: _ignored, ...motionSpec } = m as any;
            normalizedSlide.__animations.push({ ...motionSpec, target: node.id, __allowed: true });
          }
        }
        for (const child of node.children ?? []) {
          if (isGroup) collectMotion(child, false, true);
          else if (isLayout) collectMotion(child, allowed, insideGroup);
        }
      };
      for (const node of nodes) collectMotion(node, true, false);
      const stripMotion = (node: any) => { delete node.__motion; for (const child of node.children ?? []) stripMotion(child); };
      nodes.forEach(stripMotion);
      section.slides.push(normalizedSlide);
    });
    sections.push(section);
  });
  const doc: any = { schema: 1, meta, size, theme: themeCtx.theme, fontEmbedding, ...(defaults ? { defaults } : {}), sections };
  return { doc, diagnostics, themeCtx };
}
