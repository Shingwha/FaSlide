import type { ResolvedChartSpec } from "@faslide/ir";

import { fontFamilyCss } from "./fonts";
import {
  renderBar,
  renderColumn,
  renderCombo,
  renderCandlestick,
  renderLine,
  renderWaterfall,
  renderXY,
} from "./chart-cartesian";
import { renderPie, renderRadar } from "./chart-radial";
import { svg } from "./chart-shared";
import { SVG_NS } from "./paint";

/** Browser-native SVG projection of a resolved chart spec (read-only; layout already resolved upstream). */
export function renderChartSvg(chart: ResolvedChartSpec, width: number, height: number): SVGSVGElement {
  chart = { ...chart, style: { ...chart.style, fontFamily: fontFamilyCss(chart.style.fontFamily) } };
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
