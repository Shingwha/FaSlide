import { line, rect, text, type AuthorChild, type ColorValue } from "@faslide/sdk";
import { PLATE } from "./frame";
import theme from "../theme";

export interface PanelOptions {
  id: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: ColorValue;
  stroke?: ColorValue;
  strokeWidth?: number;
  ticks?: boolean;
  tickColor?: ColorValue;
}

export function platePanel({
  id,
  x = PLATE.x,
  y = PLATE.y,
  width = PLATE.width,
  height = PLATE.height,
  fill = theme.colors.panel!,
  stroke = theme.colors.ink!,
  strokeWidth = 1.2,
  ticks = true,
  tickColor = theme.colors.ink!,
}: PanelOptions): AuthorChild[] {
  const nodes: AuthorChild[] = [
    rect({ id: `${id}-panel`, frame: [x, y, width, height], style: { fill, stroke: { color: stroke, width: strokeWidth } } }),
  ];
  if (ticks) {
    const len = 9;
    const gap = 5;
    const corners: readonly [number, number, number, number][] = [
      [x, y, -1, -1],
      [x + width, y, 1, -1],
      [x, y + height, -1, 1],
      [x + width, y + height, 1, 1],
    ];
    corners.forEach(([cx, cy, dx, dy], index) => {
      nodes.push(line({
        id: `${id}-tick-h-${index}`,
        from: [cx + dx * gap, cy],
        to: [cx + dx * (gap + len), cy],
        style: { stroke: { color: tickColor, width: 1 } },
      }));
      nodes.push(line({
        id: `${id}-tick-v-${index}`,
        from: [cx, cy + dy * gap],
        to: [cx, cy + dy * (gap + len)],
        style: { stroke: { color: tickColor, width: 1 } },
      }));
    });
  }
  return nodes;
}

export interface ScaleBarOptions {
  id: string;
  x: number;
  y: number;
  length: number;
  label: string;
  color?: ColorValue;
  textColor?: ColorValue;
  divisions?: number;
  tick?: number;
}

export function scaleBar({
  id,
  x,
  y,
  length,
  label,
  color = theme.colors.ink!,
  textColor = theme.colors.inkSoft!,
  divisions = 2,
  tick = 6,
}: ScaleBarOptions): AuthorChild[] {
  const nodes: AuthorChild[] = [
    line({ id: `${id}-bar`, from: [x, y], to: [x + length, y], style: { stroke: { color, width: 1.2 } } }),
  ];
  for (let index = 0; index <= divisions; index++) {
    const tx = x + (length * index) / divisions;
    nodes.push(line({ id: `${id}-tick-${index}`, from: [tx, y - tick / 2], to: [tx, y + tick / 2], style: { stroke: { color, width: 1.2 } } }));
  }
  nodes.push(text({ id: `${id}-label`, frame: [x, y + 8, length + 80, 16], text: label, textStyle: { base: theme.textStyles.tiny, color: textColor } }));
  return nodes;
}

export function tickMarks({
  id,
  cx,
  cy,
  radius,
  color = theme.colors.ink!,
  size = 8,
  width = 1.1,
}: {
  id: string;
  cx: number;
  cy: number;
  radius: number;
  color?: ColorValue;
  size?: number;
  width?: number;
}): AuthorChild[] {
  return [
    line({ id: `${id}-left`, from: [cx - radius - size, cy], to: [cx - radius + 2, cy], style: { stroke: { color, width } } }),
    line({ id: `${id}-right`, from: [cx + radius - 2, cy], to: [cx + radius + size, cy], style: { stroke: { color, width } } }),
    line({ id: `${id}-top`, from: [cx, cy - radius - size], to: [cx, cy - radius + 2], style: { stroke: { color, width } } }),
    line({ id: `${id}-bottom`, from: [cx, cy + radius - 2], to: [cx, cy + radius + size], style: { stroke: { color, width } } }),
  ];
}
