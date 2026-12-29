import type { ResolvedChartExSpec, ResolvedHierarchyNode } from "@faslide/ir";
import { chartExLabelColor } from "@faslide/ir";

import {
  createChartSvg,
  drawLegendColumn,
  drawLegendRow,
  drawSurface,
  finishChartSvg,
  isolateChartFonts,
  legendWidth,
  roleText,
  svg,
  type ChartSvgContext,
} from "./chart-shared";

function polar(cx: number, cy: number, r: number, angle: number): [number, number] {
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
}

function ringSector(cx: number, cy: number, inner: number, outer: number, start: number, end: number): string {
  const sweep = end - start;
  if (sweep >= Math.PI * 2 - 1e-6) {
    const mid = start + Math.PI;
    return [
      `M ${cx + outer * Math.cos(start)} ${cy + outer * Math.sin(start)}`,
      `A ${outer} ${outer} 0 1 1 ${cx + outer * Math.cos(mid)} ${cy + outer * Math.sin(mid)}`,
      `A ${outer} ${outer} 0 1 1 ${cx + outer * Math.cos(start)} ${cy + outer * Math.sin(start)}`,
      `M ${cx + inner * Math.cos(start)} ${cy + inner * Math.sin(start)}`,
      `A ${inner} ${inner} 0 1 0 ${cx + inner * Math.cos(mid)} ${cy + inner * Math.sin(mid)}`,
      `A ${inner} ${inner} 0 1 0 ${cx + inner * Math.cos(start)} ${cy + inner * Math.sin(start)} Z`,
    ].join(" ");
  }
  const large = sweep > Math.PI ? 1 : 0;
  const [ox1, oy1] = polar(cx, cy, outer, start);
  const [ox2, oy2] = polar(cx, cy, outer, end);
  const [ix2, iy2] = polar(cx, cy, inner, end);
  const [ix1, iy1] = polar(cx, cy, inner, start);
  return `M ${ox1} ${oy1} A ${outer} ${outer} 0 ${large} 1 ${ox2} ${oy2} L ${ix2} ${iy2} A ${inner} ${inner} 0 ${large} 0 ${ix1} ${iy1} Z`;
}

/** Read-only SVG approximation of native ChartEx treemap/sunburst (PowerPoint owns final layout). */
export function renderChartExSvg(chart: ResolvedChartExSpec, width: number, height: number): SVGSVGElement {
  chart = { ...chart, style: isolateChartFonts(chart.style) };
  const style = chart.style;
  const ctx: ChartSvgContext = createChartSvg(width, height, `${chart.type}: ${chart.title ?? chart.name}`);
  const items = chart.roots.map((root) => ({ label: root.name, color: root.color }));
  const legendSize = style.roles.legend.size;

  let top = 10;
  let right = 12;
  let bottom = 14;
  if (chart.title) {
    const titleY = top + style.roles.title.size;
    ctx.root.appendChild(roleText(style, "title", width / 2, titleY, chart.title));
    top = titleY + style.roles.title.size * 0.85;
  }
  let legendRightX: number | undefined;
  if (chart.showLegend && items.length > 0) {
    if (chart.legendPosition === "top") {
      drawLegendRow(ctx, style, items, width / 2, top + legendSize * 0.7);
      top += legendSize * 2.1;
    } else if (chart.legendPosition === "right") {
      const columnWidth = legendWidth(style, items);
      legendRightX = width - columnWidth;
      right += columnWidth;
    } else {
      bottom += legendSize * 2.1;
      drawLegendRow(ctx, style, items, width / 2, height - 10 - legendSize * 0.55);
    }
  }
  const plot = { x: 12, y: top + 4, width: Math.max(10, width - 12 - right), height: Math.max(10, height - top - bottom - 4) };
  if (legendRightX !== undefined) drawLegendColumn(ctx, style, items, legendRightX, plot.y + plot.height / 2);
  drawSurface(ctx, style.chartArea, 0, 0, width, height);
  drawSurface(ctx, style.plotArea, plot.x, plot.y, plot.width, plot.height);

  const labelColor = chartExLabelColor(style, chart.roots[0]?.color ?? "#2456d6");
  const tileLabel = (x: number, y: number, content: string, size: number) =>
    roleText(style, "label", x, y, content, { color: labelColor, size, baseline: "middle" });

  if (chart.type === "treemap") {
    const total = chart.rows.reduce((sum, row) => sum + row.value, 0) || 1;
    let x = plot.x;
    chart.rows.forEach((row) => {
      const w = Math.max(1, (row.value / total) * plot.width);
      const node = svg("g");
      node.appendChild(svg("rect", { x, y: plot.y, width: w, height: plot.height, fill: row.color, stroke: "#ffffff", "stroke-width": 1.5 }));
      if (chart.showDataLabels && w > 26) {
        const content = chart.labelContent === "value" ? String(row.value) : row.path[row.path.length - 1] ?? "";
        const size = Math.min(style.roles.label.size, Math.max(8, Math.min(w * 0.22, plot.height * 0.3)));
        node.appendChild(tileLabel(x + w / 2, plot.y + plot.height / 2, content, size));
      }
      ctx.root.appendChild(node);
      x += w;
    });
  } else {
    const cx = plot.x + plot.width / 2;
    const cy = plot.y + plot.height / 2;
    const radius = Math.max(12, Math.min(plot.width, plot.height) / 2 - 4);
    const inner = radius * 0.22;
    const ring = (radius - inner) / Math.max(1, chart.depth);
    const total = chart.roots.reduce((sum, root) => sum + root.value, 0) || 1;
    const draw = (node: ResolvedHierarchyNode, start: number, end: number): void => {
      const r0 = inner + node.level * ring + 1;
      const r1 = inner + (node.level + 1) * ring - 1;
      ctx.root.appendChild(svg("path", { d: ringSector(cx, cy, r0, Math.max(r0 + 0.5, r1), start, end), fill: node.color, stroke: "#ffffff", "stroke-width": 1 }));
      if (chart.showDataLabels && end - start > 0.32) {
        const mid = (start + end) / 2;
        const rMid = (r0 + r1) / 2;
        const content = chart.labelContent === "value" ? String(node.value) : node.name;
        const size = Math.min(style.roles.label.size, Math.max(8, ring * 0.42));
        ctx.root.appendChild(tileLabel(cx + rMid * Math.cos(mid), cy + rMid * Math.sin(mid), content, size));
      }
      if (node.children?.length && node.level + 1 < chart.depth) {
        const childTotal = node.children.reduce((sum, child) => sum + child.value, 0) || 1;
        let angle = start;
        for (const child of node.children) {
          const span = ((end - start) * child.value) / childTotal;
          draw(child, angle, angle + span);
          angle += span;
        }
      }
    };
    let angle = -Math.PI / 2;
    for (const root of chart.roots) {
      const span = (root.value / total) * Math.PI * 2;
      draw(root, angle, angle + span);
      angle += span;
    }
  }
  return finishChartSvg(ctx);
}
