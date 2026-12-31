import type {
  ChartDataLabelPosition,
  ResolvedChartAxisStyle,
  ResolvedChartRole,
  ResolvedChartSeries,
  ResolvedChartSpec,
  ResolvedChartStyle,
  ResolvedChartSurface,
  ResolvedChartType,
  ResolvedPaint,
  ResolvedStroke,
} from "@faslide/ir";
import {
  chartDataLabelFormat,
  chartDataLabelText,
  formatChartTick,
  piePointColors,
  planChartDataLabels,
  type ChartDataLabelParts,
} from "@faslide/ir";

import { fontFamilyCss } from "./fonts";
import { paintToSvg, parseColor, shadowFilterDef, setAttrs, SVG_NS } from "./paint";

type Attrs = Record<string, string | number | null | undefined>;

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, text?: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K];
  setAttrs(el, attrs);
  if (text !== undefined) el.textContent = text;
  return el;
}

/* ------------------------------- SVG 画布上下文 ------------------------------- */

export interface ChartSvgContext {
  root: SVGSVGElement;
  defs: string[];
  seq: number;
}

export function createChartSvg(width: number, height: number, ariaLabel: string): ChartSvgContext {
  const root = svg("svg", {
    xmlns: SVG_NS,
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    class: "sf-chart-svg",
    role: "img",
    "aria-label": ariaLabel,
  });
  return { root, defs: [], seq: 0 };
}

export function finishChartSvg(ctx: ChartSvgContext): SVGSVGElement {
  if (ctx.defs.length > 0) {
    const defs = svg("defs");
    defs.innerHTML = ctx.defs.join("");
    ctx.root.insertBefore(defs, ctx.root.firstChild);
  }
  return ctx.root;
}

/** Isolate every chart text family (including per-role families) under the scene font namespace. */
export function isolateChartFonts(style: ResolvedChartStyle): ResolvedChartStyle {
  const role = (name: ResolvedChartRole) => ({ ...style.roles[name], fontFamily: fontFamilyCss(style.roles[name].fontFamily) });
  return {
    ...style,
    fontFamily: fontFamilyCss(style.fontFamily),
    titleFontFamily: fontFamilyCss(style.titleFontFamily),
    labelFontFamily: fontFamilyCss(style.labelFontFamily),
    axisFontFamily: fontFamilyCss(style.axisFontFamily),
    legendFontFamily: fontFamilyCss(style.legendFontFamily),
    roles: { title: role("title"), label: role("label"), axis: role("axis"), legend: role("legend") },
  };
}

/* --------------------------------- 文本角色 --------------------------------- */

export interface RoleTextOptions {
  anchor?: "start" | "middle" | "end";
  color?: string;
  size?: number;
  rotate?: number;
  baseline?: "middle";
}

const ROLE_COLOR: Record<ResolvedChartRole, "titleColor" | "labelColor" | "axisColor" | "legendColor"> = {
  title: "titleColor",
  label: "labelColor",
  axis: "axisColor",
  legend: "legendColor",
};

/** Chart text styled by its resolved role: family, size, colour, weight, italic, tracking and decorations. */
export function roleText(
  style: ResolvedChartStyle,
  roleName: ResolvedChartRole,
  x: number,
  y: number,
  content: string,
  options: RoleTextOptions = {},
): SVGTextElement {
  const role = style.roles[roleName];
  const decoration = [role.underline ? "underline" : "", role.strike ? "line-through" : ""].filter(Boolean).join(" ");
  return svg("text", {
    x,
    y,
    "text-anchor": options.anchor ?? "middle",
    "dominant-baseline": options.baseline,
    "font-family": role.fontFamily,
    "font-size": options.size ?? role.size,
    "font-weight": role.fontWeight >= 600 ? "bold" : undefined,
    "font-style": role.italic ? "italic" : undefined,
    "letter-spacing": role.tracking !== 0 ? role.tracking : undefined,
    "text-decoration": decoration || undefined,
    fill: options.color ?? style[ROLE_COLOR[roleName]],
    transform: options.rotate ? `rotate(${options.rotate} ${x} ${y})` : undefined,
  }, content);
}

/* --------------------------------- 填充与描边 -------------------------------- */

