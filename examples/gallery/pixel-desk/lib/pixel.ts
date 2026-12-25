import { group, rect, type AnimationSpec, type AuthorChild, type ColorValue } from "@faslide/sdk";

export class PixelGrid {
  private readonly cells: string[][];

  constructor(
    readonly columns: number,
    readonly rowsCount: number,
    fill = ".",
  ) {
    this.cells = Array.from({ length: rowsCount }, () => Array.from({ length: columns }, () => fill));
  }

  set(col: number, row: number, value: string): void {
    if (col < 0 || row < 0 || col >= this.columns || row >= this.rowsCount) return;
    this.cells[row]![col] = value;
  }

  get(col: number, row: number): string {
    if (col < 0 || row < 0 || col >= this.columns || row >= this.rowsCount) return ".";
    return this.cells[row]![col]!;
  }

  fill(col: number, row: number, width: number, height: number, value: string): void {
    for (let y = row; y < row + height; y++) {
      for (let x = col; x < col + width; x++) this.set(x, y, value);
    }
  }

  circle(cx: number, cy: number, radius: number, value: string): void {
    const r2 = radius * radius;
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) this.set(x, y, value);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, value: string): void {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const targetX = Math.round(x1);
    const targetY = Math.round(y1);
    const dx = Math.abs(targetX - x);
    const dy = Math.abs(targetY - y);
    const stepX = x < targetX ? 1 : -1;
    const stepY = y < targetY ? 1 : -1;
    let error = dx - dy;
    while (true) {
      this.set(x, y, value);
      if (x === targetX && y === targetY) break;
      const doubled = error * 2;
      if (doubled > -dy) {
        error -= dy;
        x += stepX;
      }
      if (doubled < dx) {
        error += dx;
        y += stepY;
      }
    }
  }

  rows(): string[] {
    return this.cells.map((row) => row.join(""));
  }
}

export interface PixelArtOptions {
  id: string;
  rows: readonly string[];
  palette: Readonly<Record<string, ColorValue>>;
  x: number;
  y: number;
  cell: number;
  opacity?: number;
}

export function pixelArt({ id, rows, palette, x, y, cell, opacity }: PixelArtOptions): AuthorChild[] {
  const out: AuthorChild[] = [];
  rows.forEach((row, rowIndex) => {
    let column = 0;
    while (column < row.length) {
      const symbol = row[column]!;
      let end = column + 1;
      while (end < row.length && row[end] === symbol) end++;
      const color = palette[symbol];
      if (symbol !== "." && symbol !== " " && color) {
        out.push(rect({
          id: `${id}-r${rowIndex}-c${column}`,
          frame: [x + column * cell, y + rowIndex * cell, (end - column) * cell, cell],
          style: { fill: color, stroke: "none" },
          ...(opacity === undefined ? {} : { opacity }),
        }));
      }
      column = end;
    }
  });
  return out;
}

export function pixelArtGroup(
  options: PixelArtOptions & { animation?: AnimationSpec },
): AuthorChild {
  const { id, rows, palette, x, y, cell, animation, opacity } = options;
  const width = Math.max(...rows.map((row) => row.length)) * cell;
  const height = rows.length * cell;
  return group({
    id,
    frame: [x, y, width, height],
    ...(animation ? { animation } : {}),
    children: pixelArt({ id: `${id}-px`, rows, palette, x: 0, y: 0, cell, opacity }),
  });
}
