import type { ResolvedChartSpec } from "@faslide/core";
import { drawLegend, fmtData, layoutChrome, legendItems, niceDomainOf, svg } from "./chart-shared";

export function renderRadar(chart: ResolvedChartSpec, dim: { w: number; h: number }, root: SVGSVGElement): void {
  const style = chart.style;
  const frame = layoutChrome(chart, dim, root, { left: 42, right: 46, bottomExtra: style.axisSize + 18 });
  const cx = (frame.left + frame.right) / 2;
  const cy = (frame.top + frame.bottom) / 2;
  const radius = Math.max(16, Math.min(frame.right - frame.left, frame.bottom - frame.top) / 2 - Math.max(34, style.axisSize * 2.8));
  const values = chart.series.flatMap((series) => series.values);
  const domain = niceDomainOf(values, chart.yAxis, true);
  const n = Math.max(1, chart.categories.length);
  const angles = Array.from({ length: n }, (_, index) => -Math.PI / 2 + (index * Math.PI * 2) / n);
  const point = (index: number, fraction: number): [number, number] => [
    cx + radius * Math.max(0, Math.min(1, fraction)) * Math.cos(angles[index]!),
    cy + radius * Math.max(0, Math.min(1, fraction)) * Math.sin(angles[index]!),
  ];
  const polygonPoints = (coords: Array<[number, number]>): string => coords.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  for (const tick of domain.ticks) {
    const fraction = (tick - domain.min) / (domain.max - domain.min);
    if (fraction <= 1e-6) continue;
    const coords = angles.map((_, index) => point(index, fraction));
    root.appendChild(svg("polygon", { points: polygonPoints(coords), fill: "none", stroke: style.gridColor, "stroke-width": 1 }));
  }
  angles.forEach((_, index) => {
    const [x, y] = point(index, 1);
    root.appendChild(svg("line", { x1: cx, y1: cy, x2: x, y2: y, stroke: style.gridColor, "stroke-width": 1 }));
    const lx = cx + (radius + 16) * Math.cos(angles[index]!);
    const ly = cy + (radius + 16) * Math.sin(angles[index]!) + style.axisSize * 0.34;
    const anchor = Math.cos(angles[index]!) > 0.25 ? "start" : Math.cos(angles[index]!) < -0.25 ? "end" : "middle";
    root.appendChild(svg("text", { x: lx, y: ly, "text-anchor": anchor, "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, chart.categories[index] ?? ""));
  });
  const radarStyle = chart.radarStyle ?? "marker";
  chart.series.forEach((series) => {
    const coords = series.values.map((value, index) => point(index, (value - domain.min) / (domain.max - domain.min)));
    root.appendChild(svg("polygon", {
      points: polygonPoints(coords),
      fill: radarStyle === "filled" ? series.color : "none",
      ...(radarStyle === "filled" ? { "fill-opacity": "0.22" } : {}),
      stroke: series.color,
      "stroke-width": 2.2,
      "stroke-linejoin": "round",
    }));
    if (radarStyle !== "standard") {
      coords.forEach(([x, y]) => root.appendChild(svg("circle", { cx: x, cy: y, r: 3.6, fill: series.color, stroke: "#ffffff", "stroke-width": 1.1 })));
    }
    if (chart.showDataLabels) {
      coords.forEach(([x, y], index) => {
        root.appendChild(svg("text", { x, y: y - 8, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(series.values[index]!, chart.yAxis?.numberFormat)));
      });
    }
  });
}

export function renderPie(chart: ResolvedChartSpec, dim: { w: number; h: number }, root: SVGSVGElement): void {
  const style = chart.style;
  const items = legendItems(chart);
  const showLegend = chart.showLegend && items.length > 0;
  let top = 12;
  if (chart.title) {
    root.appendChild(svg("text", { x: dim.w / 2, y: top + style.titleSize, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.titleSize, "font-weight": 600, fill: style.titleColor }, chart.title));
    top += style.titleSize * 1.8;
  }
  let bottom = 16;
  let rightReserve = 0;
  if (showLegend) {
    if (chart.legendPosition === "top") {
      drawLegend(root, items, dim.w / 2, top + style.legendSize * 0.7, style);
      top += style.legendSize * 2.1;
    } else if (chart.legendPosition === "right") {
      rightReserve = 140;
      drawLegend(root, items, 0, 0, style, { x: dim.w - 132, y: (top + dim.h) / 2, line: style.legendSize * 2.05 });
    } else {
      bottom += style.legendSize * 2.2;
      drawLegend(root, items, dim.w / 2, dim.h - 12 - style.legendSize * 0.55, style);
    }
  }
  const cx = (dim.w - rightReserve) / 2;
  const cy = (top + dim.h - bottom) / 2;
  const labelPad = chart.showDataLabels ? 26 : 4;
  const radius = Math.max(24, Math.min((dim.w - rightReserve - 44) / 2, (dim.h - top - bottom - 20) / 2) - labelPad);
  const values = chart.series[0]?.values ?? [];
  const total = values.reduce((sum, v) => sum + (Number.isFinite(v) && v > 0 ? v : 0), 0);
  if (!(total > 0)) return;
  const colors = items.map((item) => item.color);
  const isDoughnut = chart.type === "doughnut";
  const innerRadius = radius * 0.52;
  const positiveCount = values.filter((v) => Number.isFinite(v) && v > 0).length;
  let angle = -Math.PI / 2;
  values.forEach((raw, i) => {
    const value = Number.isFinite(raw) && raw > 0 ? raw : 0;
    if (value <= 0) return;
    const sweep = (value / total) * Math.PI * 2;
    const end = angle + sweep;
    const color = colors[i % colors.length]!;
    if (isDoughnut) {
      if (positiveCount === 1) {
        const d =
          `M${cx} ${cy - radius} A${radius} ${radius} 0 1 1 ${cx} ${cy + radius} A${radius} ${radius} 0 1 1 ${cx} ${cy - radius} Z ` +
          `M${cx} ${cy - innerRadius} A${innerRadius} ${innerRadius} 0 1 0 ${cx} ${cy + innerRadius} A${innerRadius} ${innerRadius} 0 1 0 ${cx} ${cy - innerRadius} Z`;
        root.appendChild(svg("path", { d, fill: color, "fill-rule": "evenodd" }));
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
        root.appendChild(svg("path", { d, fill: color }));
      }
    } else if (positiveCount === 1) {
      root.appendChild(svg("circle", { cx, cy, r: radius, fill: color }));
    } else {
      const x1 = cx + radius * Math.cos(angle);
      const y1 = cy + radius * Math.sin(angle);
      const x2 = cx + radius * Math.cos(end);
      const y2 = cy + radius * Math.sin(end);
      const large = sweep > Math.PI ? 1 : 0;
      root.appendChild(svg("path", { d: `M${cx} ${cy} L${x1.toFixed(2)} ${y1.toFixed(2)} A${radius} ${radius} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`, fill: color }));
    }
    if (chart.showDataLabels) {
      const mid = angle + sweep / 2;
      const lx = cx + (radius + 14) * Math.cos(mid);
      const ly = cy + (radius + 14) * Math.sin(mid) + style.labelSize * 0.34;
      root.appendChild(svg("text", { x: lx, y: ly, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(raw, chart.yAxis?.numberFormat)));
    }
    angle = end;
  });
}
