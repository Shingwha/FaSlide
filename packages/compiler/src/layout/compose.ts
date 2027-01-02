import { diagnostic, frameRuleForGeometry, isValidFrame, normalizeInsets, type DiagnosticLocator, type Rect } from "@faslide/contracts";
import { type AssetTable, type ContainerNodeDef, type DocNode, type ShapeNodeDef, type VisualNodeDef } from "@faslide/ir";

import { layoutTable } from "./table";
import { growShapeFrame, shapeTextFrame } from "./shape";
import { layoutTextBody, type TextLayoutContext } from "./text";
import { nodeDiagnosticLocator } from "../locator";

export interface ComposeContext extends TextLayoutContext {
  assets: AssetTable;
}

export type FramedVisualNode = VisualNodeDef & { frame: Rect };

function isContainer(node: DocNode): node is ContainerNodeDef {
  return node.kind === "container";
}

function withNode(ctx: ComposeContext, node: DocNode): ComposeContext {
  return { ...ctx, nodeId: node.id, origin: node.origin };
}

function missingFrame(ctx: ComposeContext, message: string, locator?: DiagnosticLocator): void {
  const resolved = locator ?? nodeDiagnosticLocator(ctx.origin, ctx.pageId, ctx.nodeId);
  ctx.diagnostics.push(diagnostic("error", "DOC_MISSING_FRAME", message, { phase: "compile", ...(resolved ? { locator: resolved } : {}) }));
}

function shapeRequiredHeight(node: ShapeNodeDef, width: number, ctx: ComposeContext): number | null {
  if (!node.text) return null;
  const frame = shapeTextFrame(node.geometry, { x: 0, y: 0, width, height: 0 });
  return layoutTextBody(node.text, frame, ctx).requiredHeight;
}

export function intrinsicHeight(node: DocNode, width: number, ctx: ComposeContext): number {
  const nodeCtx = withNode(ctx, node);
  const locator = nodeDiagnosticLocator(node.origin, ctx.pageId, node.id);
  if (isContainer(node)) {
    missingFrame(ctx, `Layout container ${node.id ?? ""} needs explicit width and height inside a parent container.`, locator);
    return 0;
  }
  switch (node.kind) {
    case "shape": {
      if (node.frame?.height != null) {
        if (node.text?.fit === "growShape") return Math.max(node.frame.height, shapeRequiredHeight(node, width, nodeCtx) ?? 0);
        return node.frame.height;
      }
      const required = shapeRequiredHeight(node, width, nodeCtx);
      if (required != null) return required;
      missingFrame(ctx, `Shape ${node.id ?? ""} has no height and no measurable text to infer one.`, locator);
      return 0;
    }
    case "picture": {
      if (node.frame?.height != null) return node.frame.height;
      const asset = ctx.assets.get(node.asset);
      if (asset?.width && asset.height) return (width * asset.height) / asset.width;
      missingFrame(ctx, `Image ${node.id ?? ""} has no height and its asset dimensions are unavailable.`, locator);
      return 0;
    }
    case "table":
      return layoutTable(node, { x: 0, y: 0, width, height: 0 }, nodeCtx).totalHeight;
    case "chart":
    case "equation": {
      if (node.frame?.height != null) return node.frame.height;
      missingFrame(ctx, `${node.kind} ${node.id ?? ""} needs an explicit height.`, locator);
      return 0;
    }
    case "group": {
      if (node.frame?.height != null) return node.frame.height;
      missingFrame(ctx, `Group ${node.id ?? ""} needs an explicit or derivable height.`, locator);
      return 0;
    }
  }
}

function layoutVisualAt(node: Exclude<DocNode, ContainerNodeDef>, frame: Rect, ctx: ComposeContext): FramedVisualNode {
  ctx = withNode(ctx, node);
  if (node.kind === "shape") {
    let finalFrame = { ...frame };
    if (node.text?.fit === "growShape") {
      const measured = layoutTextBody(node.text, shapeTextFrame(node.geometry, finalFrame), ctx);
      finalFrame = growShapeFrame(node.geometry, finalFrame, measured.requiredHeight);
    }
    return { ...node, frame: finalFrame };
  }
  if (node.kind === "table") {
    const measured = layoutTable(node, frame, ctx);
    return { ...node, frame: { ...frame, height: measured.totalHeight } };
  }
  return { ...node, frame: { ...frame } };
}

function crossAlign(align: ContainerNodeDef["alignItems"], innerStart: number, innerSize: number, size: number, stretch: number): number {
  if (align === "center") return innerStart + (innerSize - size) / 2;
  if (align === "flex-end") return innerStart + innerSize - size;
  if (align === "stretch" && stretch > 0) return innerStart;
  return innerStart;
}

