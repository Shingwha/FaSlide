import type { ResolvedChartSpec } from "@faslide/core";
import {
  approximateTextWidth,
  domainOf,
  drawCartesianAxes,
  fmtData,
  fmtTick,
  layoutChrome,
  niceDomainOf,
  svg,
  valueToX,
  valueToY,
  xDomainOf,
} from "./chart-shared";

export function renderXY(chart: ResolvedChartSpec, dim: { w: number; h: number }, root: SVGSVGElement, bubble: boolean): void {
  const style = chart.style;
  const frame = layoutChrome(chart, dim, root, { left: 64, bottomExtra: style.axisSize + 34 });
  const xDomain = xDomainOf(chart);
  const yDomain = domainOf(chart);
  const xAt = (value: number): number =>
    frame.left + Math.max(0, Math.min(1, (value - xDomain.min) / (xDomain.max - xDomain.min))) * (frame.right - frame.left);
  const yAt = (value: number): number =>
    frame.bottom - Math.max(0, Math.min(1, (value - yDomain.min) / (yDomain.max - yDomain.min))) * (frame.bottom - frame.top);
  const format = chart.yAxis?.numberFormat;
  for (const tick of yDomain.ticks) {
    const y = yAt(tick);
    root.appendChild(svg("line", { x1: frame.left, y1: y, x2: frame.right, y2: y, stroke: style.gridColor, "stroke-width": 1 }));
    root.appendChild(svg("text", { x: frame.left - 9, y: y + style.axisSize * 0.32, "text-anchor": "end", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, fmtTick(tick, format, yDomain.step)));
  }
  for (const tick of xDomain.ticks) {
    const x = xAt(tick);
    root.appendChild(svg("line", { x1: x, y1: frame.top, x2: x, y2: frame.bottom, stroke: style.gridColor, "stroke-width": 1 }));
    root.appendChild(svg("text", { x, y: frame.bottom + style.axisSize + 10, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, fmtTick(tick, undefined, xDomain.step)));
  }
  root.appendChild(svg("line", { x1: frame.left, y1: frame.top, x2: frame.left, y2: frame.bottom, stroke: style.axisColor, "stroke-width": 1 }));
  root.appendChild(svg("line", { x1: frame.left, y1: frame.bottom, x2: frame.right, y2: frame.bottom, stroke: style.axisColor, "stroke-width": 1 }));

  const allSizes = bubble ? chart.series.flatMap((series) => series.sizeValues ?? []) : [];
  const maxSize = allSizes.length ? Math.max(...allSizes, 0) : 0;
  const plotShort = Math.max(1, Math.min(frame.right - frame.left, frame.bottom - frame.top));
  const maxRadius = Math.max(8, Math.min(32, plotShort * 0.1));
  chart.series.forEach((series) => {
    series.values.forEach((value, index) => {
      const xValue = series.xValues?.[index] ?? index;
      const px = xAt(xValue);
      const py = yAt(value);
      if (!bubble) {
        root.appendChild(svg("circle", { cx: px, cy: py, r: 4.6, fill: series.color, stroke: "#ffffff", "stroke-width": 1.2 }));
      } else {
        const rawSize = series.sizeValues?.[index] ?? 0;
        const radius = maxSize > 0 && rawSize > 0 ? Math.max(2.5, maxRadius * Math.sqrt(rawSize / maxSize)) : 1.4;
        root.appendChild(svg("circle", { cx: px, cy: py, r: radius, fill: series.color, "fill-opacity": "0.72", stroke: series.color, "stroke-width": 1.4 }));
      }
      if (chart.showDataLabels) {
        const offset = bubble ? (maxSize > 0 && (series.sizeValues?.[index] ?? 0) > 0 ? maxRadius * Math.sqrt((series.sizeValues?.[index] ?? 0) / maxSize) : 1.4) + 7 : 11;
        root.appendChild(svg("text", { x: px, y: py - offset, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(value, format)));
      }
    });
  });
}

export function renderCandlestick(chart: ResolvedChartSpec, dim: { w: number; h: number }, root: SVGSVGElement): void {
  const style = chart.style;
  const frame = layoutChrome(chart, dim, root, { left: 64, bottomExtra: style.axisSize + 34 });
  const values: number[] = [];
  chart.series.forEach((series) => {
    values.push(...series.values, ...(series.highValues ?? []), ...(series.lowValues ?? []), ...(series.openValues ?? []));
  });
  const domain = niceDomainOf(values, chart.yAxis, false);
  drawCartesianAxes(root, frame, domain, chart, dim, false);
  const band = (frame.right - frame.left) / Math.max(1, chart.categories.length);
  const bodyWidth = Math.max(3, Math.min(26, band * 0.46));
  const format = chart.yAxis?.numberFormat;
  chart.series.forEach((series) => {
    const hasOpen = Array.isArray(series.openValues);
    series.values.forEach((close, index) => {
      const cx = frame.left + band * (index + 0.5);
      const open = hasOpen ? series.openValues![index] : undefined;
      const high = series.highValues?.[index] ?? Math.max(close, open ?? close);
      const low = series.lowValues?.[index] ?? Math.min(close, open ?? close);
      const yHigh = valueToY(high, frame, domain);
      const yLow = valueToY(low, frame, domain);
      root.appendChild(svg("line", { x1: cx, y1: yHigh, x2: cx, y2: yLow, stroke: "#666666", "stroke-width": 1.3 }));
      if (hasOpen) {
        const isUp = close >= open!;
        const yTop = valueToY(Math.max(open!, close), frame, domain);
        const yBottom = valueToY(Math.min(open!, close), frame, domain);
        root.appendChild(svg("rect", {
          x: cx - bodyWidth / 2,
          y: yTop,
          width: bodyWidth,
          height: Math.max(1.2, yBottom - yTop),
          fill: isUp ? "#ffffff" : "#404040",
          stroke: "#666666",
          "stroke-width": 1,
        }));
      } else {
        const yClose = valueToY(close, frame, domain);
        root.appendChild(svg("line", { x1: cx - bodyWidth / 2, y1: yClose, x2: cx + bodyWidth / 2, y2: yClose, stroke: "#404040", "stroke-width": 2.2 }));
      }
      if (chart.showDataLabels) {
        root.appendChild(svg("text", { x: cx, y: yHigh - 7, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(close, format)));
      }
    });
  });
}

export function renderColumn(chart: ResolvedChartSpec, dim: { w: number; h: number }, root: SVGSVGElement): void {
  const style = chart.style;
  const frame = layoutChrome(chart, dim, root, { left: 64, bottomExtra: style.axisSize + 32 });
  const domain = domainOf(chart);
  drawCartesianAxes(root, frame, domain, chart, dim, false);
  const band = (frame.right - frame.left) / chart.categories.length;
  const n = chart.series.length;
  const groupPad = band * 0.20;
  const gap = n > 1 ? Math.min(7, band * 0.06) : 0;
  const barW = Math.max(3, (band - groupPad * 2 - gap * (n - 1)) / n);
  const baselineValue = domain.min <= 0 && domain.max >= 0 ? 0 : domain.min;
  const baselineY = valueToY(baselineValue, frame, domain);
  chart.series.forEach((series, si) => {
    const color = series.color;
    series.values.forEach((value, ci) => {
      const x = frame.left + band * ci + groupPad + si * (barW + gap);
      const yVal = valueToY(value, frame, domain);
      const top = Math.min(yVal, baselineY);
      const height = Math.max(1, Math.abs(baselineY - yVal));
      root.appendChild(svg("rect", { x, y: top, width: barW, height, rx: Math.min(3, barW * 0.18), fill: color }));
      if (chart.showDataLabels) {
        root.appendChild(svg("text", { x: x + barW / 2, y: Math.min(yVal - 6, top - 6), "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(value, chart.yAxis?.numberFormat)));
      }
    });
  });
}

function waterfallSteps(chart: ResolvedChartSpec): Array<{ start: number; end: number; delta: number; base: number; height: number; color: string }> {
  if (chart.waterfall?.length) return chart.waterfall;
  let running = 0;
  const series = chart.series[0];
  return (series?.values ?? []).map((delta) => {
    const start = running;
    const end = running + delta;
    running = end;
    return {
      start,
      end,
      delta,
      base: Math.min(start, end),
      height: Math.abs(delta),
      color: delta < 0 ? "#97291f" : series?.color ?? "#2b6b78",
    };
  });
}

export function renderWaterfall(chart: ResolvedChartSpec, dim: { w: number; h: number }, root: SVGSVGElement): void {
  const style = chart.style;
  const frame = layoutChrome(chart, dim, root, { left: 64, bottomExtra: style.axisSize + 32 });
  const steps = waterfallSteps(chart);
  const domain = niceDomainOf([0, ...steps.flatMap((step) => [step.start, step.end])], chart.yAxis, true);
  drawCartesianAxes(root, frame, domain, chart, dim, false);
  const band = (frame.right - frame.left) / Math.max(1, chart.categories.length);
  const barWidth = Math.max(4, band * 0.52);
  const format = chart.yAxis?.numberFormat;
  steps.forEach((step, index) => {
    const cx = frame.left + band * (index + 0.5);
    const yStart = valueToY(step.start, frame, domain);
    const yEnd = valueToY(step.end, frame, domain);
    const top = Math.min(yStart, yEnd);
    const height = Math.max(1, Math.abs(yEnd - yStart));
    root.appendChild(svg("rect", { x: cx - barWidth / 2, y: top, width: barWidth, height, rx: Math.min(2.5, barWidth * 0.12), fill: step.color }));
    if (chart.showDataLabels) {
      const label = step.delta > 0 ? `+${fmtData(step.delta, format)}` : fmtData(step.delta, format);
      root.appendChild(svg("text", {
        x: cx,
        y: (step.delta >= 0 ? top : top + height) + (step.delta >= 0 ? -6 : style.labelSize + 2),
        "text-anchor": "middle",
        "font-family": style.fontFamily,
        "font-size": style.labelSize,
        fill: style.labelColor,
      }, label));
    }
  });
}

export function renderCombo(chart: ResolvedChartSpec, dim: { w: number; h: number }, root: SVGSVGElement): void {
  const style = chart.style;
  const frame = layoutChrome(chart, dim, root, { left: 64, bottomExtra: style.axisSize + 32 });
  const domain = domainOf(chart);
  drawCartesianAxes(root, frame, domain, chart, dim, false);
  const band = (frame.right - frame.left) / Math.max(1, chart.categories.length);
  const marks = chart.series.map((series, index) => series.markType ?? (index === 0 ? "column" : "line"));
  const areaIndices = marks.map((mark, index) => (mark === "area" ? index : -1)).filter((index) => index >= 0);
  const columnIndices = marks.map((mark, index) => (mark === "column" ? index : -1)).filter((index) => index >= 0);
  const lineIndices = marks.map((mark, index) => (mark === "line" ? index : -1)).filter((index) => index >= 0);
  const pointAt = (value: number, index: number): [number, number] => [
    frame.left + band * (index + 0.5),
    valueToY(value, frame, domain),
  ];
  const pathOf = (seriesIndex: number): string => {
    const series = chart.series[seriesIndex]!;
    return series.values
      .map((value, index) => {
        const [x, y] = pointAt(value, index);
        return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
      })
      .join(" ");
  };
  for (const seriesIndex of areaIndices) {
    const d = pathOf(seriesIndex);
    const series = chart.series[seriesIndex]!;
    const firstX = frame.left + band * 0.5;
    const lastX = frame.left + band * (chart.categories.length - 0.5);
    root.appendChild(svg("path", {
      d: `${d} L${lastX.toFixed(2)} ${frame.bottom.toFixed(2)} L${firstX.toFixed(2)} ${frame.bottom.toFixed(2)} Z`,
      fill: series.color,
      opacity: "0.2",
    }));
  }
  const columnCount = Math.max(1, columnIndices.length);
  const groupPad = band * 0.22;
  const gap = columnCount > 1 ? Math.min(7, band * 0.05) : 0;
  const barWidth = Math.max(3, (band - groupPad * 2 - gap * (columnCount - 1)) / columnCount);
  const baselineValue = domain.min <= 0 && domain.max >= 0 ? 0 : domain.min;
  const baselineY = valueToY(baselineValue, frame, domain);
  columnIndices.forEach((seriesIndex, slot) => {
    const series = chart.series[seriesIndex]!;
    series.values.forEach((value, index) => {
      const x = frame.left + band * index + groupPad + slot * (barWidth + gap);
      const y = valueToY(value, frame, domain);
      const top = Math.min(y, baselineY);
      const height = Math.max(1, Math.abs(y - baselineY));
      root.appendChild(svg("rect", { x, y: top, width: barWidth, height, rx: Math.min(2.5, barWidth * 0.16), fill: series.color }));
      if (chart.showDataLabels) {
        root.appendChild(svg("text", {
          x: x + barWidth / 2,
          y: Math.min(y - 6, top - 6),
          "text-anchor": "middle",
          "font-family": style.fontFamily,
          "font-size": style.labelSize,
          fill: style.labelColor,
        }, fmtData(value, chart.yAxis?.numberFormat)));
      }
    });
  });
  for (const seriesIndex of lineIndices) {
    const series = chart.series[seriesIndex]!;
    root.appendChild(svg("path", {
      d: pathOf(seriesIndex),
      fill: "none",
      stroke: series.color,
      "stroke-width": 2.6,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    }));
    series.values.forEach((value, index) => {
      const [x, y] = pointAt(value, index);
      root.appendChild(svg("circle", { cx: x, cy: y, r: 4.2, fill: series.color, stroke: "#ffffff", "stroke-width": 1.3 }));
      if (chart.showDataLabels) {
        root.appendChild(svg("text", { x, y: y - 11, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(value, chart.yAxis?.numberFormat)));
      }
    });
  }
}

export function renderBar(chart: ResolvedChartSpec, dim: { w: number; h: number }, root: SVGSVGElement): void {
  const style = chart.style;
  const longest = Math.max(...chart.categories.map((c) => approximateTextWidth(c, style.axisSize)), 30);
  const frame = layoutChrome(chart, dim, root, { left: Math.min(140, Math.max(54, longest + 22)), bottomExtra: style.axisSize + 36 });
  const domain = domainOf(chart);
  drawCartesianAxes(root, frame, domain, chart, dim, true);
  const band = (frame.bottom - frame.top) / chart.categories.length;
  const n = chart.series.length;
  const groupPad = band * 0.22;
  const gap = n > 1 ? Math.min(6, band * 0.05) : 0;
  const barH = Math.max(4, (band - groupPad * 2 - gap * (n - 1)) / n);
  const baselineValue = domain.min <= 0 && domain.max >= 0 ? 0 : domain.min;
  const baselineX = valueToX(baselineValue, frame, domain);
  chart.series.forEach((series, si) => {
    series.values.forEach((value, ci) => {
      const y = frame.bottom - band * (ci + 1) + groupPad + si * (barH + gap);
      const xVal = valueToX(value, frame, domain);
      const left = Math.min(xVal, baselineX);
      const width = Math.max(1, Math.abs(xVal - baselineX));
      root.appendChild(svg("rect", { x: left, y, width, height: barH, rx: Math.min(3, barH * 0.16), fill: series.color }));
      if (chart.showDataLabels) {
        const lx = value >= 0 ? Math.max(xVal, baselineX) + 7 : Math.min(xVal, baselineX) - 7;
        root.appendChild(svg("text", { x: lx, y: y + barH / 2 + style.labelSize * 0.34, "text-anchor": value >= 0 ? "start" : "end", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(value, chart.yAxis?.numberFormat)));
      }
    });
  });
}

export function renderLine(chart: ResolvedChartSpec, dim: { w: number; h: number }, root: SVGSVGElement): void {
  const style = chart.style;
  const frame = layoutChrome(chart, dim, root, { left: 64, bottomExtra: style.axisSize + 32 });
  const domain = domainOf(chart);
  drawCartesianAxes(root, frame, domain, chart, dim, false);
  const band = (frame.right - frame.left) / chart.categories.length;
  chart.series.forEach((series) => {
    const points = series.values.map((value, i) => ({
      x: frame.left + band * (i + 0.5),
      y: valueToY(value, frame, domain),
      value,
    }));
    const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ");
    if (chart.type === "area" && points.length > 0) {
      const last = points[points.length - 1]!;
      const first = points[0]!;
      root.appendChild(svg("path", { d: `${d} L${last.x.toFixed(2)} ${frame.bottom.toFixed(2)} L${first.x.toFixed(2)} ${frame.bottom.toFixed(2)} Z`, fill: series.color, opacity: "0.22" }));
    }
    root.appendChild(svg("path", { d, fill: "none", stroke: series.color, "stroke-width": 2.6, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    for (const p of points) {
      root.appendChild(svg("circle", { cx: p.x, cy: p.y, r: 4.2, fill: series.color, stroke: "#ffffff", "stroke-width": 1.3 }));
      if (chart.showDataLabels) {
        root.appendChild(svg("text", { x: p.x, y: p.y - 11, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(p.value, chart.yAxis?.numberFormat)));
      }
    }
  });
}
