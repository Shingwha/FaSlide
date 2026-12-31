import type { ResolvedChartSpec, ResolvedChartType } from "@faslide/ir";
import {
  bubbleAreaSizes,
  chartDataLabelFormat,
  chartLabelColorForFill,
  chartSeriesFill,
  chartSeriesStroke,
  formatChartDataLabel,
} from "@faslide/ir";

import {
  approximateTextWidth,
  chartLabelPosition,
  chartLabelText,
  drawCartesianAxes,
  drawChartSurfaces,
  drawDataLabel,
  drawMarker,
  drawXYAxes,
  domainOf,
  fillAttrs,
  layoutChrome,
  markerRadius,
  niceDomainOf,
  pointsBox,
  roleText,
  strokeAttrs,
  svg,
  valueAxisTitlePad,
  valueToX,
  valueToY,
  xDomainOf,
  type ChartSvgContext,
  type Frame,
} from "./chart-shared";

interface Dim {
  w: number;
  h: number;
}

function cartesianFrame(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext, baseLeft: number, bottomPad: number, horizontal = false): Frame {
  const axisSize = chart.style.roles.axis.size;
  const extraBottom = horizontal && chart.yAxis?.title ? axisSize * 1.8 : 0;
  return layoutChrome(chart, dim, ctx, {
    left: baseLeft + valueAxisTitlePad(chart),
    bottomExtra: axisSize + bottomPad + extraBottom,
  });
}

/* --------------------------------- 柱/条几何 -------------------------------- */

interface BarGeometry {
  barWidth: number;
  step: number;
  clusterWidth: number;
  stacked: boolean;
}

/** PowerPoint gapWidth (percent of bar width) and overlap (-100 stacks, positive overlaps). */
function barGeometry(chart: ResolvedChartSpec, band: number, seriesCount: number): BarGeometry {
  const count = Math.max(1, seriesCount);
  const gap = Math.max(0, chart.style.series.gapWidth) / 100;
  const overlap = Math.max(-100, Math.min(100, chart.style.series.overlap)) / 100;
  if (overlap <= -1 + 1e-9) {
    const barWidth = band / (1 + gap);
    return { barWidth, step: 0, clusterWidth: barWidth, stacked: true };
  }
  const separation = Math.max(0, -overlap);
  const barWidth = band / (count + (count - 1) * separation + gap);
  const step = barWidth * (1 - overlap);
  return { barWidth, step, clusterWidth: barWidth + (count - 1) * step, stacked: false };
}

/** Stacked spans [seriesIndex][categoryIndex] in data units; negatives stack below zero. */
function stackedSpans(chart: ResolvedChartSpec): Array<Array<{ base: number; top: number }>> {
  const positive = chart.categories.map(() => 0);
  const negative = chart.categories.map(() => 0);
  return chart.series.map((series) =>
    series.values.map((value, index) => {
      if (value >= 0) {
        const base = positive[index]!;
        positive[index] = base + value;
        return { base, top: base + value };
      }
      const base = negative[index]!;
      negative[index] = base + value;
      return { base, top: base + value };
    }),
  );
}

/** Value domain for bar/column charts; stacked series scale to their cumulative totals. */
function valueDomainOf(chart: ResolvedChartSpec): ReturnType<typeof domainOf> {
  if (chart.style.series.overlap <= -100 + 1e-9 && (chart.type === "column" || chart.type === "bar" || chart.type === "combo")) {
    const spans = stackedSpans(chart).flatMap((row) => row.flatMap((span) => [span.base, span.top]));
    return niceDomainOf(spans, chart.yAxis, true);
  }
  return domainOf(chart);
}