function justifyGap(justify: ContainerNodeDef["justifyContent"], free: number, count: number): { leading: number; between: number } {
  if (free <= 0 || count <= 1) return { leading: 0, between: 0 };
  if (justify === "center") return { leading: free / 2, between: 0 };
  if (justify === "flex-end") return { leading: free, between: 0 };
  if (justify === "space-between") return { leading: 0, between: free / (count - 1) };
  if (justify === "space-around") return { leading: free / (2 * count), between: free / count };
  return { leading: 0, between: 0 };
}

function layoutFlex(node: ContainerNodeDef, frame: Rect, ctx: ComposeContext): FramedVisualNode[] {
  const pad = normalizeInsets(node.padding);
  const inner = {
    x: frame.x + pad.left,
    y: frame.y + pad.top,
    width: Math.max(0, frame.width - pad.left - pad.right),
    height: Math.max(0, frame.height - pad.top - pad.bottom),
  };
  const direction = node.flexDirection ?? "row";
  const align = node.alignItems ?? "stretch";
  const justify = node.justifyContent ?? "flex-start";
  const axisGap = direction === "row" ? node.columnGap ?? node.gap ?? 0 : node.rowGap ?? node.gap ?? 0;
  const children = node.children;
  if (!children.length) return [];

  if (direction === "column") {
    const widths = children.map((child) => child.frame?.width ?? inner.width);
    const heights = children.map((child) => {
      if (isContainer(child)) return child.frame?.height ?? 0;
      return child.frame?.height ?? intrinsicHeight(child, widths[children.indexOf(child)] ?? inner.width, withNode(ctx, child));
    });
    const natural = heights.reduce((sum, value) => sum + value, 0) + axisGap * Math.max(0, children.length - 1);
    const extra = justifyGap(justify, inner.height - natural, children.length);
    const out: FramedVisualNode[] = [];
    let cursor = inner.y + extra.leading;
    for (let index = 0; index < children.length; index++) {
      if (index > 0) cursor += axisGap + extra.between;
      const child = children[index]!;
      const width = widths[index] ?? inner.width;
      const height = heights[index] ?? 0;
      const x = crossAlign(align, inner.x, inner.width, width, inner.width);
      const childFrame = { x, y: cursor, width, height };
      if (isContainer(child)) out.push(...layoutContainer(child, childFrame, withNode(ctx, child)));
      else out.push(layoutVisualAt(child, childFrame, withNode(ctx, child)));
      cursor += height;
    }
    if (natural > inner.height + 0.5) {
      ctx.diagnostics.push(diagnostic("warning", "LAYOUT_OVERFLOW", `Container ${node.id ?? ""} content may exceed its height: required ${natural.toFixed(1)}px, available ${inner.height.toFixed(1)}px.`, {
        phase: "compile",
        locator: nodeDiagnosticLocator(node.origin, ctx.pageId, node.id),
        details: { kind: "container", axis: "y", required: natural, available: inner.height },
      }));
    }
    return out;
  }

  const explicit = children.reduce((sum, child) => sum + (child.frame?.width ?? 0), 0);
  const autoCount = children.filter((child) => child.frame?.width == null).length;
  const gaps = axisGap * Math.max(0, children.length - 1);
  let share = autoCount > 0 ? (inner.width - gaps - explicit) / autoCount : 0;
  if (autoCount > 0 && share < 1) {
    ctx.diagnostics.push(diagnostic("warning", "LAYOUT_OVERFLOW", `Container ${node.id ?? ""} children may exceed the available width.`, {
      phase: "compile",
      locator: nodeDiagnosticLocator(node.origin, ctx.pageId, node.id),
      details: { kind: "container", axis: "x", required: explicit + gaps + autoCount, available: inner.width },
    }));
    share = Math.max(1, share);
  }
  const widths = children.map((child) => child.frame?.width ?? share);
  const heights = children.map((child, index) => {
    if (isContainer(child)) return child.frame?.height ?? 0;
    if (child.frame?.height != null) return child.frame.height;
    if (align === "stretch") return inner.height;
    return intrinsicHeight(child, widths[index] ?? share, withNode(ctx, child));
  });
  const natural = widths.reduce((sum, value) => sum + value, 0) + gaps;
  const extra = justifyGap(justify, inner.width - natural, children.length);
  const out: FramedVisualNode[] = [];
  let cursor = inner.x + extra.leading;
  for (let index = 0; index < children.length; index++) {
    if (index > 0) cursor += axisGap + extra.between;
    const child = children[index]!;
    const width = widths[index] ?? share;
    const height = heights[index] ?? 0;
    const y = crossAlign(align, inner.y, inner.height, height, inner.height);
    const childFrame = { x: cursor, y, width, height };
    if (isContainer(child)) out.push(...layoutContainer(child, childFrame, withNode(ctx, child)));
    else out.push(layoutVisualAt(child, childFrame, withNode(ctx, child)));
    cursor += width;
  }
  if (natural > inner.width + 0.5) {
    ctx.diagnostics.push(diagnostic("warning", "LAYOUT_OVERFLOW", `Container ${node.id ?? ""} content may exceed its width: required ${natural.toFixed(1)}px, available ${inner.width.toFixed(1)}px.`, {
      phase: "compile",
      locator: nodeDiagnosticLocator(node.origin, ctx.pageId, node.id),
      details: { kind: "container", axis: "x", required: natural, available: inner.width },
    }));
  }
  return out;
}

