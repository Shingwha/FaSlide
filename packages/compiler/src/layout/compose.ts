import {
  diagnostic,
  normalizeInsets,
  type AssetTable,
  type DocNode,
  type GridNodeDef,
  type LayoutNode,
  type Rect,
  type RowNodeDef,
  type ShapeNodeDef,
  type StackNodeDef,
  type VisualNodeDef,
} from "@faslide/core";
import { layoutTable } from "./table";
import { layoutTextBody, type TextLayoutContext } from "./text";
import { growShapeFrame, shapeTextFrame } from "./shape";

export interface ComposeContext extends TextLayoutContext {
  assets: AssetTable;
}

export type FramedVisualNode = VisualNodeDef & { frame: Rect };

function isContainer(node: DocNode): node is LayoutNode {
  return node.kind === "stack" || node.kind === "row" || node.kind === "grid";
}

function missingFrame(ctx: ComposeContext, message: string, nodeId?: string): void {
  ctx.diagnostics.push(
    diagnostic("error", "DOC_MISSING_FRAME", message, { pageId: ctx.pageId, nodeId: nodeId ?? ctx.nodeId }),
  );
}

function shapeRequiredHeight(node: ShapeNodeDef, width: number, ctx: ComposeContext): number | null {
  if (!node.text) return null;
  const frame = shapeTextFrame(node.geometry, { x: 0, y: 0, width, height: 0 });
  const measured = layoutTextBody(node.text, frame, ctx);
  return measured.requiredHeight;
}

export function intrinsicHeight(node: DocNode, width: number, ctx: ComposeContext): number {
  if (isContainer(node)) {
    missingFrame(ctx, `Layout container ${node.id ?? ""} needs explicit width and height inside a parent container.`, node.id);
    return 0;
  }
  switch (node.kind) {
    case "shape": {
      if (node.frame?.height != null) {
        if (node.text?.fit === "growShape") {
          return Math.max(node.frame.height, shapeRequiredHeight(node, width, ctx) ?? 0);
        }
        return node.frame.height;
      }
      const required = shapeRequiredHeight(node, width, ctx);
      if (required != null) return required;
      missingFrame(ctx, `Shape ${node.id ?? ""} has no height and no measurable text to infer one.`, node.id);
      return 0;
    }
    case "image": {
      if (node.frame?.height != null) return node.frame.height;
      const asset = ctx.assets.get(node.asset);
      if (asset?.width && asset.height) return (width * asset.height) / asset.width;
      missingFrame(ctx, `Image ${node.id ?? ""} has no height and its asset dimensions are unavailable.`, node.id);
      return 0;
    }
    case "table": {
      const measured = layoutTable(node, { x: 0, y: 0, width, height: 0 }, ctx);
      return measured.totalHeight;
    }
    case "chart": {
      if (node.frame?.height != null) return node.frame.height;
      missingFrame(ctx, `Chart ${node.id ?? ""} needs an explicit height.`, node.id);
      return 0;
    }
    case "formula": {
      if (node.frame?.height != null) return node.frame.height;
      missingFrame(ctx, `Formula ${node.id ?? ""} needs an explicit height.`, node.id);
      return 0;
    }
    case "group": {
      if (node.frame?.height != null) return node.frame.height;
      missingFrame(ctx, `Group ${node.id ?? ""} needs an explicit or derivable height.`, node.id);
      return 0;
    }
  }
}

