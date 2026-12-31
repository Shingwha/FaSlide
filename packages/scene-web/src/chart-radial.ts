import type { ResolvedChartSpec } from "@faslide/ir";
import { chartSeriesFill, chartSeriesStroke, piePointColors } from "@faslide/ir";

import {
  chartLabelPosition,
  chartLabelText,
  drawChartSurfaces,
  drawDataLabel,
  drawMarker,
  fillAttrs,
  layoutChrome,
  markerRadius,
  niceDomainOf,
  pointsBox,
  roleText,
  strokeAttrs,
  svg,
  type ChartSvgContext,
  type Frame,
} from "./chart-shared";

interface Dim {
  w: number;
  h: number;
}

export function renderRadar(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext): void {
  const style = chart.style;
  const axisSize = style.roles.axis.size;
  const frame: Frame = layoutChrome(chart, dim, ctx, { left: 42, right: 46, bottomExtra: axisSize + 18 });
  const cx = (frame.left + frame.right) / 2;
  const cy = (frame.top + frame.bottom) / 2;
  const radius = Math.max(16, Math.min(frame.right - frame.left, frame.bottom - frame.top) / 2 - Math.max(34, axisSize * 2.8));
  const domain = niceDomainOf(chart.series.flatMap((series) => series.values), chart.yAxis, true);
  const count = Math.max(1, chart.categories.length);
  const angles = Array.from({ length: count }, (_, index) => -Math.PI / 2 + (index * Math.PI * 2) / count);
  const point = (index: number, fraction: number): [number, number] => [
    cx + radius * Math.max(0, Math.min(1, fraction)) * Math.cos(angles[index]!),
    cy + radius * Math.max(0, Math.min(1, fraction)) * Math.sin(angles[index]!),
  ];
  const polygonPoints = (coords: Array<[number, number]>): string => coords.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  drawChartSurfaces(ctx, chart, dim, frame);

  if (style.gridVisible) {
    for (const tick of domain.ticks) {
      const fraction = (tick - domain.min) / (domain.max - domain.min);
      if (fraction <= 1e-6) continue;
      const ring = angles.map((_, index) => point(index, fraction));
      ctx.root.appendChild(svg("polygon", {
        points: polygonPoints(ring),
        fill: "none",
        ...strokeAttrs({ color: style.gridColor, width: style.gridWidth, dash: "solid" }, style.gridDasharray),
      }));
    }
  }
  if (style.axes.category.visible) {
    angles.forEach((_, index) => {
      const [x, y] = point(index, 1);
      if (style.axes.category.line) ctx.root.appendChild(svg("line", { x1: cx, y1: cy, x2: x, y2: y, ...strokeAttrs(style.axes.category.line) }));
      const lx = cx + (radius + 16) * Math.cos(angles[index]!);
      const ly = cy + (radius + 16) * Math.sin(angles[index]!) + axisSize * 0.34;
      const anchor = Math.cos(angles[index]!) > 0.25 ? "start" : Math.cos(angles[index]!) < -0.25 ? "end" : "middle";
      ctx.root.appendChild(roleText(style, "axis", lx, ly, chart.categories[index] ?? "", { anchor }));
    });
  }

  const radarStyle = chart.radarStyle ?? "marker";
  const position = chartLabelPosition(chart, "radar") ?? "t";
  const fontSize = style.roles.label.size;
  const markRadius = markerRadius(style);
  chart.series.forEach((series) => {
    const coords = series.values.map((value, index) => point(index, (value - domain.min) / (domain.max - domain.min)));
    ctx.root.appendChild(svg("polygon", {
      points: polygonPoints(coords),
      ...(radarStyle === "filled" ? fillAttrs(ctx, chartSeriesFill(chart, series, "tint"), pointsBox(coords)) : { fill: "none" }),
      ...strokeAttrs(chartSeriesStroke(chart, series), style.series.dasharray),
      "stroke-linejoin": "round",
    }));
    if (radarStyle !== "standard") coords.forEach(([x, y]) => drawMarker(ctx, style, x, y, series.color));
    if (!chart.showDataLabels) return;
    coords.forEach(([x, y], index) => {
      const text = chartLabelText(chart, { value: series.values[index]!, category: chart.categories[index], seriesName: series.name });
      if (!text) return;
      const offset = (radarStyle !== "standard" && style.series.markerSymbol !== "none" ? markRadius : 2) + 4;
      drawDataLabel(ctx, style, x, position === "center" ? y + fontSize * 0.35 : y - offset, text);
    });
  });
}