function drawColumns(
  ctx: ChartSvgContext,
  chart: ResolvedChartSpec,
  frame: Frame,
  domain: ReturnType<typeof domainOf>,
  seriesIndices: readonly number[],
  labelType: ResolvedChartType,
): void {
  const style = chart.style;
  const band = (frame.right - frame.left) / Math.max(1, chart.categories.length);
  const geometry = barGeometry(chart, band, seriesIndices.length);
  const spans = geometry.stacked ? stackedSpans(chart) : null;
  const baseline = domain.min <= 0 && domain.max >= 0 ? 0 : domain.min;
  const position = chartLabelPosition(chart, labelType) ?? "outEnd";
  const fontSize = style.roles.label.size;
  const outline = style.series.stroke ? strokeAttrs(style.series.stroke) : {};
  seriesIndices.forEach((seriesIndex, slot) => {
    const series = chart.series[seriesIndex]!;
    series.values.forEach((value, categoryIndex) => {
      const span = spans ? spans[seriesIndex]![categoryIndex]! : { base: baseline, top: value };
      const yBase = valueToY(span.base, frame, domain);
      const yTip = valueToY(span.top, frame, domain);
      const top = Math.min(yBase, yTip);
      const height = Math.max(1, Math.abs(yBase - yTip));
      const clusterLeft = frame.left + band * categoryIndex + (band - geometry.clusterWidth) / 2;
      const x = clusterLeft + slot * geometry.step;
      const fill = fillAttrs(ctx, chartSeriesFill(chart, series), { x, y: top, width: geometry.barWidth, height });
      ctx.root.appendChild(svg("rect", {
        x,
        y: top,
        width: geometry.barWidth,
        height,
        ...fill,
        ...outline,
      }));
      const text = chartLabelText(chart, { value, category: chart.categories[categoryIndex], seriesName: series.name });
      if (!text) return;
      const positive = span.top >= span.base;
      const labelY =
        position === "center"
          ? top + height / 2 + fontSize * 0.35
          : position === "insideBase"
            ? (positive ? top + height - 4 : top + fontSize + 2)
            : position === "inEnd"
              ? (positive ? top + fontSize + 2 : top + height - 4)
              : positive
                ? top - 6
                : top + height + fontSize + 2;
      drawDataLabel(ctx, style, x + geometry.barWidth / 2, labelY, text);
    });
  });
}

function drawBars(
  ctx: ChartSvgContext,
  chart: ResolvedChartSpec,
  frame: Frame,
  domain: ReturnType<typeof domainOf>,
  seriesIndices: readonly number[],
  labelType: ResolvedChartType,
): void {
  const style = chart.style;
  const band = (frame.bottom - frame.top) / Math.max(1, chart.categories.length);
  const geometry = barGeometry(chart, band, seriesIndices.length);
  const spans = geometry.stacked ? stackedSpans(chart) : null;
  const baseline = domain.min <= 0 && domain.max >= 0 ? 0 : domain.min;
  const position = chartLabelPosition(chart, labelType) ?? "outEnd";
  const fontSize = style.roles.label.size;
  const outline = style.series.stroke ? strokeAttrs(style.series.stroke) : {};
  seriesIndices.forEach((seriesIndex, slot) => {
    const series = chart.series[seriesIndex]!;
    series.values.forEach((value, categoryIndex) => {
      const span = spans ? spans[seriesIndex]![categoryIndex]! : { base: baseline, top: value };
      const xBase = valueToX(span.base, frame, domain);
      const xTip = valueToX(span.top, frame, domain);
      const left = Math.min(xBase, xTip);
      const width = Math.max(1, Math.abs(xTip - xBase));
      const clusterTop = frame.bottom - band * (categoryIndex + 1) + (band - geometry.clusterWidth) / 2;
      const y = clusterTop + (seriesIndices.length - 1 - slot) * geometry.step;
      const fill = fillAttrs(ctx, chartSeriesFill(chart, series), { x: left, y, width, height: geometry.barWidth });
      ctx.root.appendChild(svg("rect", {
        x: left,
        y,
        width,
        height: geometry.barWidth,
        ...fill,
        ...outline,
      }));
      const text = chartLabelText(chart, { value, category: chart.categories[categoryIndex], seriesName: series.name });
      if (!text) return;
      const positive = span.top >= span.base;
      let lx: number;
      let anchor: "start" | "middle" | "end";
      if (position === "center") {
        lx = left + width / 2;
        anchor = "middle";
      } else if (position === "insideBase") {
        lx = positive ? left + 6 : left + width - 6;
        anchor = positive ? "start" : "end";
      } else if (position === "inEnd") {
        lx = positive ? left + width - 6 : left + 6;
        anchor = positive ? "end" : "start";
      } else if (positive) {
        lx = left + width + 6;
        anchor = "start";
      } else {
        lx = left - 6;
        anchor = "end";
      }
      drawDataLabel(ctx, style, lx, y + geometry.barWidth / 2 + fontSize * 0.34, text, anchor);
    });
  });
}

