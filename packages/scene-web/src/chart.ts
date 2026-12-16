import type { ResolvedChartSpec, ResolvedChartSeries } from "@faslide/core";
import { SVG_NS, parseColor, rgbHex, setAttrs, rgbaCss } from "./paint";

type Attrs = Record<string, string | number | null | undefined>;
interface ChartDim {
  w: number;
  h: number;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, text?: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K];
  setAttrs(el, attrs);
  if (text !== undefined) el.textContent = text;
  return el;
}

function fmtTick(value: number, format: ResolvedChartSpec["yAxis"] extends { numberFormat?: infer T } ? T : string | undefined, step: number): string {
  if (format === "percent") return `${Number((value * 100).toFixed(1))}%`;
  if (format === "integer") return String(Math.round(value));
  if (Math.abs(step) >= 1 && Math.abs(step - Math.round(step)) < 1e-8) return String(Math.round(value));
  const digits = Math.max(0, Math.min(4, Math.ceil(-Math.log10(Math.abs(step || 1))) + 1));
  return String(Number(value.toFixed(digits)));
}

function fmtData(value: number, format: ResolvedChartSpec["yAxis"] extends { numberFormat?: infer T } ? T : string | undefined): string {
  if (format === "percent") return `${Number((value * 100).toFixed(1))}%`;
  if (format === "integer") return String(Math.round(value));
  return String(Number(value.toFixed(2)));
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

interface Domain {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

function domainOf(chart: ResolvedChartSpec): Domain {
  const values = chart.series.flatMap((s) => s.values).filter((v) => Number.isFinite(v));
  const dataMin = values.length ? Math.min(...values) : 0;
  const dataMax = values.length ? Math.max(...values) : 1;
  const axis = chart.yAxis ?? {};
  let lower = axis.min ?? Math.min(0, dataMin);
  let upper = axis.max ?? Math.max(0, dataMax);
  if (!(upper > lower)) upper = lower + 1;
  let step = niceStep((upper - lower) / 7);
  if (axis.min == null) {
    lower = Math.floor(lower / step) * step;
  }
  if (axis.max == null) {
    upper = Math.ceil(upper / step) * step;
  }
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

function legendItems(chart: ResolvedChartSpec): Array<{ label: string; color: string }> {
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

function approximateTextWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) w += /[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? size : size * 0.56;
  return w;
}

interface Frame {
  left: number;
  right: number;
  top: number;
  bottom: number;
  legendY?: number;
  legendRight?: { x: number; y: number; line: number };
  titleY?: number;
  bottomLegendY?: number;
}

function layoutChrome(
  chart: ResolvedChartSpec,
  dim: ChartDim,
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
    root.appendChild(
      svg("text", {
        x: dim.w / 2,
        y: titleY,
        "text-anchor": "middle",
        "font-family": style.fontFamily,
        "font-size": style.titleSize,
        "font-weight": 600,
        fill: style.titleColor,
      }, chart.title),
    );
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
  if (showLegend && chart.legendPosition === "right") {
    drawLegend(root, items, 0, 0, style, legendRight);
  }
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

function drawLegend(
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

function drawCartesianAxes(
  root: SVGSVGElement,
  frame: Frame,
  domain: Domain,
  chart: ResolvedChartSpec,
  dim: ChartDim,
  horizontal: boolean,
): void {
  const style = chart.style;
  const format = chart.yAxis?.numberFormat;
  if (!horizontal) {
    for (const tick of domain.ticks) {
      const y = frame.bottom - ((tick - domain.min) / (domain.max - domain.min)) * (frame.bottom - frame.top);
      root.appendChild(svg("line", { x1: frame.left, y1: y, x2: frame.right, y2: y, stroke: style.gridColor, "stroke-width": 1 }));
      root.appendChild(
        svg("text", { x: frame.left - 9, y: y + style.axisSize * 0.32, "text-anchor": "end", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, fmtTick(tick, format, domain.step)),
      );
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
      root.appendChild(
        svg("text", { x, y: frame.bottom + style.axisSize + 10, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, fmtTick(tick, format, domain.step)),
      );
    }
    root.appendChild(svg("line", { x1: frame.left, y1: frame.bottom, x2: frame.right, y2: frame.bottom, stroke: style.axisColor, "stroke-width": 1 }));
    root.appendChild(svg("line", { x1: frame.left, y1: frame.top, x2: frame.left, y2: frame.bottom, stroke: style.axisColor, "stroke-width": 1 }));
    const band = (frame.bottom - frame.top) / chart.categories.length;
    // Horizontal bar charts place the first category at the bottom, matching PowerPoint ChartML.
    chart.categories.forEach((cat, i) => {
      const y = frame.bottom - band * (i + 0.5);
      root.appendChild(svg("text", { x: frame.left - 9, y: y + style.axisSize * 0.35, "text-anchor": "end", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, cat));
    });
  }
}

function valueToY(value: number, frame: Frame, domain: Domain): number {
  const t = (value - domain.min) / (domain.max - domain.min);
  return frame.bottom - Math.max(0, Math.min(1, t)) * (frame.bottom - frame.top);
}

function valueToX(value: number, frame: Frame, domain: Domain): number {
  const t = (value - domain.min) / (domain.max - domain.min);
  return frame.left + Math.max(0, Math.min(1, t)) * (frame.right - frame.left);
}

function niceDomainOf(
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

function xDomainOf(chart: ResolvedChartSpec): Domain {
  const values: number[] = [];
  chart.series.forEach((series) => {
    if (series.xValues?.length) values.push(...series.xValues);
    else series.values.forEach((_, index) => values.push(index));
  });
  return niceDomainOf(values, undefined, false);
}

function renderXY(chart: ResolvedChartSpec, dim: ChartDim, root: SVGSVGElement, bubble: boolean): void {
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
    root.appendChild(
      svg("text", { x: frame.left - 9, y: y + style.axisSize * 0.32, "text-anchor": "end", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, fmtTick(tick, format, yDomain.step)),
    );
  }
  for (const tick of xDomain.ticks) {
    const x = xAt(tick);
    root.appendChild(svg("line", { x1: x, y1: frame.top, x2: x, y2: frame.bottom, stroke: style.gridColor, "stroke-width": 1 }));
    root.appendChild(
      svg("text", { x, y: frame.bottom + style.axisSize + 10, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.axisSize, fill: style.labelColor }, fmtTick(tick, undefined, xDomain.step)),
    );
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
        root.appendChild(
          svg("circle", { cx: px, cy: py, r: radius, fill: series.color, "fill-opacity": "0.72", stroke: series.color, "stroke-width": 1.4 }),
        );
      }
      if (chart.showDataLabels) {
        const offset = bubble ? (maxSize > 0 && (series.sizeValues?.[index] ?? 0) > 0 ? maxRadius * Math.sqrt((series.sizeValues?.[index] ?? 0) / maxSize) : 1.4) + 7 : 11;
        root.appendChild(
          svg("text", { x: px, y: py - offset, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(value, format)),
        );
      }
    });
  });
}

function renderRadar(chart: ResolvedChartSpec, dim: ChartDim, root: SVGSVGElement): void {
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
    root.appendChild(
      svg("polygon", {
        points: polygonPoints(coords),
        fill: radarStyle === "filled" ? series.color : "none",
        ...(radarStyle === "filled" ? { "fill-opacity": "0.22" } : {}),
        stroke: series.color,
        "stroke-width": 2.2,
        "stroke-linejoin": "round",
      }),
    );
    if (radarStyle !== "standard") {
      coords.forEach(([x, y]) => root.appendChild(svg("circle", { cx: x, cy: y, r: 3.6, fill: series.color, stroke: "#ffffff", "stroke-width": 1.1 })));
    }
    if (chart.showDataLabels) {
      coords.forEach(([x, y], index) => {
        root.appendChild(
          svg("text", { x, y: y - 8, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(series.values[index]!, chart.yAxis?.numberFormat)),
        );
      });
    }
  });
}

function renderCandlestick(chart: ResolvedChartSpec, dim: ChartDim, root: SVGSVGElement): void {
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
        root.appendChild(
          svg("rect", {
            x: cx - bodyWidth / 2,
            y: yTop,
            width: bodyWidth,
            height: Math.max(1.2, yBottom - yTop),
            fill: isUp ? "#ffffff" : "#404040",
            stroke: "#666666",
            "stroke-width": 1,
          }),
        );
      } else {
        const yClose = valueToY(close, frame, domain);
        root.appendChild(svg("line", { x1: cx - bodyWidth / 2, y1: yClose, x2: cx + bodyWidth / 2, y2: yClose, stroke: "#404040", "stroke-width": 2.2 }));
      }
      if (chart.showDataLabels) {
        root.appendChild(
          svg("text", { x: cx, y: yHigh - 7, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(close, format)),
        );
      }
    });
  });
}

function renderColumn(chart: ResolvedChartSpec, dim: ChartDim, root: SVGSVGElement): void {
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
        root.appendChild(
          svg("text", { x: x + barW / 2, y: Math.min(yVal - 6, top - 6), "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(value, chart.yAxis?.numberFormat)),
        );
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

function renderWaterfall(chart: ResolvedChartSpec, dim: ChartDim, root: SVGSVGElement): void {
  const style = chart.style;
  const frame = layoutChrome(chart, dim, root, { left: 64, bottomExtra: style.axisSize + 32 });
  const steps = waterfallSteps(chart);
  const domain = niceDomainOf(
    [0, ...steps.flatMap((step) => [step.start, step.end])],
    chart.yAxis,
    true,
  );
  drawCartesianAxes(root, frame, domain, chart, dim, false);
  const band = (frame.right - frame.left) / Math.max(1, chart.categories.length);
  const barWidth = Math.max(4, band * 0.52);
  const format = chart.yAxis?.numberFormat;
  let previousEnd: number | undefined;
  steps.forEach((step, index) => {
    const cx = frame.left + band * (index + 0.5);
    const yStart = valueToY(step.start, frame, domain);
    const yEnd = valueToY(step.end, frame, domain);
    const top = Math.min(yStart, yEnd);
    const height = Math.max(1, Math.abs(yEnd - yStart));
    if (previousEnd !== undefined) {
      const yConnector = valueToY(previousEnd, frame, domain);
      root.appendChild(
        svg("line", {
          x1: cx - band,
          y1: yConnector,
          x2: cx,
          y2: yConnector,
          stroke: style.axisColor,
          "stroke-width": 1,
          "stroke-dasharray": "4 3",
        }),
      );
    }
    root.appendChild(svg("rect", { x: cx - barWidth / 2, y: top, width: barWidth, height, rx: Math.min(2.5, barWidth * 0.12), fill: step.color }));
    if (chart.showDataLabels) {
      const label = step.delta > 0 ? `+${fmtData(step.delta, format)}` : fmtData(step.delta, format);
      root.appendChild(
        svg("text", {
          x: cx,
          y: (step.delta >= 0 ? top : top + height) + (step.delta >= 0 ? -6 : style.labelSize + 2),
          "text-anchor": "middle",
          "font-family": style.fontFamily,
          "font-size": style.labelSize,
          fill: style.labelColor,
        }, label),
      );
    }
    previousEnd = step.end;
  });
}

function renderCombo(chart: ResolvedChartSpec, dim: ChartDim, root: SVGSVGElement): void {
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
    root.appendChild(
      svg("path", {
        d: `${d} L${lastX.toFixed(2)} ${frame.bottom.toFixed(2)} L${firstX.toFixed(2)} ${frame.bottom.toFixed(2)} Z`,
        fill: series.color,
        opacity: "0.2",
      }),
    );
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
        root.appendChild(
          svg("text", {
            x: x + barWidth / 2,
            y: Math.min(y - 6, top - 6),
            "text-anchor": "middle",
            "font-family": style.fontFamily,
            "font-size": style.labelSize,
            fill: style.labelColor,
          }, fmtData(value, chart.yAxis?.numberFormat)),
        );
      }
    });
  });
  for (const seriesIndex of lineIndices) {
    const series = chart.series[seriesIndex]!;
    root.appendChild(
      svg("path", {
        d: pathOf(seriesIndex),
        fill: "none",
        stroke: series.color,
        "stroke-width": 2.6,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      }),
    );
    series.values.forEach((value, index) => {
      const [x, y] = pointAt(value, index);
      root.appendChild(svg("circle", { cx: x, cy: y, r: 4.2, fill: series.color, stroke: "#ffffff", "stroke-width": 1.3 }));
      if (chart.showDataLabels) {
        root.appendChild(
          svg("text", {
            x,
            y: y - 11,
            "text-anchor": "middle",
            "font-family": style.fontFamily,
            "font-size": style.labelSize,
            fill: style.labelColor,
          }, fmtData(value, chart.yAxis?.numberFormat)),
        );
      }
    });
  }
}

