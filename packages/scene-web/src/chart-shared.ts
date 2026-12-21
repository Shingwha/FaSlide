import type { ResolvedChartSpec } from "@faslide/core";
import { SVG_NS, parseColor, setAttrs } from "./paint";

export type Attrs = Record<string, string | number | null | undefined>;

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, text?: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K];
  setAttrs(el, attrs);
  if (text !== undefined) el.textContent = text;
  return el;
}

export function fmtTick(value: number, format: ResolvedChartSpec["yAxis"] extends { numberFormat?: infer T } ? T : string | undefined, step: number): string {
  if (format === "percent") return `${Number((value * 100).toFixed(1))}%`;
  if (format === "integer") return String(Math.round(value));
  if (Math.abs(step) >= 1 && Math.abs(step - Math.round(step)) < 1e-8) return String(Math.round(value));
  const digits = Math.max(0, Math.min(4, Math.ceil(-Math.log10(Math.abs(step || 1))) + 1));
  return String(Number(value.toFixed(digits)));
}

export function fmtData(value: number, format: ResolvedChartSpec["yAxis"] extends { numberFormat?: infer T } ? T : string | undefined): string {
  if (format === "percent") return `${Number((value * 100).toFixed(1))}%`;
  if (format === "integer") return String(Math.round(value));
  return String(Number(value.toFixed(2)));
}

export function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const exp = Math.floor(Math.log10(raw));
  const base = 10 ** exp;
  const fraction = raw / base;
  const candidates = [1, 2, 2.5, 4, 5, 10];
  const pick = candidates.find((c) => fraction <= c + 1e-9) ?? 10;
  return pick * base;
}

export interface Domain {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

export function domainOf(chart: ResolvedChartSpec): Domain {
  const values = chart.series.flatMap((s) => s.values).filter((v) => Number.isFinite(v));
  const dataMin = values.length ? Math.min(...values) : 0;
  const dataMax = values.length ? Math.max(...values) : 1;
  const axis = chart.yAxis ?? {};
  let lower = axis.min ?? Math.min(0, dataMin);
  let upper = axis.max ?? Math.max(0, dataMax);
  if (!(upper > lower)) upper = lower + 1;
  let step = niceStep((upper - lower) / 7);
  if (axis.min == null) lower = Math.floor(lower / step) * step;
  if (axis.max == null) upper = Math.ceil(upper / step) * step;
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

export function legendItems(chart: ResolvedChartSpec): Array<{ label: string; color: string }> {
  if (chart.type === "pie" || chart.type === "doughnut") {
    const colors = chart.sliceColors?.length ? chart.sliceColors : derivePieColors(chart);
    return chart.categories.map((label, i) => ({ label, color: colors[i % colors.length]! }));
  }
  return chart.series.map((s) => ({ label: s.name, color: s.color }));
}

function derivePieColors(chart: ResolvedChartSpec): string[] {
  const base = parseColor(chart.series[0]?.color ?? "#145ec7");
  const steps = [0, 0.2, -0.16, 0.4, -0.32, 0.6, -0.48, 0.78, -0.64];
  const mix = (ch: number, t: number) => Math.round(ch + ((t >= 0 ? 255 : 0) - ch) * Math.abs(t));
  return Array.from({ length: chart.categories.length }, (_, i) => {
    const t = steps[i % steps.length]!;
    const c = { r: mix(base.r, t), g: mix(base.g, t), b: mix(base.b, t) };
    const h = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0");
    return `#${h(c.r)}${h(c.g)}${h(c.b)}`;
  });
}

export function approximateTextWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) w += /[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? size : size * 0.56;
  return w;
}

export interface Frame {
  left: number;
  right: number;
  top: number;
  bottom: number;
  legendY?: number;
  legendRight?: { x: number; y: number; line: number };
  titleY?: number;
  bottomLegendY?: number;
}

export function layoutChrome(
  chart: ResolvedChartSpec,
  dim: { w: number; h: number },
  root: SVGSVGElement,
  options: { left: number; right?: number; top?: number; bottomExtra?: number },
): Frame {
  const style = chart.style;
  let top = options.top ?? 12;
  let bottom = options.bottomExtra ?? 0;
  let right = options.right ?? 14;
  const items = legendItems(chart);
  const showLegend = chart.showLegend && items.length > 0;
  let legendY: number | undefined;
  let bottomLegendY: number | undefined;
  let legendRight: Frame["legendRight"];
  if (chart.title) {
    const titleY = top + style.titleSize;
    root.appendChild(svg("text", {
      x: dim.w / 2,
      y: titleY,
      "text-anchor": "middle",
      "font-family": style.fontFamily,
      "font-size": style.titleSize,
      "font-weight": 600,
      fill: style.titleColor,
    }, chart.title));
    top = titleY + style.titleSize * 0.85;
  }
  if (showLegend) {
    if (chart.legendPosition === "top") {
      legendY = top + style.legendSize * 0.7;
      top += style.legendSize * 2.1;
    } else if (chart.legendPosition === "right") {
      right += 128;
      legendRight = { x: dim.w - 126, y: 0, line: style.legendSize * 2.05 };
    } else {
      bottom += style.legendSize * 2.1;
      bottomLegendY = dim.h - 10 - style.legendSize * 0.55;
      legendY = bottomLegendY;
    }
  }
  if (legendY !== undefined) drawLegend(root, items, dim.w / 2, legendY, style);
  if (showLegend && chart.legendPosition === "right") drawLegend(root, items, 0, 0, style, legendRight);
  const f: Frame = {
    left: options.left,
    right: dim.w - right,
    top,
    bottom: dim.h - bottom,
    legendY,
    bottomLegendY,
    legendRight,
  };
  if (legendRight) legendRight.y = (f.top + f.bottom) / 2 - (items.length * legendRight.line) / 2 + style.legendSize;
  return f;
}

export function drawLegend(
  root: SVGSVGElement,
  items: Array<{ label: string; color: string }>,
  centerX: number,
  y: number,
  style: ResolvedChartSpec["style"],
  right?: { x: number; y: number; line: number },
): void {
  const size = style.legendSize;
  if (right) {
    items.forEach((item, i) => {
      const yy = right.y + i * right.line;
      root.appendChild(svg("rect", { x: right.x, y: yy - size * 0.72, width: size * 0.72, height: size * 0.72, rx: 1.5, fill: item.color }));
      root.appendChild(svg("text", { x: right.x + size * 1.15, y: yy, "font-family": style.fontFamily, "font-size": size, fill: style.labelColor }, item.label));
    });
    return;
  }
  const widths = items.map((item) => size * 0.9 + 5 + approximateTextWidth(item.label, size));
  const gap = size * 1.6;
  const total = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, items.length - 1);
  let x = centerX - total / 2;
  items.forEach((item, i) => {
    root.appendChild(svg("rect", { x, y: y - size * 0.72, width: size * 0.72, height: size * 0.72, rx: 1.5, fill: item.color }));
    root.appendChild(svg("text", { x: x + size * 0.72 + 5, y, "font-family": style.fontFamily, "font-size": size, fill: style.labelColor }, item.label));
    x += widths[i]! + gap;
  });
}

