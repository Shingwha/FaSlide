/**
 * FaSlide 原生图表模块（纯函数、确定性，随 compiler 分发）。
 *
 * 公共出口：
 * - resolveChartSpec：ChartSpecDef + Theme + scheme → ResolvedChartSpec（四类：column/bar/line/pie）；
 * - buildChartParts：ResolvedChartSpec → 完整 ChartML + rels + 最小有效内嵌 xlsx；
 * - chartFrameXml：SceneChartNode → 幻灯片内的 p:graphicFrame 片段。
 */
export { resolveChartSpec, type ChartResolveResult } from "./resolve";
export { buildChartParts, type ChartPartOptions, type ChartParts } from "./parts";
export { chartFrameXml, type ChartFrameOptions } from "./frame";
