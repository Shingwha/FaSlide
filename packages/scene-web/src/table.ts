import type { ResolvedPaint, ResolvedTableCellBorder, SceneTableNode } from "@faslide/ir";

import { cssGradient, rgbaCss } from "./paint";
import { renderTextBody } from "./text";

function tableCellBackground(paint: ResolvedPaint | undefined): string {
  if (!paint) return "transparent";
  if (paint.kind === "solid") return rgbaCss(paint.color, paint.opacity ?? 1);
  if (paint.kind === "linearGradient") return cssGradient(paint.angle, paint.stops);
  if (paint.kind === "radialGradient") {
    const focus = paint.focus ?? { x: 0.5, y: 0.5 };
    const stops = [...paint.stops]
      .sort((left, right) => left.position - right.position)
      .map((stop) => `${rgbaCss(stop.color, stop.opacity ?? 1)} ${Math.max(0, Math.min(1, stop.position)) * 100}%`)
      .join(", ");
    return `radial-gradient(circle at ${focus.x * 100}% ${focus.y * 100}%, ${stops})`;
  }
  return rgbaCss(paint.foreground, 1);
}

const TABLE_BORDER_CSS: Record<ResolvedTableCellBorder["dash"], string> = { solid: "solid", dash: "dashed", dot: "dotted" };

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
    if (cell.text) div.appendChild(renderTextBody(cell.text, selectable));
    el.appendChild(div);
  }
  return el;
}
