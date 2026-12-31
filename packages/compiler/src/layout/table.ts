import { diagnostic, normalizeInsets, type Insets, type Rect } from "@faslide/contracts";
import { type PaintDef, type ResolvedPaint, type ResolvedTableCellBorder, type ResolvedTableCellBorders, type ResolvedTextBody, type SceneTableCell, type TableBorderDef, type TableCellDef, type TableNodeDef, type TextBodyDef } from "@faslide/ir";

import { resolveColor } from "@faslide/ir";

import { layoutTextBody, type TextLayoutContext, type TextLayoutResult } from "./text";

export interface TableLayoutResult {
  columnWidths: number[];
  rowHeights: number[];
  totalHeight: number;
  cells: SceneTableCell[];
  borderColor: string;
  borderWidth: number;
}

interface Placement {
  row: number;
  col: number;
  rowSpan: number;
  colSpan: number;
  cell: TableCellDef;
  isHeader: boolean;
  headerRow: boolean;
  isNumeric: boolean;
  columnIndex: number;
}

function resolvePaintDef(theme: TextLayoutContext["theme"], scheme: string, paint: PaintDef): ResolvedPaint {
  if (paint.kind === "solid") {
    return {
      kind: "solid",
      color: resolveColor(theme, scheme, paint.color),
      ...(paint.opacity !== undefined ? { opacity: paint.opacity } : {}),
    };
  }
  if (paint.kind === "pattern") {
    return {
      kind: "pattern",
      pattern: paint.pattern,
      foreground: resolveColor(theme, scheme, paint.foreground),
      background: resolveColor(theme, scheme, paint.background),
    };
  }
  const stops = paint.stops.map((stop) => ({
    position: stop.position,
    color: resolveColor(theme, scheme, stop.color),
    ...(stop.opacity !== undefined ? { opacity: stop.opacity } : {}),
  }));
  return paint.kind === "radialGradient"
    ? { kind: "radialGradient", stops, ...(paint.focus ? { focus: { ...paint.focus } } : {}) }
    : { kind: "linearGradient", angle: paint.angle, stops };
}

export function resolvePaint(theme: TextLayoutContext["theme"], scheme: string, paint: PaintDef): ResolvedPaint {
  return resolvePaintDef(theme, scheme, paint);
}

function cellPlainText(cell: TableCellDef): string {
  if (!cell.text) return "";
  return cell.text.paragraphs
    .map((paragraph) => paragraph.runs.map((r) => r.text).join(""))
    .join("\n")
    .trim();
}

function looksNumeric(text: string): boolean {
  if (!text) return false;
  return /^[-+¥$€£￥]?[\d,.]+\s*(%|pct|x|×|亿|万|元|pt|bp|bn|mm|k|m)?$/i.test(text.replace(/\s+/g, " ").trim());
}

function normalizeCellBody(
  cell: TableCellDef,
  header: boolean,
  align: "start" | "center" | "end",
  ctx: TextLayoutContext,
  padding: Insets,
): TextBodyDef | null {
  if (!cell.text) return null;
  const table = ctx.theme.data.table;
  return {
    ...cell.text,
    role: cell.text.role ?? (header ? table.headerRole : table.bodyRole),
    align: cell.text.align ?? align,
    inset: padding,
    verticalAlign: cell.text.verticalAlign ?? (header ? "middle" : "middle"),
    fit: "fixed",
  };
}

/**
 * Lay out a native table grid. column widths and row heights are the single geometric truth
 * used by both SVG preview and OOXML export.
 */