/* ---------------------------------- 渲染器 ---------------------------------- */

export function renderColumn(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext): void {
  const frame = cartesianFrame(chart, dim, ctx, 64, 32);
  const domain = valueDomainOf(chart);
  drawChartSurfaces(ctx, chart, dim, frame);
  drawCartesianAxes(ctx, frame, domain, chart, false);
  drawColumns(ctx, chart, frame, domain, chart.series.map((_, index) => index), "column");
}

export function renderBar(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext): void {
  const style = chart.style;
  const longest = Math.max(...chart.categories.map((category) => approximateTextWidth(category, style.roles.axis.size)), 30);
  const frame = cartesianFrame(chart, dim, ctx, Math.min(140, Math.max(54, longest + 22)), 36, true);
  const domain = valueDomainOf(chart);
  drawChartSurfaces(ctx, chart, dim, frame);
  drawCartesianAxes(ctx, frame, domain, chart, true);
  drawBars(ctx, chart, frame, domain, chart.series.map((_, index) => index), "bar");
}

export function renderLine(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext): void {
  const style = chart.style;
  const frame = cartesianFrame(chart, dim, ctx, 64, 32);
  const domain = domainOf(chart);
  drawChartSurfaces(ctx, chart, dim, frame);
  drawCartesianAxes(ctx, frame, domain, chart, false);
  const band = (frame.right - frame.left) / Math.max(1, chart.categories.length);
  const position = chartLabelPosition(chart, chart.type) ?? "t";
  const fontSize = style.roles.label.size;
  const isArea = chart.type === "area";
  const radius = markerRadius(style);
  chart.series.forEach((series) => {
    const points = series.values.map((value, index) => ({
      x: frame.left + band * (index + 0.5),
      y: valueToY(value, frame, domain),
      value,
      category: chart.categories[index],
    }));
    const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" ");
    const stroke = chartSeriesStroke(chart, series);
    if (isArea && points.length > 0) {
      const first = points[0]!;
      const last = points[points.length - 1]!;
      const area = `${line} L${last.x.toFixed(2)} ${frame.bottom.toFixed(2)} L${first.x.toFixed(2)} ${frame.bottom.toFixed(2)} Z`;
      const areaBox = pointsBox([...points.map((point) => [point.x, point.y] as const), [first.x, frame.bottom] as const, [last.x, frame.bottom] as const]);
      ctx.root.appendChild(svg("path", { d: area, ...fillAttrs(ctx, chartSeriesFill(chart, series, "tint"), areaBox) }));
    }
    ctx.root.appendChild(svg("path", {
      d: line,
      fill: "none",
      ...strokeAttrs(stroke, style.series.dasharray),
      "stroke-linecap": stroke.linecap ?? "round",
      "stroke-linejoin": stroke.linejoin ?? "round",
    }));
    points.forEach((point) => {
      if (!isArea) drawMarker(ctx, style, point.x, point.y, series.color);
      const text = chartLabelText(chart, { value: point.value, category: point.category, seriesName: series.name });
      if (!text) return;
      const offset = (!isArea && style.series.markerSymbol !== "none" ? radius : 2) + 5;
      drawDataLabel(ctx, style, point.x, position === "center" ? point.y + fontSize * 0.35 : point.y - offset, text);
    });
  });
}