export function renderPie(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext): void {
  const style = chart.style;
  const frame = layoutChrome(chart, dim, ctx, { left: 12, right: 12, bottomExtra: 12 });
  drawChartSurfaces(ctx, chart, dim, frame);
  const values = chart.series[0]?.values ?? [];
  const total = values.reduce((sum, value) => sum + (Number.isFinite(value) && value > 0 ? value : 0), 0);
  if (!(total > 0)) return;

  const isDoughnut = chart.type === "doughnut";
  const position = chartLabelPosition(chart, chart.type);
  const labelsOutside = chart.showDataLabels && !isDoughnut && position === "outEnd";
  const labelPad = labelsOutside ? 26 : 4;
  const radius = Math.max(24, Math.min((frame.right - frame.left) / 2, (frame.bottom - frame.top) / 2) - labelPad);
  const cx = (frame.left + frame.right) / 2;
  const cy = (frame.top + frame.bottom) / 2;
  const innerRadius = radius * 0.5;
  const colors = piePointColors(chart, values.length);
  const positiveCount = values.filter((value) => Number.isFinite(value) && value > 0).length;
  const fontSize = style.roles.label.size;
  let angle = -Math.PI / 2;

  values.forEach((raw, index) => {
    const value = Number.isFinite(raw) && raw > 0 ? raw : 0;
    if (value <= 0) return;
    const sweep = (value / total) * Math.PI * 2;
    const end = angle + sweep;
    const color = colors[index] ?? chart.series[0]!.color;
    if (isDoughnut) {
      if (positiveCount === 1) {
        const d =
          `M${cx} ${cy - radius} A${radius} ${radius} 0 1 1 ${cx} ${cy + radius} A${radius} ${radius} 0 1 1 ${cx} ${cy - radius} Z ` +
          `M${cx} ${cy - innerRadius} A${innerRadius} ${innerRadius} 0 1 0 ${cx} ${cy + innerRadius} A${innerRadius} ${innerRadius} 0 1 0 ${cx} ${cy - innerRadius} Z`;
        ctx.root.appendChild(svg("path", { d, fill: color, "fill-rule": "evenodd" }));
      } else {
        const x1 = cx + radius * Math.cos(angle);
        const y1 = cy + radius * Math.sin(angle);
        const x2 = cx + radius * Math.cos(end);
        const y2 = cy + radius * Math.sin(end);
        const ix2 = cx + innerRadius * Math.cos(end);
        const iy2 = cy + innerRadius * Math.sin(end);
        const ix1 = cx + innerRadius * Math.cos(angle);
        const iy1 = cy + innerRadius * Math.sin(angle);
        const large = sweep > Math.PI ? 1 : 0;
        const d = `M${x1.toFixed(2)} ${y1.toFixed(2)} A${radius} ${radius} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L${ix2.toFixed(2)} ${iy2.toFixed(2)} A${innerRadius.toFixed(2)} ${innerRadius.toFixed(2)} 0 ${large} 0 ${ix1.toFixed(2)} ${iy1.toFixed(2)} Z`;
        ctx.root.appendChild(svg("path", { d, fill: color }));
      }
    } else if (positiveCount === 1) {
      ctx.root.appendChild(svg("circle", { cx, cy, r: radius, fill: color }));
    } else {
      const x1 = cx + radius * Math.cos(angle);
      const y1 = cy + radius * Math.sin(angle);
      const x2 = cx + radius * Math.cos(end);
      const y2 = cy + radius * Math.sin(end);
      const large = sweep > Math.PI ? 1 : 0;
      ctx.root.appendChild(svg("path", { d: `M${cx} ${cy} L${x1.toFixed(2)} ${y1.toFixed(2)} A${radius} ${radius} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`, fill: color }));
    }

    const text = chartLabelText(chart, {
      value: raw,
      category: chart.categories[index],
      seriesName: chart.series[0]!.name,
      percent: value / total,
    });
    if (text) {
      const mid = angle + sweep / 2;
      if (isDoughnut) {
        const ringRadius = (radius + innerRadius) / 2;
        drawDataLabel(ctx, style, cx + ringRadius * Math.cos(mid), cy + ringRadius * Math.sin(mid) + fontSize * 0.34, text);
      } else if (position === "center") {
        drawDataLabel(ctx, style, cx + radius * 0.55 * Math.cos(mid), cy + radius * 0.55 * Math.sin(mid) + fontSize * 0.34, text);
      } else if (position === "inEnd") {
        drawDataLabel(ctx, style, cx + radius * 0.8 * Math.cos(mid), cy + radius * 0.8 * Math.sin(mid) + fontSize * 0.34, text);
      } else {
        const cos = Math.cos(mid);
        const anchor = cos > 0.25 ? "start" : cos < -0.25 ? "end" : "middle";
        drawDataLabel(ctx, style, cx + (radius + 12) * cos, cy + (radius + 12) * Math.sin(mid) + fontSize * 0.34, text, anchor);
      }
    }
    angle = end;
  });
}