export function layoutTable(table: TableNodeDef, frame: Rect, ctx: TextLayoutContext): TableLayoutResult {
  const theme = ctx.theme;
  const tableTheme = theme.data.table;
  const diags = ctx.diagnostics;
  const colCount = table.columns.length;
  const rowCount = table.rows.length;
  const pageNode = (message: string, code = "TABLE_INVALID_STRUCTURE", details?: Record<string, unknown>) => {
    diags.push(diagnostic("error", code, message, { pageId: ctx.pageId, nodeId: ctx.nodeId, details }));
  };

  const partialOf = (value: number | Partial<Insets> | undefined): Partial<Insets> => {
    if (value == null) return {};
    if (typeof value === "number") return { top: value, right: value, bottom: value, left: value };
    return value;
  };
  const tablePaddingPartial = partialOf(table.padding);
  /** 内边距优先级：主题 → table.padding → cell.text.inset → cell.padding。 */
  const paddingOf = (p: Placement): Insets => {
    const base: Insets = { top: tableTheme.paddingY, right: tableTheme.paddingX, bottom: tableTheme.paddingY, left: tableTheme.paddingX };
    return normalizeInsets({
      ...base,
      ...tablePaddingPartial,
      ...(p.cell.text?.inset ?? {}),
      ...partialOf(p.cell.padding),
    });
  };

  const borderRole = table.border?.color ?? tableTheme.borderColor;
  const borderFallbackWidth = table.border?.width ?? tableTheme.borderWidth;
  const resolveBorderDef = (def: TableBorderDef | undefined, fallbackWidth = borderFallbackWidth): ResolvedTableCellBorder | null => {
    const width = def?.width ?? fallbackWidth;
    if (typeof width !== "number" || !Number.isFinite(width) || width <= 0) return null;
    return {
      color: resolveColor(theme, ctx.schemeName, def?.color ?? borderRole),
      width,
      dash: def?.dash ?? "solid",
      ...(def?.opacity !== undefined ? { opacity: def.opacity } : {}),
    };
  };
  const tableBaseBorder = table.border === null ? null : resolveBorderDef(table.border);
  const hasOwn = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);
  const resolveCellBorders = (p: Placement): ResolvedTableCellBorders => {
    if (p.cell.borders === null) return { top: null, right: null, bottom: null, left: null };
    const overrides = p.cell.borders ?? {};
    const side = (key: "top" | "right" | "bottom" | "left"): ResolvedTableCellBorder | null => {
      if (hasOwn(overrides, key)) {
        const value = overrides[key];
        if (value === null) return null;
        if (value !== undefined) return resolveBorderDef(value);
      }
      return tableBaseBorder ? { ...tableBaseBorder } : null;
    };
    return { top: side("top"), right: side("right"), bottom: side("bottom"), left: side("left") };
  };

  if (colCount === 0 || rowCount === 0) {
    pageNode("A table must contain at least one column and one row.");
    return {
      columnWidths: [],
      rowHeights: [],
      totalHeight: 0,
      cells: [],
      borderColor: resolveColor(theme, ctx.schemeName, tableTheme.borderColor),
      borderWidth: tableTheme.borderWidth,
    };
  }

  const explicitTotal = table.columns.reduce((sum, column) => sum + (column.width ?? 0), 0);
  const autoCount = table.columns.filter((column) => column.width == null).length;
  const remaining = frame.width - explicitTotal;
  let autoWidth = autoCount > 0 ? remaining / autoCount : 0;
  if (explicitTotal > frame.width + 0.5 || (autoCount > 0 && autoWidth < 1)) {
    diags.push(diagnostic("warning", "LAYOUT_OVERFLOW", `Table columns may exceed the available width (${explicitTotal.toFixed(1)}px explicit, ${frame.width.toFixed(1)}px available).`, {
      pageId: ctx.pageId,
      nodeId: ctx.nodeId,
      details: { kind: "table", axis: "x", required: explicitTotal, available: frame.width },
    }));
    autoWidth = Math.max(1, remaining / autoCount);
  }
  const columnWidths = table.columns.map((column) => column.width ?? autoWidth);

  const headerRows = Math.max(0, Math.min(rowCount, table.headerRows ?? 1));
  const occupancy = new Map<string, Placement>();
  const placements: Placement[] = [];
  const key = (r: number, c: number) => `${r}:${c}`;
  for (let r = 0; r < rowCount; r++) {
    let c = 0;
    for (const cell of table.rows[r] ?? []) {
      while (c < colCount && occupancy.has(key(r, c))) c++;
      if (c >= colCount) {
        pageNode(`Row ${r + 1} contains more cells than the ${colCount} available columns.`);
        break;
      }
      const colSpan = Math.max(1, Math.trunc(cell.colSpan ?? 1));
      const rowSpan = Math.max(1, Math.trunc(cell.rowSpan ?? 1));
      if (c + colSpan > colCount || r + rowSpan > rowCount) {
        pageNode(`Merged cell at row ${r + 1}, column ${c + 1} extends beyond the table bounds (${rowSpan}x${colSpan}).`);
        c++;
        continue;
      }
      let overlap = false;
      for (let rr = r; rr < r + rowSpan; rr++) {
        for (let cc = c; cc < c + colSpan; cc++) {
          if (occupancy.has(key(rr, cc))) overlap = true;
        }
      }
      if (overlap) {
        pageNode(`Merged cell at row ${r + 1}, column ${c + 1} overlaps another merged cell.`);
        c += colSpan;
        continue;
      }
      const isHeader = r < headerRows;
      const columnIndex = c;
      const placement: Placement = {
        row: r,
        col: c,
        rowSpan,
        colSpan,
        cell,
        headerRow: isHeader,
        isHeader,
        isNumeric: looksNumeric(cellPlainText(cell)),
        columnIndex,
      };
      placements.push(placement);
      for (let rr = r; rr < r + rowSpan; rr++) {
        for (let cc = c; cc < c + colSpan; cc++) occupancy.set(key(rr, cc), placement);
      }
      c += colSpan;
    }
  }

  // Fill holes with empty placements so native tables stay rectangular.
  for (let r = 0; r < rowCount; r++) {
    for (let c = 0; c < colCount; c++) {
      if (!occupancy.has(key(r, c))) {
        const isHeader = r < headerRows;
        const placement: Placement = {
          row: r,
          col: c,
          rowSpan: 1,
          colSpan: 1,
          cell: {},
          headerRow: isHeader,
          isHeader,
          isNumeric: false,
          columnIndex: c,
        };
        placements.push(placement);
        occupancy.set(key(r, c), placement);
      }
    }
  }

  const widthOf = (p: Placement) => columnWidths.slice(p.col, p.col + p.colSpan).reduce((a, b) => a + b, 0);
  const rowHeights = new Array<number>(rowCount).fill(8);
  if (Array.isArray(table.rowHeights)) {
    for (let r = 0; r < Math.min(rowCount, table.rowHeights.length); r++) {
      const requested = table.rowHeights[r];
      if (typeof requested === "number" && Number.isFinite(requested) && requested > 0) rowHeights[r] = Math.max(rowHeights[r]!, Math.min(2000, requested));
    }
  }
  // 每行基础高度跟随实际单元格内边距（无文字时也保证上下 padding + 8px 的可读空间）。
  for (const p of placements) {
    const inset = paddingOf(p);
    const floor = Math.max(8, inset.top + inset.bottom + 8);
    for (let r = p.row; r < p.row + p.rowSpan; r++) rowHeights[r] = Math.max(rowHeights[r]!, floor);
  }

  const measureCell = (p: Placement, width: number): TextLayoutResult | null => {
    const body = normalizedCell(p);
    if (!body) return null;
    return layoutTextBody(body, { x: 0, y: 0, width, height: 0 }, ctx);
  };

  const normalizedCell = (p: Placement): TextBodyDef | null => {
    let align: "start" | "center" | "end";
    if (p.cell.align) align = p.cell.align;
    else {
      const columnAlign = table.columns[p.columnIndex]?.align;
      if (columnAlign) align = columnAlign;
      else if (p.isHeader) align = "start";
      else align = p.isNumeric ? "end" : "start";
    }
    return normalizeCellBody(p.cell, p.isHeader, align, ctx, paddingOf(p));
  };

  // First pass: single-row cells determine row minimums.
  for (const p of placements) {
    if (p.rowSpan !== 1) continue;
    const measured = measureCell(p, widthOf(p));
    const needed = measured ? measured.requiredHeight : Math.max(8, paddingOf(p).top + paddingOf(p).bottom + 4);
    rowHeights[p.row] = Math.max(rowHeights[p.row]!, needed);
  }
  // Spanning cells may require extra height; add the shortfall to the last spanned row.
  for (const p of placements) {
    if (p.rowSpan === 1) continue;
    const measured = measureCell(p, widthOf(p));
    if (!measured) continue;
    let have = 0;
    for (let r = p.row; r < p.row + p.rowSpan; r++) have += rowHeights[r]!;
    if (measured.requiredHeight > have) {
      rowHeights[p.row + p.rowSpan - 1] = rowHeights[p.row + p.rowSpan - 1]! + (measured.requiredHeight - have);
    }
  }

  const rowOffsets: number[] = [];
  let cursor = 0;
  for (let r = 0; r < rowCount; r++) {
    rowOffsets[r] = cursor;
    cursor += rowHeights[r]!;
  }
  const totalHeight = cursor;

  const resolveFill = (p: Placement): ResolvedPaint | undefined => {
    if (p.cell.fill) return resolvePaint(theme, ctx.schemeName, p.cell.fill);
    if (p.cell.fill === null) return undefined;
    const header = p.isHeader;
    if (header) {
      if (table.headerFill !== undefined) return table.headerFill ? resolvePaint(theme, ctx.schemeName, table.headerFill) : undefined;
      return { kind: "solid", color: resolveColor(theme, ctx.schemeName, tableTheme.headerBackground) };
    }
    const bodyIndex = Math.max(0, p.row - headerRows);
    const striped = bodyIndex % 2 === 1 && table.stripeRows === true;
    if (striped) {
      if (table.stripeFill !== undefined) return table.stripeFill ? resolvePaint(theme, ctx.schemeName, table.stripeFill) : undefined;
      if (tableTheme.stripeBackground) return { kind: "solid", color: resolveColor(theme, ctx.schemeName, tableTheme.stripeBackground) };
    }
    if (table.bodyFill !== undefined) return table.bodyFill ? resolvePaint(theme, ctx.schemeName, table.bodyFill) : undefined;
    return { kind: "solid", color: resolveColor(theme, ctx.schemeName, tableTheme.cellBackground) };
  };

  const cells: SceneTableCell[] = [];
  for (const p of placements) {
    const cellWidth = widthOf(p);
    const cellHeight = rowHeights.slice(p.row, p.row + p.rowSpan).reduce((a, b) => a + b, 0);
    const body = normalizedCell(p);
    let text: ResolvedTextBody | undefined;
    if (body) {
      const laid = layoutTextBody(body, { x: 0, y: 0, width: cellWidth, height: cellHeight }, ctx);
      text = laid.body;
    }
    const fill = resolveFill(p);
    cells.push({
      row: p.row,
      col: p.col,
      colSpan: p.colSpan,
      rowSpan: p.rowSpan,
      borders: resolveCellBorders(p),
      padding: paddingOf(p),
      ...(fill ? { fill } : {}),
      ...(text ? { text } : {}),
    });
  }
  cells.sort((a, b) => a.row - b.row || a.col - b.col);

  return {
    columnWidths,
    rowHeights,
    totalHeight,
    cells,
    borderColor: tableBaseBorder?.color ?? resolveColor(theme, ctx.schemeName, borderRole),
    borderWidth: tableBaseBorder?.width ?? 0,
  };
}
