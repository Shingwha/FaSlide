import { rect, type AuthorChild, type ColorValue } from "@faslide/sdk";

export function oddSquareEmblem(id: string, x: number, y: number, size: number, palette: readonly ColorValue[]): AuthorChild[] {
  const cell = size / 5;
  const nodes: AuthorChild[] = [];
  for (let k = 1; k <= 5; k++) {
    const color = palette[(k - 1) % palette.length]!;
    nodes.push(rect({
      id: `${id}-${k}-bottom`,
      frame: [x, y + (k - 1) * cell, k * cell, cell],
      style: { fill: color, stroke: "none" },
    }));
    if (k > 1) {
      nodes.push(rect({
        id: `${id}-${k}-side`,
        frame: [x + (k - 1) * cell, y, cell, (k - 1) * cell],
        style: { fill: color, stroke: "none" },
      }));
    }
  }
  return nodes;
}
