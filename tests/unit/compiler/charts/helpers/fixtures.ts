import type { ChartSpecDef, ResolvedChartSpec, SceneChartNode } from "@faslide/core";
import { atelierTheme } from "@faslide/core";
import { buildChartParts, resolveChartSpec } from "../../../../../packages/compiler/src/charts/index";

export { atelierTheme };

/** 两系列四分类的合法基础 spec；测试按需覆盖。 */
export function baseSpec(overrides: Partial<ChartSpecDef> = {}): ChartSpecDef {
  return {
    type: "column",
    categories: ["Q1", "Q2", "Q3", "Q4"],
    series: [
      { name: "Revenue", values: [12.5, 18, 9.25, 22] },
      { name: "Cost", values: [8, 11.5, 7, 13] },
    ],
    ...overrides,
  };
}

export function samplePie(overrides: Partial<ChartSpecDef> = {}): ChartSpecDef {
  return {
    type: "pie",
    categories: ["Direct", "Partner", "Online", "Retail"],
    series: [{ name: "Share", values: [42, 23, 19, 16] }],
    ...overrides,
  };
}

/** 结构化克隆的 atelier 主题，避免个别测试的改动影响其它测试与共享预设。 */
export function themeClone(): typeof atelierTheme {
  return structuredClone(atelierTheme);
}

export function sceneChart(overrides: Partial<SceneChartNode> = {}, chartOverrides: Partial<ResolvedChartSpec> = {}): SceneChartNode {
  const chart: ResolvedChartSpec = {
    type: "column",
    categories: ["Q1", "Q2", "Q3"],
    series: [
      { name: "Revenue", values: [10, 20, 30], color: "#2b6b78" },
      { name: "Cost", values: [4, 8, 12], color: "#b56a28" },
    ],
    title: "Revenue vs Cost",
    showLegend: true,
    legendPosition: "bottom",
    showDataLabels: false,
    style: {
      fontStack: "sans",
      fontFamily: "LXGW Neo XiHei",
      titleSize: 20,
      labelSize: 13,
      axisSize: 12,
      legendSize: 13,
      titleColor: "#1b2726",
      labelColor: "#455552",
      axisColor: "#5c6a65",
      gridColor: "#ddd2bf",
    },
    ...chartOverrides,
  };
  return {
    id: "chart-revenue",
    kind: "chart",
    frame: { x: 64, y: 120, width: 640.5, height: 360 },
    layer: "content",
    opacity: 1,
    chart,
    ...overrides,
  };
}

/** 解析 + 生成一套部件的小工具。 */
export function buildFor(spec: ChartSpecDef, chartId = 1, language?: string): ReturnType<typeof buildChartParts> {
  const result = resolveChartSpec(spec, atelierTheme, "paper");
  if (!result.chart) throw new Error(`测试夹具解析失败：${result.diagnostics.map((item) => item.message).join("; ")}`);
  return buildChartParts(result.chart, { chartId, ...(language ? { language } : {}) });
}
