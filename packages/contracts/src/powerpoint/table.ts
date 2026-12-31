/** 表格边框几何：PowerPoint 把单元格边框画在网格线上（居中，半宽在格外）。 */

export type TableBorderSide = "top" | "right" | "bottom" | "left";

export interface TableBorderRect {
  side: TableBorderSide;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CellBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Axis-aligned rectangle of one cell border, centred on the cell edge (corners extended by half width). */
export function tableBorderRect(cell: CellBox, side: TableBorderSide, borderWidth: number): TableBorderRect {
  const half = Math.max(0, borderWidth) / 2;
  switch (side) {
    case "top":
      return { side, x: cell.x - half, y: cell.y - half, width: cell.width + borderWidth, height: borderWidth };
    case "bottom":
      return { side, x: cell.x - half, y: cell.y + cell.height - half, width: cell.width + borderWidth, height: borderWidth };
    case "left":
      return { side, x: cell.x - half, y: cell.y - half, width: borderWidth, height: cell.height + borderWidth };
    default:
      return { side, x: cell.x + cell.width - half, y: cell.y - half, width: borderWidth, height: cell.height + borderWidth };
  }
}