function hexCss(color: string): string {
  const c = parseColor(color);
  const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
  return `#${channel(c.r)}${channel(c.g)}${channel(c.b)}`;
}

export function fillAttrs(ctx: ChartSvgContext, paint: ResolvedPaint | null): Attrs {
  if (!paint) return { fill: "none" };
  const result = paintToSvg(paint, `p${++ctx.seq}`);
  if (result.defs) ctx.defs.push(result.defs);
  return { fill: result.fill, "fill-opacity": result.fillOpacity };
}

const DASH_PRESETS: Record<string, readonly number[]> = {
  dot: [1, 3],
  dash: [4, 3],
  lgDash: [8, 3],
  dashDot: [4, 3, 1, 3],
  lgDashDot: [8, 3, 1, 3],
  lgDashDotDot: [8, 3, 1, 3, 1, 3],
  sysDot: [1, 1],
  sysDash: [3, 1],
  sysDashDot: [3, 1, 1, 1],
  sysDashDotDot: [3, 1, 1, 1, 1, 1],
};

function dashArray(dasharray: string | undefined, dash: ResolvedStroke["dash"], width: number): string | undefined {
  if (dasharray !== undefined) {
    if (dasharray === "none" || dasharray === "solid") return undefined;
    const preset = DASH_PRESETS[dasharray];
    if (preset) return preset.map((part) => Math.max(0.5, part * width)).join(" ");
    return dasharray;
  }
  if (dash === "dash") return `${width * 4} ${width * 3}`;
  if (dash === "dot") return `${width} ${width * 2}`;
  return undefined;
}

export function strokeAttrs(stroke: ResolvedStroke | null | undefined, dasharray?: string): Attrs {
  if (!stroke) return { stroke: "none" };
  const c = parseColor(stroke.color);
  const opacity = Math.max(0, Math.min(1, c.a * (stroke.opacity ?? 1)));
  const width = Math.max(0.25, stroke.width);
  return {
    stroke: hexCss(stroke.color),
    "stroke-width": width,
    "stroke-linecap": stroke.linecap ?? "butt",
    "stroke-linejoin": stroke.linejoin ?? "miter",
    "stroke-opacity": opacity < 0.999 ? opacity : undefined,
    "stroke-dasharray": dashArray(dasharray, stroke.dash, width),
  };
}

/** Chart area / plot area rectangle (fill, stroke and shadow), skipped when the surface is empty. */
export function drawSurface(ctx: ChartSvgContext, surface: ResolvedChartSurface, x: number, y: number, width: number, height: number): void {
  if (!surface.fill && !surface.stroke && !surface.shadow) return;
  let filter: string | undefined;
  if (surface.shadow) {
    const shadow = shadowFilterDef(surface.shadow, `s${++ctx.seq}`);
    if (shadow.defs) ctx.defs.push(shadow.defs);
    filter = shadow.filter;
  }
  ctx.root.appendChild(svg("rect", {
    x,
    y,
    width,
    height,
    filter,
    ...fillAttrs(ctx, surface.fill),
    ...strokeAttrs(surface.stroke),
  }));
}

export function drawChartSurfaces(ctx: ChartSvgContext, chart: ResolvedChartSpec, dim: { w: number; h: number }, frame: Frame): void {
  drawSurface(ctx, chart.style.chartArea, 0, 0, dim.w, dim.h);
  drawSurface(ctx, chart.style.plotArea, frame.left, frame.top, frame.right - frame.left, frame.bottom - frame.top);
}

/* ---------------------------------- 图例 ---------------------------------- */

export interface LegendItem {
  label: string;
  color: string;
}

function swatchColor(chart: ResolvedChartSpec, series: ResolvedChartSeries): string {
  const fill = chart.style.series.fill;
  if (fill?.kind === "solid") return hexCss(fill.color);
  if (fill?.kind === "linearGradient" || fill?.kind === "radialGradient") return hexCss(fill.stops[0]?.color ?? series.color);
  if (fill?.kind === "pattern") return hexCss(fill.foreground);
  return series.color;
}