function layoutVisualAt(node: Exclude<DocNode, LayoutNode>, frame: Rect, ctx: ComposeContext): FramedVisualNode {
  if (node.kind === "shape") {
    let finalFrame = { ...frame };
    if (node.text?.fit === "growShape") {
      const textFrame = shapeTextFrame(node.geometry, finalFrame);
      const measured = layoutTextBody(node.text, textFrame, ctx);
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

function layoutStack(node: StackNodeDef, frame: Rect, ctx: ComposeContext): FramedVisualNode[] {
  const pad = normalizeInsets(node.padding);
  const inner = {
    x: frame.x + pad.left,
    y: frame.y + pad.top,
    width: Math.max(0, frame.width - pad.left - pad.right),
    height: Math.max(0, frame.height - pad.top - pad.bottom),
  };
  const gap = Math.max(0, node.gap ?? 0);
  const align = node.align ?? "stretch";
  const out: FramedVisualNode[] = [];
  let cursor = inner.y;
  let count = 0;
  for (const child of node.children) {
    if (count > 0) cursor += gap;
    if (isContainer(child)) {
      if (!child.frame || !(child.frame.width > 0) || !(child.frame.height > 0)) {
        missingFrame(ctx, `Child container ${child.id ?? ""} of stack ${node.id ?? ""} needs explicit width and height.`, child.id);
        continue;
      }
      const w = child.frame.width ?? inner.width;
      const h = child.frame.height;
      const x = align === "center" ? inner.x + (inner.width - w) / 2 : align === "end" ? inner.x + inner.width - w : inner.x;
      out.push(...layoutContainer(child, { x, y: cursor, width: w, height: h }, ctx));
      cursor += h;
      count++;
      continue;
    }
    const w = child.frame?.width ?? inner.width;
    const h = child.frame?.height ?? intrinsicHeight(child, w, ctx);
    let finalH = h;
    if (child.kind === "shape" && child.text?.fit === "growShape") {
      finalH = Math.max(h, shapeRequiredHeight(child, w, ctx) ?? 0);
    }
    const x =
      align === "center" && w < inner.width
        ? inner.x + (inner.width - w) / 2
        : align === "end" && w < inner.width
          ? inner.x + inner.width - w
          : inner.x;
    out.push(layoutVisualAt(child, { x, y: cursor, width: w, height: finalH }, ctx));
    cursor += finalH;
    count++;
  }
  const needed = cursor - frame.y + pad.bottom;
  if (needed > frame.height + 0.5) {
    ctx.diagnostics.push(
      diagnostic("error", "LAYOUT_OVERFLOW", `Stack ${node.id ?? ""} content height ${needed.toFixed(1)}px exceeds its ${frame.height}px container.`, {
        pageId: ctx.pageId,
        nodeId: node.id,
      }),
    );
  }
  return out;
}

function layoutRow(node: RowNodeDef, frame: Rect, ctx: ComposeContext): FramedVisualNode[] {
  const pad = normalizeInsets(node.padding);
  const inner = {
    x: frame.x + pad.left,
    y: frame.y + pad.top,
    width: Math.max(0, frame.width - pad.left - pad.right),
    height: Math.max(0, frame.height - pad.top - pad.bottom),
  };
  const gap = Math.max(0, node.gap ?? 0);
  const align = node.align ?? "stretch";
  const children = node.children;
  if (!children.length) return [];
  const explicit = children.reduce((sum, child) => sum + (child.frame?.width ?? 0), 0);
  const autoCount = children.filter((child) => child.frame?.width == null).length;
  const gaps = gap * Math.max(0, children.length - 1);
  let share = autoCount > 0 ? (inner.width - gaps - explicit) / autoCount : 0;
  if (autoCount > 0 && share < 1) {
    ctx.diagnostics.push(
      diagnostic("error", "LAYOUT_OVERFLOW", `Row ${node.id ?? ""} children exceed the available width.`, { pageId: ctx.pageId, nodeId: node.id }),
    );
    share = Math.max(1, share);
  }
  const out: FramedVisualNode[] = [];
  let cursor = inner.x;
  for (let index = 0; index < children.length; index++) {
    const child = children[index]!;
    if (index > 0) cursor += gap;
    const width = child.frame?.width ?? share;
    if (isContainer(child)) {
      if (!child.frame || !(child.frame.height > 0)) {
        missingFrame(ctx, `Child container ${child.id ?? ""} of row ${node.id ?? ""} needs an explicit height.`, child.id);
        cursor += width;
        continue;
      }
      const height = align === "stretch" ? Math.max(child.frame.height, inner.height) : child.frame.height;
      const y = align === "center" ? inner.y + (inner.height - height) / 2 : align === "end" ? inner.y + inner.height - height : inner.y;
      out.push(...layoutContainer(child, { x: cursor, y, width, height }, ctx));
      cursor += width;
      continue;
    }
    let height: number;
    if (child.frame?.height != null) {
      height = child.kind === "shape" && child.text?.fit === "growShape" ? Math.max(child.frame.height, shapeRequiredHeight(child, width, ctx) ?? 0) : child.frame.height;
    } else if (align === "stretch") {
      height = inner.height;
      if (child.kind === "shape" && child.text?.fit === "growShape") {
        height = Math.max(height, shapeRequiredHeight(child, width, ctx) ?? 0);
      }
    } else {
      height = intrinsicHeight(child, width, ctx);
    }
    const y =
      align === "center"
        ? inner.y + (inner.height - height) / 2
        : align === "end"
          ? inner.y + inner.height - height
          : inner.y;
    out.push(layoutVisualAt(child, { x: cursor, y, width, height }, ctx));
    cursor += width;
  }
  const needed = cursor - frame.x + pad.right;
  if (needed > frame.width + 0.5) {
    ctx.diagnostics.push(
      diagnostic("error", "LAYOUT_OVERFLOW", `Row ${node.id ?? ""} content width ${needed.toFixed(1)}px exceeds its ${frame.width}px container.`, {
        pageId: ctx.pageId,
        nodeId: node.id,
      }),
    );
  }
  return out;
}

function layoutGrid(node: GridNodeDef, frame: Rect, ctx: ComposeContext): FramedVisualNode[] {
  const pad = normalizeInsets(node.padding);
  const inner = {
    x: frame.x + pad.left,
    y: frame.y + pad.top,
    width: Math.max(0, frame.width - pad.left - pad.right),
    height: Math.max(0, frame.height - pad.top - pad.bottom),
  };
  const cols = Math.max(1, Math.trunc(node.columns));
  const colGap = Math.max(0, node.columnGap ?? 0);
  const rowGap = Math.max(0, node.rowGap ?? 0);
  const colW = (inner.width - colGap * (cols - 1)) / cols;
  if (colW <= 0) {
    ctx.diagnostics.push(
      diagnostic("error", "LAYOUT_OVERFLOW", `Grid ${node.id ?? ""} computed a non-positive column width (${colW}).`, { pageId: ctx.pageId, nodeId: node.id }),
    );
  }
  const out: FramedVisualNode[] = [];
  let rowTop = inner.y;
  for (let start = 0; start < node.children.length; start += cols) {
    if (start > 0) rowTop += rowGap;
    const rowChildren = node.children.slice(start, start + cols);
    const heights = rowChildren.map((child) => {
      if (isContainer(child)) {
        if (!child.frame || !(child.frame.height > 0)) {
          missingFrame(ctx, `Child container ${child.id ?? ""} of grid ${node.id ?? ""} needs an explicit height.`, child.id);
          return 0;
        }
        return child.frame.height;
      }
      if (child.frame?.height != null) {
        if (child.kind === "shape" && child.text?.fit === "growShape") {
          return Math.max(child.frame.height, shapeRequiredHeight(child, colW, ctx) ?? 0);
        }
        return child.frame.height;
      }
      return intrinsicHeight(child, colW, ctx);
    });
    const rowH = Math.max(1, ...heights);
    const align = node.align;
    for (let i = 0; i < rowChildren.length; i++) {
      const child = rowChildren[i]!;
      const x = inner.x + i * (colW + colGap);
      const intrinsic = heights[i]!;
      const height = align === "stretch" ? rowH : align === "center" || align === "end" || align === "start" ? intrinsic : isContainer(child) ? intrinsic : rowH;
      const y =
        align === "center"
          ? rowTop + (rowH - height) / 2
          : align === "end"
            ? rowTop + rowH - height
            : rowTop;
      if (isContainer(child)) {
        out.push(...layoutContainer(child, { x, y, width: colW, height }, ctx));
      } else {
        // Stretch is the default: cards share the tallest intrinsic height in the row.
        out.push(layoutVisualAt(child, { x, y, width: colW, height }, ctx));
      }
    }
    rowTop += rowH;
  }
  const needed = rowTop - frame.y + pad.bottom;
  if (needed > frame.height + 0.5) {
    ctx.diagnostics.push(
      diagnostic("error", "LAYOUT_OVERFLOW", `Grid ${node.id ?? ""} content height ${needed.toFixed(1)}px exceeds its ${frame.height}px container.`, {
        pageId: ctx.pageId,
        nodeId: node.id,
      }),
    );
  }
  return out;
}

export function layoutContainer(node: LayoutNode, frame: Rect, ctx: ComposeContext): FramedVisualNode[] {
  ctx = { ...ctx, nodeId: node.id };
  if (node.kind === "stack") return layoutStack(node, frame, ctx);
  if (node.kind === "row") return layoutRow(node, frame, ctx);
  return layoutGrid(node, frame, ctx);
}

function validRect(frame: Rect | undefined): frame is Rect {
  return !!frame && [frame.x, frame.y, frame.width, frame.height].every(Number.isFinite) && frame.width > 0 && frame.height > 0;
}

/** Resolve transparent layout containers into absolutely positioned visual nodes. */
export function layoutNodes(nodes: DocNode[], ctx: ComposeContext): FramedVisualNode[] {
  const out: FramedVisualNode[] = [];
  for (const node of nodes) {
    if (isContainer(node)) {
      if (!validRect(node.frame)) {
        missingFrame(ctx, `Layout container ${node.id ?? ""} needs finite x, y, width, and height with positive dimensions.`, node.id);
        continue;
      }
      out.push(...layoutContainer(node, node.frame, ctx));
      continue;
    }
    if (!validRect(node.frame)) {
      missingFrame(ctx, `Top-level node ${node.id ?? ""} needs a valid frame with finite x, y, width, and height.`, node.id);
      continue;
    }
    out.push(layoutVisualAt(node, node.frame, ctx));
  }
  return out;
}
