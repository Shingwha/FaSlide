import type { ResolvedChartSpec } from "@faslide/core";
import { buildChartXml } from "./chartml";
import { bubbleAreaSizes, extendedColumnLayout } from "./internal";
import { buildWorkbookBytes, type WorkbookColumn } from "./workbook";
import { CHART_CONTENT_TYPE, PACKAGE_REL_TYPE, PKG_RELS_NS, XML_DECL, escAttr } from "./xml";

/** buildChartParts 的选项：chartId 决定部件/工作簿文件名；language 写入 c:lang 与文本运行语言。 */
export interface ChartPartOptions {
  chartId: number;
  language?: string;
}

/** 一张经典原生图表所需的全部独立部件（由宿主 writer 写入 ppt/charts、ppt/embeddings 与 rels）。 */
export interface ChartParts {
  /** 完整 ChartML 文档（放 ppt/charts/chartN.xml）。 */
  chartXml: string;
  /** chartN.xml.rels：rId1 -> ../embeddings/<workbookName>。 */
  relsXml: string;
  /** 最小但完整可读的 .xlsx（ZIP）字节；固定时间戳，确定性。 */
  workbook: Uint8Array;
  /** 如 Microsoft_Excel_Worksheet1.xlsx（工作簿在 ppt/embeddings/ 下的文件名）。 */
  workbookName: string;
  /** 图表部件内容类型（宿主写入 [Content_Types].xml 的 Override）。 */
  contentType: "application/vnd.openxmlformats-officedocument.drawingml.chart+xml";
}

/** 扩展经典图表的工作簿列布局；旧四类返回 undefined 以沿用 categories + series 默认布局。 */
function extendedWorkbookColumns(chart: ResolvedChartSpec): WorkbookColumn[] | undefined {
  if (chart.type === "waterfall") {
    const steps = chart.waterfall ?? [];
    const series = chart.series[0]!;
    return [
      { header: "Category", kind: "string", values: chart.categories },
      { header: "Base", kind: "number", values: steps.map((step) => step.base) },
      { header: series.name, kind: "number", values: series.values },
      { header: "Height", kind: "number", values: steps.map((step) => step.height) },
    ];
  }
  if (chart.type === "scatter" || chart.type === "bubble") {
    const layout = extendedColumnLayout(chart)!;
    const columns: WorkbookColumn[] = [{ header: "Category", kind: "string", values: chart.categories }];
    const areas = chart.type === "bubble" ? bubbleAreaSizes(chart.series.map((series) => series.sizeValues)) : [];
    chart.series.forEach((series, index) => {
      const { x, y, size } = layout[index]!;
      columns[x!] = { header: `${series.name} X`, kind: "number", values: series.xValues ?? [] };
      columns[y!] = { header: series.name, kind: "number", values: series.values };
      if (chart.type === "bubble") {
        columns[size!] = { header: `${series.name} Size`, kind: "number", values: areas[index] ?? [] };
      }
    });
    return columns.filter((column): column is WorkbookColumn => column !== undefined);
  }
  if (chart.type === "candlestick") {
    const layout = extendedColumnLayout(chart)!;
    const columns: WorkbookColumn[] = [{ header: "Category", kind: "string", values: chart.categories }];
    const prefix = chart.series.length > 1;
    const header = (seriesName: string, channel: string) => (prefix ? `${seriesName} ${channel}` : channel);
    chart.series.forEach((series, index) => {
      const cols = layout[index]!;
      if (cols.open !== undefined) columns[cols.open] = { header: header(series.name, "Open"), kind: "number", values: series.openValues ?? [] };
      columns[cols.high!] = { header: header(series.name, "High"), kind: "number", values: series.highValues ?? [] };
      columns[cols.low!] = { header: header(series.name, "Low"), kind: "number", values: series.lowValues ?? [] };
      columns[cols.close!] = { header: header(series.name, "Close"), kind: "number", values: series.values };
    });
    return columns.filter((column): column is WorkbookColumn => column !== undefined);
  }
  return undefined;
}

/**
 * 为一张已解析图表生成完整原生部件：ChartML + 关系 + 内嵌 xlsx。纯函数、确定性、无 I/O。
 * @throws chartId 非正整数，或 chart 结构不满足写出前置条件时抛错（正常由 resolveChartSpec 预检拦截）。
 */
export function buildChartParts(chart: ResolvedChartSpec, options: ChartPartOptions): ChartParts {
  if (!options || typeof options !== "object") throw new Error("[charts] buildChartParts 缺少 options");
  const chartId = options.chartId;
  if (!Number.isInteger(chartId) || chartId < 1) {
    throw new RangeError(`[charts] chartId 必须是正整数，收到 ${String(chartId)}`);
  }
  const language = typeof options.language === "string" && options.language.trim().length > 0 ? options.language : "zh-CN";
  const workbookName = `Microsoft_Excel_Worksheet${chartId}.xlsx`;

  const chartXml = buildChartXml(chart, language);
  const relsXml =
    XML_DECL +
    `<Relationships xmlns="${PKG_RELS_NS}">` +
    `<Relationship Id="rId1" Type="${escAttr(PACKAGE_REL_TYPE)}" Target="../embeddings/${escAttr(workbookName)}"/>` +
    `</Relationships>`;

  const columns = extendedWorkbookColumns(chart);
  const workbook = buildWorkbookBytes(
    columns
      ? { columns }
      : {
          categories: chart.categories,
          series: chart.series.map((series) => ({ name: series.name, values: series.values })),
        },
    chart.style?.fontFamily ?? "Calibri",
  );

  return {
    chartXml,
    relsXml,
    workbook,
    workbookName,
    contentType: CHART_CONTENT_TYPE,
  };
}