export function legendItems(chart: ResolvedChartSpec): LegendItem[] {
  if (chart.type === "pie" || chart.type === "doughnut") {
    const colors = piePointColors(chart, chart.categories.length);
    return chart.categories.map((label, index) => ({ label, color: colors[index] ?? chart.series[0]!.color }));
  }
  return chart.series.map((series) => ({ label: series.name, color: swatchColor(chart, series) }));
}

export function approximateTextWidth(text: string, size: number): number {
  let width = 0;
  for (const ch of text) width += /[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? size : size * 0.56;
  return width;
}

export function legendWidth(style: ResolvedChartStyle, items: readonly LegendItem[]): number {
  const size = style.roles.legend.size;
  const longest = Math.max(0, ...items.map((item) => approximateTextWidth(item.label, size)));
  return size * 0.72 + 6 + longest + 14;
}

function drawLegendSwatch(ctx: ChartSvgContext, x: number, y: number, size: number, color: string): void {
  ctx.root.appendChild(svg("rect", { x, y: y - size * 0.72, width: size * 0.72, height: size * 0.72, fill: color }));
}

export function drawLegendRow(ctx: ChartSvgContext, style: ResolvedChartStyle, items: readonly LegendItem[], centerX: number, y: number): void {
  const size = style.roles.legend.size;
  const widths = items.map((item) => size * 0.72 + 6 + approximateTextWidth(item.label, size));
  const gap = size * 1.6;
  const total = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, items.length - 1);
  let x = centerX - total / 2;
  items.forEach((item, index) => {
    drawLegendSwatch(ctx, x, y, size, item.color);
    ctx.root.appendChild(roleText(style, "legend", x + size * 0.72 + 6, y, item.label, { anchor: "start" }));
    x += widths[index]! + gap;
  });
}

export function drawLegendColumn(ctx: ChartSvgContext, style: ResolvedChartStyle, items: readonly LegendItem[], left: number, centerY: number): void {
  const size = style.roles.legend.size;
  const line = size * 2.05;
  const startY = centerY - (items.length * line) / 2 + size;
  items.forEach((item, index) => {
    const y = startY + index * line;
    drawLegendSwatch(ctx, left, y, size, item.color);
    ctx.root.appendChild(roleText(style, "legend", left + size * 1.15, y, item.label, { anchor: "start" }));
  });
}

/* ------------------------------ 标题 / 图例 / 画框 ------------------------------ */