function gridColumnCount(template: string | undefined): number {
  if (!template) return 1;
  const match = /^repeat\(\s*(\d+)\s*,\s*minmax\(0\s*,\s*1fr\)\s*\)$/.exec(template.trim());
  return match ? Math.max(1, Number(match[1])) : 1;
}

function layoutGrid(node: ContainerNodeDef, frame: Rect, ctx: ComposeContext): FramedVisualNode[] {
  const pad = normalizeInsets(node.padding);
  const inner = {
    x: frame.x + pad.left,
    y: frame.y + pad.top,
    width: Math.max(0, frame.width - pad.left - pad.right),
    height: Math.max(0, frame.height - pad.top - pad.bottom),
  };
  const cols = gridColumnCount(node.gridTemplateColumns);
  const colGap = node.columnGap ?? node.gap ?? 0;
  const rowGap = node.rowGap ?? node.gap ?? 0;
  let colWidth = (inner.width - colGap * (cols - 1)) / cols;
  if (colWidth <= 0) {
    ctx.diagnostics.push(diagnostic("warning", "LAYOUT_OVERFLOW", `Container ${node.id ?? ""} computed a non-positive column width; using 1px columns.`, {
      phase: "compile",
      locator: nodeDiagnosticLocator(node.origin, ctx.pageId, node.id),
      details: { kind: "container", axis: "x", required: colGap * (cols - 1), available: inner.width },
    }));
    colWidth = 1;
  }
  const align = node.alignItems ?? "stretch";
  const out: FramedVisualNode[] = [];
  let rowTop = inner.y;
  for (let start = 0; start < node.children.length; start += cols) {
    if (start > 0) rowTop += rowGap;
    const rowChildren = node.children.slice(start, start + cols);
    const heights = rowChildren.map((child) => {
      if (isContainer(child)) return child.frame?.height ?? 0;
      return child.frame?.height ?? intrinsicHeight(child, colWidth, withNode(ctx, child));
    });
    const rowHeight = Math.max(1, ...heights);
    for (let index = 0; index < rowChildren.length; index++) {
      const child = rowChildren[index]!;
      const intrinsic = heights[index] ?? 0;
      const height = align === "stretch" ? rowHeight : intrinsic;
      const x = inner.x + index * (colWidth + colGap);
      const y = crossAlign(align, rowTop, rowHeight, height, rowHeight);
      const childFrame = { x, y, width: colWidth, height };
      if (isContainer(child)) out.push(...layoutContainer(child, childFrame, withNode(ctx, child)));
      else out.push(layoutVisualAt(child, childFrame, withNode(ctx, child)));
    }
    rowTop += rowHeight;
  }
  const needed = rowTop - frame.y + pad.bottom;
  if (needed > frame.height + 0.5) {
    ctx.diagnostics.push(diagnostic("warning", "LAYOUT_OVERFLOW", `Container ${node.id ?? ""} content may exceed its frame: required ${needed.toFixed(1)}px, available ${frame.height.toFixed(1)}px.`, {
      phase: "compile",
      locator: nodeDiagnosticLocator(node.origin, ctx.pageId, node.id),
      details: { kind: "container", axis: "y", required: needed, available: frame.height },
    }));
  }
  return out;
}

export function layoutContainer(node: ContainerNodeDef, frame: Rect, ctx: ComposeContext): FramedVisualNode[] {
  ctx = withNode(ctx, node);
  return node.display === "grid" ? layoutGrid(node, frame, ctx) : layoutFlex(node, frame, ctx);
}

export function layoutNodes(nodes: DocNode[], ctx: ComposeContext): FramedVisualNode[] {
  const out: FramedVisualNode[] = [];
  for (const node of nodes) {
    if (isContainer(node)) {
      if (!isValidFrame(node.frame)) {
        missingFrame(ctx, `Layout container ${node.id ?? ""} needs a valid frame.`, nodeDiagnosticLocator(node.origin, ctx.pageId, node.id));
        continue;
      }
      out.push(...layoutContainer(node, node.frame, ctx));
      continue;
    }
    if (node.kind === "shape" && node.geometry.kind === "connector") {
      // Connector anchors resolve into a frame after sibling layout.
      out.push({ ...node, frame: { x: 0, y: 0, width: 1, height: 1 } });
      continue;
    }
    const rule = node.kind === "shape" ? frameRuleForGeometry(node.geometry.kind) : "box";
    if (!isValidFrame(node.frame, rule)) {
      missingFrame(ctx, `Top-level node ${node.id ?? ""} needs a valid frame.`, nodeDiagnosticLocator(node.origin, ctx.pageId, node.id));
      continue;
    }
    out.push(layoutVisualAt(node, node.frame, withNode(ctx, node)));
  }
  return out;
}
