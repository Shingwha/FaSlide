import type { StyleLocation } from "../context";
import type { ChartExSpecDef, ChartSeriesDef, ChartSpecDef, ChartYAxisDef } from "@faslide/ir";
import type { AuthorThemeContext } from "../theme";
import { enumValue, isFiniteNumber, isRecord, reportUnknown } from "./common";

const CLASSIC_TYPES = new Set([
  "column", "bar", "line", "area", "pie", "doughnut",
  "scatter", "bubble", "radar", "candlestick", "waterfall", "combo",
]);

function isHierarchy(type: unknown): boolean {
  return type === "treemap" || type === "sunburst";
}

export function chartSpecAllowedKeys(input: Record<string, any>): string[] {
  if (isHierarchy(input.type)) {
    return ["type", "nodes", "seriesName", "title", "style", "showLegend", "legendPosition", "showDataLabels", "labelContent", "maxDepth"];
  }
  const isXY = input.type === "scatter" || input.type === "bubble";
  const circular = input.type === "pie" || input.type === "doughnut";
  return ["type", "series", "title", "showLegend", "legendPosition", "showDataLabels", "style", "yAxis", "radarStyle", ...(isXY ? [] : ["categories"]), ...(circular ? ["pointColors"] : [])];
}

function normalizeSeriesColor(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): string | undefined {
  return ctx.resolveColor(value, where, "local", at);
}