export function drawCartesianAxes(
  root: SVGSVGElement,
  frame: Frame,
  domain: Domain,
  chart: ResolvedChartSpec,
  _dim: { w: number; h: number },
  horizontal: boolean,
): void {
  const style = chart.style;
  const format = chart.yAxis?.numberFormat;
  if (!horizontal) {
    for (const tick of domain.ticks) {
      const y = frame.bottom - ((tick - domain.min) / (domain.max - domain.min)) * (frame.bottom - frame.top);
      root.appendChild(svg("line", { x1: frame.left, y1: y, x2: frame.right, y2: y, stroke: style.gridColor, "stroke-width": 1 }));
      root.appendChild(svg("text", { x: frame.left - 9, y: y + style.axisSize * 0.32, "text-anchor": "end", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, fmtTick(tick, format, domain.step)));
    }
    root.appendChild(svg("line", { x1: frame.left, y1: frame.top, x2: frame.left, y2: frame.bottom, stroke: style.axisColor, "stroke-width": 1 }));
    root.appendChild(svg("line", { x1: frame.left, y1: frame.bottom, x2: frame.right, y2: frame.bottom, stroke: style.axisColor, "stroke-width": 1 }));
    const band = (frame.right - frame.left) / chart.categories.length;
    chart.categories.forEach((cat, i) => {
      const x = frame.left + band * (i + 0.5);
      root.appendChild(svg("text", { x, y: frame.bottom + style.axisSize + 9, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, cat));
    });
  } else {
    for (const tick of domain.ticks) {
      const x = frame.left + ((tick - domain.min) / (domain.max - domain.min)) * (frame.right - frame.left);
      root.appendChild(svg("line", { x1: x, y1: frame.top, x2: x, y2: frame.bottom, stroke: style.gridColor, "stroke-width": 1 }));
      root.appendChild(svg("text", { x, y: frame.bottom + style.axisSize + 10, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, fmtTick(tick, format, domain.step)));
    }
    root.appendChild(svg("line", { x1: frame.left, y1: frame.bottom, x2: frame.right, y2: frame.bottom, stroke: style.axisColor, "stroke-width": 1 }));
    root.appendChild(svg("line", { x1: frame.left, y1: frame.top, x2: frame.left, y2: frame.bottom, stroke: style.axisColor, "stroke-width": 1 }));
    const band = (frame.bottom - frame.top) / chart.categories.length;
    chart.categories.forEach((cat, i) => {
      const y = frame.bottom - band * (i + 0.5);
      root.appendChild(svg("text", { x: frame.left - 9, y: y + style.axisSize * 0.35, "text-anchor": "end", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, cat));
    });
  }
}

export function valueToY(value: number, frame: Frame, domain: Domain): number {
  const t = (value - domain.min) / (domain.max - domain.min);
  return frame.bottom - Math.max(0, Math.min(1, t)) * (frame.bottom - frame.top);
}

export function valueToX(value: number, frame: Frame, domain: Domain): number {
  const t = (value - domain.min) / (domain.max - domain.min);
  return frame.left + Math.max(0, Math.min(1, t)) * (frame.right - frame.left);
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

export function xDomainOf(chart: ResolvedChartSpec): Domain {
  const values: number[] = [];
  chart.series.forEach((series) => {
    if (series.xValues?.length) values.push(...series.xValues);
    else series.values.forEach((_, index) => values.push(index));
  });
  return niceDomainOf(values, undefined, false);
}
