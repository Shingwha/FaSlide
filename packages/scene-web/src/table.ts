import type { ResolvedTableCellBorder, ResolvedTableCellBorders, SceneTableNode } from "@faslide/ir";
import { dashArrayPx, resolveStrokeDash, tableBorderRect, type TableBorderSide } from "@faslide/contracts";

import { paintToCss, parseColor, rgbHex, setAttrs, SVG_NS } from "./paint";
import { renderTextBody } from "./text";

const TABLE_DASH: Record<ResolvedTableCellBorder["dash"], { dash: "solid" | "dash" | "dot"; dasharray?: string }> = {
  solid: { dash: "solid" },
  dash: { dash: "dash" },
  dot: { dash: "dot", dasharray: "sysDot" },
};

export function renderTable(node: SceneTableNode, selectable = false): HTMLElement {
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
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "sf-table-borders");
  svg.setAttribute("width", String(Math.max(1, node.frame.width)));
  svg.setAttribute("height", String(Math.max(1, node.frame.height)));
  svg.setAttribute("aria-hidden", "true");
  const defaultBorder: ResolvedTableCellBorder | null =
    node.borderWidth > 0 ? { color: node.borderColor, width: node.borderWidth, dash: "solid" } : null;

  for (const cell of node.cells) {
    const div = document.createElement("div");
    div.className = "sf-table-cell";
    div.dataset.cellRow = String(cell.row);
    div.dataset.cellCol = String(cell.col);
    const cw = node.columnWidths.slice(cell.col, cell.col + cell.colSpan).reduce((a, b) => a + b, 0);
    const ch = node.rowHeights.slice(cell.row, cell.row + cell.rowSpan).reduce((a, b) => a + b, 0);
    const cx = xOffsets[cell.col] ?? 0;
    const cy = yOffsets[cell.row] ?? 0;
    const s = div.style;
    s.left = `${cx}px`;
    s.top = `${cy}px`;
    s.width = `${cw}px`;
    s.height = `${ch}px`;
    s.background = paintToCss(cell.fill, cw, ch);
    if (cell.text) div.appendChild(renderTextBody(cell.text, selectable));
    el.appendChild(div);

    // PowerPoint draws table borders centred on the grid lines; the overlay does not affect cell text layout.
    const borders: ResolvedTableCellBorders = cell.borders ?? { top: defaultBorder, right: defaultBorder, bottom: defaultBorder, left: defaultBorder };
    for (const side of ["top", "right", "bottom", "left"] as TableBorderSide[]) {
      const border = borders[side];
      if (!border || !(border.width > 0)) continue;
      const rect = tableBorderRect({ x: cx, y: cy, width: cw, height: ch }, side, border.width);
      const horizontal = side === "top" || side === "bottom";
      const line = document.createElementNS(SVG_NS, "line");
      const dash = resolveStrokeDash(TABLE_DASH[border.dash] ?? { dash: "solid" });
      const pattern = dashArrayPx(dash, border.width);
      const color = parseColor(border.color);
      const opacity = Math.max(0, Math.min(1, color.a * (border.opacity ?? 1)));
      if (horizontal) {
        const yMid = rect.y + rect.height / 2;
        setAttrs(line, { x1: rect.x, y1: yMid, x2: rect.x + rect.width, y2: yMid });
      } else {
        const xMid = rect.x + rect.width / 2;
        setAttrs(line, { x1: xMid, y1: rect.y, x2: xMid, y2: rect.y + rect.height });
      }
      setAttrs(line, {
        stroke: rgbHex(border.color),
        "stroke-width": border.width,
        "stroke-linecap": "butt",
        "stroke-opacity": opacity < 0.999 ? opacity : undefined,
        "stroke-dasharray": pattern,
      });
      svg.appendChild(line);
    }
  }
  el.appendChild(svg);
  return el;
}