function renderBar(chart: ResolvedChartSpec, dim: ChartDim, root: SVGSVGElement): void {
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
        root.appendChild(
          svg("text", { x: lx, y: y + barH / 2 + style.labelSize * 0.34, "text-anchor": value >= 0 ? "start" : "end", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(value, chart.yAxis?.numberFormat)),
        );
      }
    });
  });
}

function renderLine(chart: ResolvedChartSpec, dim: ChartDim, root: SVGSVGElement): void {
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
        root.appendChild(
          svg("text", { x: p.x, y: p.y - 11, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(p.value, chart.yAxis?.numberFormat)),
        );
      }
    }
  });
}

function renderPie(chart: ResolvedChartSpec, dim: ChartDim, root: SVGSVGElement): void {
  const style = chart.style;
  const items = legendItems(chart);
  const showLegend = chart.showLegend && items.length > 0;
  let top = 12;
  if (chart.title) {
    root.appendChild(
      svg("text", { x: dim.w / 2, y: top + style.titleSize, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.titleSize, "font-weight": 600, fill: style.titleColor }, chart.title),
    );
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
      root.appendChild(svg("text", { x: lx, y: ly, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.labelSize, fill: style.labelColor }, fmtData(raw, undefined)));
    }
    angle = end;
  });
}