export interface Frame {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function layoutChrome(
  chart: ResolvedChartSpec,
  dim: { w: number; h: number },
  ctx: ChartSvgContext,
  options: { left: number; right?: number; top?: number; bottomExtra?: number },
): Frame {
  const style = chart.style;
  let top = options.top ?? 12;
  let right = options.right ?? 14;
  let bottom = options.bottomExtra ?? 0;
  const items = legendItems(chart);
  const showLegend = chart.showLegend && items.length > 0;
  if (chart.title) {
    const titleY = top + style.roles.title.size;
    ctx.root.appendChild(roleText(style, "title", dim.w / 2, titleY, chart.title));
    top = titleY + style.roles.title.size * 0.85;
  }
  let legendRightX: number | undefined;
  if (showLegend) {
    const legendSize = style.roles.legend.size;
    if (chart.legendPosition === "top") {
      drawLegendRow(ctx, style, items, dim.w / 2, top + legendSize * 0.7);
      top += legendSize * 2.1;
    } else if (chart.legendPosition === "right") {
      const width = legendWidth(style, items);
      legendRightX = dim.w - width;
      right += width;
    } else {
      bottom += legendSize * 2.1;
      drawLegendRow(ctx, style, items, dim.w / 2, dim.h - 10 - legendSize * 0.55);
    }
  }
  const frame: Frame = { left: options.left, right: dim.w - right, top, bottom: dim.h - bottom };
  if (legendRightX !== undefined) drawLegendColumn(ctx, style, items, legendRightX, (frame.top + frame.bottom) / 2);
  return frame;
}

/** Reserve room for the optional value axis title when laying out a cartesian frame. */
export function valueAxisTitlePad(chart: ResolvedChartSpec): number {
  return chart.yAxis?.title ? chart.style.roles.axis.size * 2.2 : 0;
}

/* --------------------------------- 数值域 --------------------------------- */

interface Domain {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const exp = Math.floor(Math.log10(raw));
  const base = 10 ** exp;
  const fraction = raw / base;
  const candidates = [1, 2, 2.5, 4, 5, 10];
  const pick = candidates.find((c) => fraction <= c + 1e-9) ?? 10;
  return pick * base;
}

export function niceDomainOf(
  values: readonly number[],
  axis: { min?: number; max?: number } | undefined,
  includeZero: boolean,
): Domain {
  const finite = values.filter((value) => Number.isFinite(value));
  const dataMin = finite.length ? Math.min(...finite) : 0;
  const dataMax = finite.length ? Math.max(...finite) : 1;
  let lower = axis?.min ?? (includeZero ? Math.min(0, dataMin) : dataMin);
  let upper = axis?.max ?? (includeZero ? Math.max(0, dataMax) : dataMax);
  if (!(upper > lower)) {
    const pad = Math.abs(lower) > 0 ? Math.abs(lower) * 0.1 : 1;
    if (axis?.min == null) lower -= pad;
    if (axis?.max == null) upper += pad;
    if (!(upper > lower)) upper = lower + 1;
  }
  let step = niceStep((upper - lower) / 7);
  if (axis?.min == null) lower = Math.floor(lower / step) * step;
  if (axis?.max == null) upper = Math.ceil(upper / step) * step;
  if (!(upper > lower)) upper = lower + step;
  step = niceStep((upper - lower) / 7);
  const ticks: number[] = [];
  const start = Math.ceil(lower / step - 1e-9) * step;
  for (let v = start; v <= upper + step * 1e-7; v += step) {
    const rounded = Number(v.toPrecision(12));
    if (rounded >= lower - 1e-9) ticks.push(rounded);
  }
  if (!ticks.length) ticks.push(lower, upper);
  return { min: lower, max: upper, step, ticks };
}

export function domainOf(chart: ResolvedChartSpec): Domain {
  return niceDomainOf(chart.series.flatMap((series) => series.values), chart.yAxis, true);
}

export function xDomainOf(chart: ResolvedChartSpec): Domain {
  const values: number[] = [];
  chart.series.forEach((series) => {
    if (series.xValues?.length) values.push(...series.xValues);
    else series.values.forEach((_, index) => values.push(index));
  });
  return niceDomainOf(values, undefined, false);
}

export function valueToY(value: number, frame: Frame, domain: Domain): number {
  const t = (value - domain.min) / (domain.max - domain.min);
  return frame.bottom - Math.max(0, Math.min(1, t)) * (frame.bottom - frame.top);
}

export function valueToX(value: number, frame: Frame, domain: Domain): number {
  const t = (value - domain.min) / (domain.max - domain.min);
  return frame.left + Math.max(0, Math.min(1, t)) * (frame.right - frame.left);
}

/* --------------------------------- 坐标轴与网格 -------------------------------- */

function gridLine(ctx: ChartSvgContext, style: ResolvedChartStyle, x1: number, y1: number, x2: number, y2: number): void {
  ctx.root.appendChild(svg("line", {
    x1,
    y1,
    x2,
    y2,
    ...strokeAttrs({ color: style.gridColor, width: style.gridWidth, dash: "solid" }, style.gridDasharray),
  }));
}

function axisLine(ctx: ChartSvgContext, axis: ResolvedChartAxisStyle, x1: number, y1: number, x2: number, y2: number): void {
  if (!axis.visible || !axis.line) return;
  ctx.root.appendChild(svg("line", { x1, y1, x2, y2, ...strokeAttrs(axis.line) }));
}

function axisTicks(
  ctx: ChartSvgContext,
  style: ResolvedChartStyle,
  axis: ResolvedChartAxisStyle,
  marks: ReadonlyArray<{ x: number; y: number; dx: number; dy: number }>,
): void {
  if (!axis.visible || axis.ticks === "none") return;
  const color = axis.line?.color ?? style.axisColor;
  const width = axis.line?.width ?? 1;
  const direction = axis.ticks === "outside" ? 1 : -1;
  for (const mark of marks) {
    ctx.root.appendChild(svg("line", {
      x1: mark.x,
      y1: mark.y,
      x2: mark.x + mark.dx * 4 * direction,
      y2: mark.y + mark.dy * 4 * direction,
      stroke: hexCss(color),
      "stroke-width": width,
    }));
  }
}

function axisLabel(ctx: ChartSvgContext, style: ResolvedChartStyle, x: number, y: number, text: string, anchor: "start" | "middle" | "end" = "middle"): void {
  ctx.root.appendChild(roleText(style, "axis", x, y, text, { anchor }));
}

function valueAxisTitle(ctx: ChartSvgContext, chart: ResolvedChartSpec, frame: Frame, horizontal: boolean): void {
  const title = chart.yAxis?.title;
  if (!title || !chart.style.axes.value.visible) return;
  const style = chart.style;
  if (horizontal) {
    ctx.root.appendChild(roleText(style, "axis", (frame.left + frame.right) / 2, frame.bottom + style.roles.axis.size * 2.3 + 4, title));
  } else {
    ctx.root.appendChild(roleText(style, "axis", style.roles.axis.size + 4, (frame.top + frame.bottom) / 2, title, { rotate: -90 }));
  }
}

/** Category charts (column / line / area / combo / waterfall / candlestick / bar). */
export function drawCartesianAxes(
  ctx: ChartSvgContext,
  frame: Frame,
  domain: Domain,
  chart: ResolvedChartSpec,
  horizontal: boolean,
): void {
  const style = chart.style;
  const catAxis = style.axes.category;
  const valAxis = style.axes.value;
  const format = chart.yAxis?.numberFormat;
  const fraction = (value: number) => (value - domain.min) / (domain.max - domain.min);
  const band = (horizontal ? frame.bottom - frame.top : frame.right - frame.left) / Math.max(1, chart.categories.length);

  if (!horizontal) {
    const yAt = (value: number) => frame.bottom - fraction(value) * (frame.bottom - frame.top);
    if (valAxis.visible) {
      if (style.gridVisible) for (const tick of domain.ticks) gridLine(ctx, style, frame.left, yAt(tick), frame.right, yAt(tick));
      for (const tick of domain.ticks) axisLabel(ctx, style, frame.left - 9, yAt(tick) + style.roles.axis.size * 0.32, formatChartTick(tick, format, domain.step), "end");
      axisLine(ctx, valAxis, frame.left, frame.top, frame.left, frame.bottom);
      axisTicks(ctx, style, valAxis, domain.ticks.map((tick) => ({ x: frame.left, y: yAt(tick), dx: -1, dy: 0 })));
    }
    if (catAxis.visible) {
      chart.categories.forEach((category, index) => {
        axisLabel(ctx, style, frame.left + band * (index + 0.5), frame.bottom + style.roles.axis.size + 9, category);
      });
      axisLine(ctx, catAxis, frame.left, frame.bottom, frame.right, frame.bottom);
      axisTicks(ctx, style, catAxis, Array.from({ length: chart.categories.length + 1 }, (_, index) => ({ x: frame.left + band * index, y: frame.bottom, dx: 0, dy: 1 })));
    }
  } else {
    const xAt = (value: number) => frame.left + fraction(value) * (frame.right - frame.left);
    if (valAxis.visible) {
      if (style.gridVisible) for (const tick of domain.ticks) gridLine(ctx, style, xAt(tick), frame.top, xAt(tick), frame.bottom);
      for (const tick of domain.ticks) axisLabel(ctx, style, xAt(tick), frame.bottom + style.roles.axis.size + 10, formatChartTick(tick, format, domain.step));
      axisLine(ctx, valAxis, frame.left, frame.bottom, frame.right, frame.bottom);
      axisTicks(ctx, style, valAxis, domain.ticks.map((tick) => ({ x: xAt(tick), y: frame.bottom, dx: 0, dy: 1 })));
    }
    if (catAxis.visible) {
      chart.categories.forEach((category, index) => {
        axisLabel(ctx, style, frame.left - 9, frame.bottom - band * (index + 0.5) + style.roles.axis.size * 0.35, category, "end");
      });
      axisLine(ctx, catAxis, frame.left, frame.top, frame.left, frame.bottom);
      axisTicks(ctx, style, catAxis, Array.from({ length: chart.categories.length + 1 }, (_, index) => ({ x: frame.left, y: frame.bottom - band * index, dx: -1, dy: 0 })));
    }
  }
  valueAxisTitle(ctx, chart, frame, horizontal);
}

/** Scatter / bubble charts: both axes carry value scales (x uses the category axis role, y the value axis role). */
export function drawXYAxes(ctx: ChartSvgContext, frame: Frame, xDomain: Domain, yDomain: Domain, chart: ResolvedChartSpec): void {
  const style = chart.style;
  const xAxis = style.axes.category;
  const yAxis = style.axes.value;
  const format = chart.yAxis?.numberFormat;
  const xAt = (value: number) => valueToX(value, frame, xDomain);
  const yAt = (value: number) => valueToY(value, frame, yDomain);
  if (yAxis.visible) {
    if (style.gridVisible) for (const tick of yDomain.ticks) gridLine(ctx, style, frame.left, yAt(tick), frame.right, yAt(tick));
    for (const tick of yDomain.ticks) axisLabel(ctx, style, frame.left - 9, yAt(tick) + style.roles.axis.size * 0.32, formatChartTick(tick, format, yDomain.step), "end");
    axisLine(ctx, yAxis, frame.left, frame.top, frame.left, frame.bottom);
    axisTicks(ctx, style, yAxis, yDomain.ticks.map((tick) => ({ x: frame.left, y: yAt(tick), dx: -1, dy: 0 })));
  }
  if (xAxis.visible) {
    if (style.gridVisible) for (const tick of xDomain.ticks) gridLine(ctx, style, xAt(tick), frame.top, xAt(tick), frame.bottom);
    for (const tick of xDomain.ticks) axisLabel(ctx, style, xAt(tick), frame.bottom + style.roles.axis.size + 10, formatChartTick(tick, undefined, xDomain.step));
    axisLine(ctx, xAxis, frame.left, frame.bottom, frame.right, frame.bottom);
    axisTicks(ctx, style, xAxis, xDomain.ticks.map((tick) => ({ x: xAt(tick), y: frame.bottom, dx: 0, dy: 1 })));
  }
  valueAxisTitle(ctx, chart, frame, false);
}

/* -------------------------------- 数据标签与标记 ------------------------------- */

/** Planned data-label position for a chart family (or a combo series mark). */
export function chartLabelPosition(chart: ResolvedChartSpec, labelType: ResolvedChartType): ChartDataLabelPosition | undefined {
  return planChartDataLabels({
    type: labelType,
    series: chart.series,
    requestedPosition: chart.style.dataLabels.position,
  }).position;
}

/** Data-label text from the style's show* flags and number format; empty when labels are disabled. */
export function chartLabelText(chart: ResolvedChartSpec, parts: ChartDataLabelParts): string {
  if (!chart.showDataLabels) return "";
  return chartDataLabelText(chart.style.dataLabels, chartDataLabelFormat(chart), parts);
}

export function drawDataLabel(ctx: ChartSvgContext, style: ResolvedChartStyle, x: number, y: number, text: string, anchor: "start" | "middle" | "end" = "middle"): void {
  ctx.root.appendChild(roleText(style, "label", x, y, text, { anchor }));
}

export function markerRadius(style: ResolvedChartStyle): number {
  return Math.max(1.5, (style.series.markerSize * 2) / 3);
}

/** Series marker honouring markerSymbol and markerSize (points → pixels), with PowerPoint's white outline. */
export function drawMarker(ctx: ChartSvgContext, style: ResolvedChartStyle, x: number, y: number, color: string): void {
  const symbol = style.series.markerSymbol;
  if (symbol === "none") return;
  const r = markerRadius(style);
  const paint = { fill: color, stroke: "#ffffff", "stroke-width": 1 };
  if (symbol === "square") {
    ctx.root.appendChild(svg("rect", { x: x - r, y: y - r, width: r * 2, height: r * 2, ...paint }));
  } else if (symbol === "diamond") {
    ctx.root.appendChild(svg("polygon", { points: `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`, ...paint }));
  } else if (symbol === "triangle") {
    ctx.root.appendChild(svg("polygon", { points: `${x},${y - r} ${x + r * 0.95},${y + r * 0.8} ${x - r * 0.95},${y + r * 0.8}`, ...paint }));
  } else {
    ctx.root.appendChild(svg("circle", { cx: x, cy: y, r, ...paint }));
  }
}