export function renderCombo(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext): void {
  const style = chart.style;
  const frame = cartesianFrame(chart, dim, ctx, 64, 32);
  const domain = valueDomainOf(chart);
  drawChartSurfaces(ctx, chart, dim, frame);
  drawCartesianAxes(ctx, frame, domain, chart, false);
  const band = (frame.right - frame.left) / Math.max(1, chart.categories.length);
  const fontSize = style.roles.label.size;
  const marks = chart.series.map((series, index) => series.markType ?? (index === 0 ? "column" : "line"));
  const indicesOf = (mark: "column" | "line" | "area") => marks.map((item, index) => (item === mark ? index : -1)).filter((index) => index >= 0);
  const pointsOf = (seriesIndex: number) => {
    const series = chart.series[seriesIndex]!;
    return series.values.map((value, index) => ({
      x: frame.left + band * (index + 0.5),
      y: valueToY(value, frame, domain),
      value,
      category: chart.categories[index],
    }));
  };
  const pathOf = (points: ReturnType<typeof pointsOf>) =>
    points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" ");

  for (const seriesIndex of indicesOf("area")) {
    const series = chart.series[seriesIndex]!;
    const points = pointsOf(seriesIndex);
    if (!points.length) continue;
    const line = pathOf(points);
    const first = points[0]!;
    const last = points[points.length - 1]!;
    const comboAreaBox = pointsBox([...points.map((point) => [point.x, point.y] as const), [first.x, frame.bottom] as const, [last.x, frame.bottom] as const]);
    ctx.root.appendChild(svg("path", {
      d: `${line} L${last.x.toFixed(2)} ${frame.bottom.toFixed(2)} L${first.x.toFixed(2)} ${frame.bottom.toFixed(2)} Z`,
      ...fillAttrs(ctx, chartSeriesFill(chart, series, "tint"), comboAreaBox),
    }));
    ctx.root.appendChild(svg("path", { d: line, fill: "none", ...strokeAttrs(chartSeriesStroke(chart, series), style.series.dasharray), "stroke-linecap": "round", "stroke-linejoin": "round" }));
    const position = chartLabelPosition(chart, "area") ?? "center";
    points.forEach((point) => {
      const text = chartLabelText(chart, { value: point.value, category: point.category, seriesName: series.name });
      if (text) drawDataLabel(ctx, style, point.x, position === "center" ? point.y + fontSize * 0.35 : point.y - 8, text);
    });
  }

  const columnIndices = indicesOf("column");
  if (columnIndices.length > 0) drawColumns(ctx, chart, frame, domain, columnIndices, "column");

  const lineIndices = indicesOf("line");
  if (lineIndices.length > 0) {
    const position = chartLabelPosition(chart, "line") ?? "t";
    const radius = markerRadius(style);
    for (const seriesIndex of lineIndices) {
      const series = chart.series[seriesIndex]!;
      const points = pointsOf(seriesIndex);
      ctx.root.appendChild(svg("path", { d: pathOf(points), fill: "none", ...strokeAttrs(chartSeriesStroke(chart, series), style.series.dasharray), "stroke-linecap": "round", "stroke-linejoin": "round" }));
      points.forEach((point) => {
        drawMarker(ctx, style, point.x, point.y, series.color);
        const text = chartLabelText(chart, { value: point.value, category: point.category, seriesName: series.name });
        if (!text) return;
        const offset = (style.series.markerSymbol !== "none" ? radius : 2) + 5;
        drawDataLabel(ctx, style, point.x, position === "center" ? point.y + fontSize * 0.35 : point.y - offset, text);
      });
    }
  }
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

export function renderWaterfall(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext): void {
  const style = chart.style;
  const frame = cartesianFrame(chart, dim, ctx, 64, 32);
  const steps = waterfallSteps(chart);
  const domain = niceDomainOf([0, ...steps.flatMap((step) => [step.start, step.end])], chart.yAxis, true);
  drawChartSurfaces(ctx, chart, dim, frame);
  drawCartesianAxes(ctx, frame, domain, chart, false);
  const band = (frame.right - frame.left) / Math.max(1, chart.categories.length);
  const barWidth = Math.max(4, band / 1.55);
  const format = chartDataLabelFormat(chart);
  const fontSize = style.roles.label.size;
  steps.forEach((step, index) => {
    const cx = frame.left + band * (index + 0.5);
    const yStart = valueToY(step.start, frame, domain);
    const yEnd = valueToY(step.end, frame, domain);
    const top = Math.min(yStart, yEnd);
    const height = Math.max(1, Math.abs(yEnd - yStart));
    ctx.root.appendChild(svg("rect", { x: cx - barWidth / 2, y: top, width: barWidth, height, fill: step.color }));
    if (!chart.showDataLabels) return;
    const text = formatChartDataLabel(step.delta, format);
    const label = step.delta > 0 ? `+${text}` : text;
    const color = chartLabelColorForFill(step.color, style.labelColor);
    const y = step.delta >= 0 ? top - 6 : top + height + fontSize + 2;
    ctx.root.appendChild(roleText(style, "label", cx, y, label, { color }));
  });
}