/** Browser-native SVG projection of a resolved chart spec (read-only; layout already resolved upstream). */
export function renderChartSvg(chart: ResolvedChartSpec, width: number, height: number): SVGSVGElement {
  if (chart.representation === "schematic") {
    throw new Error(
      `[charts] ${chart.type} 是无原生 ChartML 的示意图：请通过 compileDeck 生成 Scene 原生形状组，不能直接调用 renderChartSvg`,
    );
  }
  const root = svg("svg", {
    xmlns: SVG_NS,
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    class: "sf-chart-svg",
    role: "img",
    "aria-label": chart.title ? `${chart.type}: ${chart.title}` : `${chart.type} chart`,
  });
  if (chart.type === "column") renderColumn(chart, { w: width, h: height }, root);
  else if (chart.type === "waterfall") renderWaterfall(chart, { w: width, h: height }, root);
  else if (chart.type === "combo") renderCombo(chart, { w: width, h: height }, root);
  else if (chart.type === "bar") renderBar(chart, { w: width, h: height }, root);
  else if (chart.type === "line" || chart.type === "area") renderLine(chart, { w: width, h: height }, root);
  else if (chart.type === "scatter" || chart.type === "bubble") renderXY(chart, { w: width, h: height }, root, chart.type === "bubble");
  else if (chart.type === "radar") renderRadar(chart, { w: width, h: height }, root);
  else if (chart.type === "candlestick") renderCandlestick(chart, { w: width, h: height }, root);
  else renderPie(chart, { w: width, h: height }, root);
  return root;
}