function normalizeYAxis(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): ChartYAxisDef | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be an object.`, at, where, { received: value });
    return undefined;
  }
  reportUnknown(ctx, value, ["title", "min", "max", "numberFormat"], where, at);
  const out: ChartYAxisDef = {};
  if (value.title !== undefined) {
    if (typeof value.title === "string") out.title = value.title;
    else ctx.diag("VALUE_INVALID", `${where}.title must be a string.`, at, `${where}.title`, { received: value.title });
  }
  for (const key of ["min", "max"] as const) {
    if (value[key] === undefined) continue;
    if (isFiniteNumber(value[key])) out[key] = value[key];
    else ctx.diag("VALUE_INVALID", `${where}.${key} must be a finite number.`, at, `${where}.${key}`, { received: value[key] });
  }
  if (value.numberFormat !== undefined) {
    const format = enumValue(ctx, value.numberFormat, new Set(["number", "percent", "integer"]), `${where}.numberFormat`, at);
    if (format) out.numberFormat = format as ChartYAxisDef["numberFormat"];
  }
  return out;
}

export function normalizeChartSpec(ctx: AuthorThemeContext, input: Record<string, any>, where: string, at?: StyleLocation): ChartSpecDef | ChartExSpecDef | undefined {
  if (typeof input.type !== "string") {
    ctx.diag("CHART_INVALID_DATA", `${where}.type is required.`, at, `${where}.type`, { received: input.type, expected: [...CLASSIC_TYPES, "treemap", "sunburst"].join(" | ") });
    return undefined;
  }
  if (isHierarchy(input.type)) {
    if (!Array.isArray(input.nodes)) {
      ctx.diag("CHART_INVALID_DATA", `${where}.nodes must be an array.`, at, `${where}.nodes`, { received: input.nodes });
      return undefined;
    }
    let counter = 0;
    const normalizeHierarchyNode = (node: unknown, nodeWhere: string): ChartExSpecDef["nodes"][number] | undefined => {
      if (!isRecord(node)) {
        ctx.diag("CHART_INVALID_DATA", `${nodeWhere} must be an object.`, at, nodeWhere, { received: node });
        return undefined;
      }
      reportUnknown(ctx, node, ["id", "name", "value", "color", "children"], nodeWhere, at);
      const id = typeof node.id === "string" && node.id ? node.id : `node-${counter++}`;
      if (typeof node.name !== "string") {
        ctx.diag("CHART_INVALID_DATA", `${nodeWhere}.name must be a string.`, at, `${nodeWhere}.name`, { received: node.name });
        return undefined;
      }
      if (node.value !== undefined && !isFiniteNumber(node.value)) {
        ctx.diag("CHART_INVALID_DATA", `${nodeWhere}.value must be a finite number.`, at, `${nodeWhere}.value`, { received: node.value });
      }
      const color = node.color === undefined ? undefined : normalizeSeriesColor(ctx, node.color, `${nodeWhere}.color`, at);
      return {
        id,
        name: node.name,
        ...(node.value !== undefined && isFiniteNumber(node.value) ? { value: node.value } : {}),
        ...(color ? { color } : {}),
        ...(Array.isArray(node.children) ? { children: node.children.map((child: unknown, index: number) => normalizeHierarchyNode(child, `${nodeWhere}.children[${index}]`)).filter((child): child is ChartExSpecDef["nodes"][number] => child !== undefined) } : {}),
      };
    };
    const nodes = input.nodes.map((node: unknown, index: number) => normalizeHierarchyNode(node, `${where}.nodes[${index}]`)).filter((node): node is ChartExSpecDef["nodes"][number] => node !== undefined);
    return {
      type: input.type as "treemap" | "sunburst",
      ...(typeof input.seriesName === "string" ? { name: input.seriesName } : {}),
      nodes,
      ...(typeof input.title === "string" ? { title: input.title } : {}),
      ...(typeof input.showLegend === "boolean" ? { showLegend: input.showLegend } : {}),
      ...(typeof input.legendPosition === "string" ? { legendPosition: input.legendPosition as ChartExSpecDef["legendPosition"] } : {}),
      ...(typeof input.showDataLabels === "boolean" ? { showDataLabels: input.showDataLabels } : {}),
      ...(typeof input.labelContent === "string" ? { labelContent: input.labelContent as ChartExSpecDef["labelContent"] } : {}),
      ...(typeof input.maxDepth === "number" ? { maxDepth: input.maxDepth } : {}),
    };
  }

  const isXY = input.type === "scatter" || input.type === "bubble";
  const circular = input.type === "pie" || input.type === "doughnut";
  for (const key of ["showLegend", "showDataLabels"] as const) {
    if (input[key] !== undefined && typeof input[key] !== "boolean") {
      ctx.diag("VALUE_INVALID", `${where}.${key} must be a boolean.`, at, `${where}.${key}`, { received: input[key], expected: "boolean" });
    }
  }
  if (input.legendPosition !== undefined) {
    enumValue(ctx, input.legendPosition, new Set(["top", "bottom", "right"]), `${where}.legendPosition`, at);
  }
  if (input.title !== undefined && typeof input.title !== "string") {
    ctx.diag("VALUE_INVALID", `${where}.title must be a string.`, at, `${where}.title`, { received: input.title });
  }
  if (input.radarStyle !== undefined) {
    enumValue(ctx, input.radarStyle, new Set(["standard", "marker", "filled"]), `${where}.radarStyle`, at);
  }
  if (!Array.isArray(input.series)) {
    ctx.diag("CHART_INVALID_DATA", `${where}.series must be an array.`, at, `${where}.series`, { received: input.series });
    return undefined;
  }
  const categories = isXY ? [] : Array.isArray(input.categories) ? input.categories.map(String) : [];
  const pointColors = circular && Array.isArray(input.pointColors)
    ? input.pointColors.map((color: unknown, index: number) => normalizeSeriesColor(ctx, color, `${where}.pointColors[${index}]`, at)).filter((color: string | undefined): color is string => color !== undefined)
    : undefined;
  const series = input.series.map((item: unknown, index: number) => {
    const itemWhere = `${where}.series[${index}]`;
    if (!isRecord(item)) {
      ctx.diag("CHART_INVALID_DATA", `${itemWhere} must be an object.`, at, itemWhere, { received: item });
      return undefined;
    }
    reportUnknown(ctx, item, ["name", "values", "color", "type", "xValues", "sizeValues", "openValues", "highValues", "lowValues"], itemWhere, at);
    if (typeof item.name !== "string" || !Array.isArray(item.values)) {
      ctx.diag("CHART_INVALID_DATA", `${itemWhere} requires a name and values array.`, at, itemWhere, { received: item });
      return undefined;
    }
    const color = item.color === undefined ? undefined : normalizeSeriesColor(ctx, item.color, `${itemWhere}.color`, at);
    return {
      name: item.name,
      values: item.values,
      ...(color ? { color } : {}),
      ...(item.type !== undefined ? { type: item.type } : {}),
      ...(Array.isArray(item.xValues) ? { xValues: item.xValues } : {}),
      ...(Array.isArray(item.sizeValues) ? { sizeValues: item.sizeValues } : {}),
      ...(Array.isArray(item.openValues) ? { openValues: item.openValues } : {}),
      ...(Array.isArray(item.highValues) ? { highValues: item.highValues } : {}),
      ...(Array.isArray(item.lowValues) ? { lowValues: item.lowValues } : {}),
    };
  }).filter(Boolean) as ChartSeriesDef[];
  const yAxis = normalizeYAxis(ctx, input.yAxis, `${where}.yAxis`, at);
  return {
    type: input.type,
    ...(isXY ? {} : { categories }),
    ...(pointColors ? { pointColors } : {}),
    series,
    ...(typeof input.title === "string" ? { title: input.title } : {}),
    ...(typeof input.showLegend === "boolean" ? { showLegend: input.showLegend } : {}),
    ...(typeof input.legendPosition === "string" ? { legendPosition: input.legendPosition as "top" | "bottom" | "right" } : {}),
    ...(typeof input.showDataLabels === "boolean" ? { showDataLabels: input.showDataLabels } : {}),
    ...(yAxis ? { yAxis } : {}),
    ...(typeof input.radarStyle === "string" ? { radarStyle: input.radarStyle as "standard" | "marker" | "filled" } : {}),
  } as ChartSpecDef;
}
