import type { ResolvedChartSpec } from "@faslide/ir";

import { renderBar, renderCandlestick, renderColumn, renderCombo, renderLine, renderWaterfall, renderXY } from "./chart-cartesian";
import { renderPie, renderRadar } from "./chart-radial";
import { createChartSvg, finishChartSvg, isolateChartFonts } from "./chart-shared";

/** Browser-native SVG projection of a resolved chart spec (read-only; layout already resolved upstream). */
export function renderChartSvg(chart: ResolvedChartSpec, width: number, height: number): SVGSVGElement {
  chart = { ...chart, style: isolateChartFonts(chart.style) };
  const ctx = createChartSvg(width, height, chart.title ? `${chart.type}: ${chart.title}` : `${chart.type} chart`);
  const dim = { w: width, h: height };
  if (chart.type === "column") renderColumn(chart, dim, ctx);
  else if (chart.type === "waterfall") renderWaterfall(chart, dim, ctx);
  else if (chart.type === "combo") renderCombo(chart, dim, ctx);
  else if (chart.type === "bar") renderBar(chart, dim, ctx);
  else if (chart.type === "line" || chart.type === "area") renderLine(chart, dim, ctx);
  else if (chart.type === "scatter" || chart.type === "bubble") renderXY(chart, dim, ctx, chart.type === "bubble");
  else if (chart.type === "radar") renderRadar(chart, dim, ctx);
  else if (chart.type === "candlestick") renderCandlestick(chart, dim, ctx);
  else renderPie(chart, dim, ctx);
  return finishChartSvg(ctx);
}