export function renderCandlestick(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext): void {
  const style = chart.style;
  const frame = cartesianFrame(chart, dim, ctx, 64, 34);
  const values: number[] = [];
  chart.series.forEach((series) => {
    values.push(...series.values, ...(series.highValues ?? []), ...(series.lowValues ?? []), ...(series.openValues ?? []));
  });
  const domain = niceDomainOf(values, chart.yAxis, false);
  drawChartSurfaces(ctx, chart, dim, frame);
  drawCartesianAxes(ctx, frame, domain, chart, false);
  const band = (frame.right - frame.left) / Math.max(1, chart.categories.length);
  const bodyWidth = Math.max(3, Math.min(26, band * 0.46));
  chart.series.forEach((series) => {
    const hasOpen = Array.isArray(series.openValues);
    series.values.forEach((close, index) => {
      const cx = frame.left + band * (index + 0.5);
      const open = hasOpen ? series.openValues![index] : undefined;
      const high = series.highValues?.[index] ?? Math.max(close, open ?? close);
      const low = series.lowValues?.[index] ?? Math.min(close, open ?? close);
      const yHigh = valueToY(high, frame, domain);
      const yLow = valueToY(low, frame, domain);
      ctx.root.appendChild(svg("line", { x1: cx, y1: yHigh, x2: cx, y2: yLow, stroke: "#808080", "stroke-width": 1 }));
      if (hasOpen) {
        const isUp = close >= open!;
        const yTop = valueToY(Math.max(open!, close), frame, domain);
        const yBottom = valueToY(Math.min(open!, close), frame, domain);
        ctx.root.appendChild(svg("rect", {
          x: cx - bodyWidth / 2,
          y: yTop,
          width: bodyWidth,
          height: Math.max(1.2, yBottom - yTop),
          fill: isUp ? "#FFFFFF" : "#404040",
          stroke: "#666666",
          "stroke-width": 1,
        }));
      } else {
        const yClose = valueToY(close, frame, domain);
        ctx.root.appendChild(svg("line", { x1: cx - bodyWidth / 2, y1: yClose, x2: cx + bodyWidth / 2, y2: yClose, stroke: "#404040", "stroke-width": 2.2 }));
      }
      const text = chartLabelText(chart, { value: close, category: chart.categories[index], seriesName: series.name });
      if (text) drawDataLabel(ctx, style, cx, yHigh - 6, text);
    });
  });
}

export function renderXY(chart: ResolvedChartSpec, dim: Dim, ctx: ChartSvgContext, bubble: boolean): void {
  const style = chart.style;
  const frame = cartesianFrame(chart, dim, ctx, 64, 34);
  const xDomain = xDomainOf(chart);
  const yDomain = domainOf(chart);
  drawChartSurfaces(ctx, chart, dim, frame);
  drawXYAxes(ctx, frame, xDomain, yDomain, chart);
  const position = chartLabelPosition(chart, chart.type) ?? "t";
  const fontSize = style.roles.label.size;
  const plotShort = Math.max(1, Math.min(frame.right - frame.left, frame.bottom - frame.top));
  const areas = bubble ? bubbleAreaSizes(chart.series.map((series) => series.sizeValues)) : [];
  const maxRadius = Math.max(6, Math.min(plotShort * 0.11, 34));
  chart.series.forEach((series, seriesIndex) => {
    series.values.forEach((value, pointIndex) => {
      const x = valueToX(series.xValues?.[pointIndex] ?? pointIndex, frame, xDomain);
      const y = valueToY(value, frame, yDomain);
      const area = bubble ? areas[seriesIndex]?.[pointIndex] ?? 0 : 0;
      const radius = bubble ? (area > 0 ? maxRadius * Math.sqrt(area / 100) : 0) : markerRadius(style);
      if (bubble) {
        if (radius > 0) ctx.root.appendChild(svg("circle", { cx: x, cy: y, r: radius, fill: series.color }));
      } else {
        drawMarker(ctx, style, x, y, series.color);
      }
      const text = chartLabelText(chart, {
        value,
        category: chart.categories[pointIndex],
        seriesName: series.name,
        ...(bubble ? { bubbleSize: series.sizeValues?.[pointIndex] } : {}),
      });
      if (!text) return;
      const offset = (bubble ? radius : style.series.markerSymbol === "none" ? 2 : radius) + 5;
      drawDataLabel(ctx, style, x, position === "center" ? y + fontSize * 0.35 : y - offset, text);
    });
  });
}
