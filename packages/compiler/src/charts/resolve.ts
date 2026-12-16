import type {
  ChartSpecDef,
  ChartYAxisDef,
  Diagnostic,
  ResolvedChartSeries,
  ResolvedChartSpec,
  ResolvedChartStyle,
  ResolvedChartType,
  ResolvedLegendPosition,
  Theme,
} from "@faslide/core";
import { diagnostic } from "@faslide/core";
import { getColorRole, isHexColor, normalizeHex } from "@faslide/core";
import { PIE_PALETTE_META, type ChartWithPieMeta, type PiePaletteMeta } from "./internal";

/** resolveChartSpec 的返回结构：任何 error 都应被视为不可导出；字体退回时 chart 仍可用于诊断/检视。 */
export interface ChartResolveResult {
  chart: ResolvedChartSpec | null;
  diagnostics: Diagnostic[];
}

const SUPPORTED_TYPES: ReadonlySet<string> = new Set<ResolvedChartType>([
  "column",
  "bar",
  "line",
  "area",
  "pie",
  "doughnut",
  "scatter",
  "bubble",
  "radar",
  "candlestick",
  "waterfall",
  "combo",
  "heatmap",
  "treemap",
  "sunburst",
  "sankey",
]);
const isCircularType = (type: ResolvedChartType): boolean => type === "pie" || type === "doughnut";
const isXYType = (type: ResolvedChartType): boolean => type === "scatter" || type === "bubble";
const isSchematicType = (type: ResolvedChartType): boolean =>
  type === "heatmap" || type === "treemap" || type === "sunburst" || type === "sankey";
const isAxislessType = (type: ResolvedChartType): boolean => isCircularType(type) || isSchematicType(type);
/** 旧版存在但本轮仍未交付、需要明确拒绝的类型（绝不静默近似）。 */
const KNOWN_UNSUPPORTED_TYPES: ReadonlySet<string> = new Set(["line3D", "funnel", "map", "stock3D"]);
const RADAR_STYLES: ReadonlySet<string> = new Set(["standard", "marker", "filled"]);
const COMBO_MARKS: ReadonlySet<string> = new Set(["column", "line", "area"]);
const COMBO_AXES: ReadonlySet<string> = new Set(["primary", "secondary"]);
const LEGEND_POSITIONS: ReadonlySet<string> = new Set<ResolvedLegendPosition>(["top", "bottom", "right"]);
const NUMBER_FORMATS: ReadonlySet<string> = new Set(["number", "percent", "integer"]);

function error(code: string, message: string, details?: Record<string, unknown>): Diagnostic {
  return diagnostic("error", code, message, details ? { details } : {});
}

/**
 * 把 SDK 的作者态 ChartSpecDef 解析为主题绑定后的 ResolvedChartSpec（纯函数、确定性、不写全局状态）。
 *
 * 错误策略：
 * - 配色方案缺失、类型不支持、数据非法、系列/样式颜色角色不存在 → 对应 error 诊断并返回 chart:null；
 * - 图表字体栈/face 缺失 → error 诊断 `THEME_UNKNOWN_FONT`，退回主题中任一可用 face（若主题完全没有 face 则 chart:null）。
 */
export function resolveChartSpec(spec: ChartSpecDef, theme: Theme, schemeName: string): ChartResolveResult {
  const diagnostics: Diagnostic[] = [];
  const fail = (item: Diagnostic): ChartResolveResult => {
    diagnostics.push(item);
    return { chart: null, diagnostics };
  };

  if (!theme || typeof theme !== "object" || !theme.colors || !Object.prototype.hasOwnProperty.call(theme.colors, schemeName)) {
    return fail(
      error("THEME_UNKNOWN_SCHEME", `配色方案不存在：${String(schemeName)}`, { scheme: schemeName, theme: theme?.name }),
    );
  }
  const scheme = theme.colors[schemeName]!;

  if (!spec || typeof spec !== "object") {
    return fail(error("CHART_INVALID_DATA", "图表 spec 必须是对象", { field: "spec" }));
  }

  const rawType = (spec as { type?: unknown }).type;
  if (typeof rawType !== "string" || !SUPPORTED_TYPES.has(rawType)) {
    const known = typeof rawType === "string" && KNOWN_UNSUPPORTED_TYPES.has(rawType);
    return fail(
      error(
        "CHART_UNSUPPORTED_TYPE",
        `不支持的图表类型：${String(rawType)}（${known ? "尚未实现，未纳入本轮验证支持范围" : "收到未知类型"}）`,
        { type: rawType },
      ),
    );
  }
  const type = rawType as ResolvedChartType;

  /* ------------------------------- 数据校验 ------------------------------- */
  const invalid = (message: string, details?: Record<string, unknown>): void => {
    diagnostics.push(error("CHART_INVALID_DATA", message, details));
  };

  const rawCategories: unknown = (spec as { categories?: unknown }).categories;
  const categories: string[] = [];
  let categoriesValid = true;
  if (!Array.isArray(rawCategories) || rawCategories.length === 0) {
    categoriesValid = false;
    invalid("图表 categories 必须是非空字符串数组", { field: "categories" });
  } else {
    for (let i = 0; i < rawCategories.length; i++) {
      const value: unknown = rawCategories[i];
      if (typeof value !== "string" || value.trim().length === 0) {
        categoriesValid = false;
        invalid(`categories[${i}] 必须是非空字符串`, { field: "categories", index: i });
      } else {
        categories.push(value);
      }
    }
  }
  const categoryCount = Array.isArray(rawCategories) ? rawCategories.length : 0;

  const rawSeries: unknown = (spec as { series?: unknown }).series;
  const candlestickOpenModes = new Set<boolean>();
  const readNumericChannel = (
    seriesIndex: number,
    property: string,
    raw: unknown,
    required: boolean,
    nonNegative = false,
  ): number[] | null => {
    if (raw === undefined || raw === null) {
      if (required) {
        invalid(`series[${seriesIndex}] 缺少必填字段 ${property}`, { field: "series", index: seriesIndex, property });
      }
      return null;
    }
    if (!Array.isArray(raw)) {
      invalid(`series[${seriesIndex}].${property} 必须是数字数组`, { field: "series", index: seriesIndex, property });
      return null;
    }
    let channelValid = true;
    if (raw.length !== categoryCount) {
      invalid(`series[${seriesIndex}].${property} 长度 ${raw.length} 与 categories 长度 ${categoryCount} 不一致`, {
        field: "series",
        index: seriesIndex,
        property,
        expected: categoryCount,
        actual: raw.length,
      });
      channelValid = false;
    }
    for (let j = 0; j < raw.length; j++) {
      const value: unknown = raw[j];
      if (typeof value !== "number" || !Number.isFinite(value)) {
        invalid(`series[${seriesIndex}].${property}[${j}] 必须是有限数值（收到 ${String(value)}）`, {
          field: "series",
          index: seriesIndex,
          property,
          valueIndex: j,
        });
        channelValid = false;
      } else if (nonNegative && value < 0) {
        invalid(`series[${seriesIndex}].${property}[${j}] 必须是非负数（收到 ${String(value)}）`, {
          field: "series",
          index: seriesIndex,
          property,
          valueIndex: j,
        });
        channelValid = false;
      }
    }
    return channelValid ? (raw as number[]) : null;
  };
  const sankeyWithFlows =
    type === "sankey" &&
    Array.isArray((spec as { flows?: unknown }).flows) &&
    ((spec as { flows?: unknown[] }).flows?.length ?? 0) > 0;
  if ((!Array.isArray(rawSeries) || rawSeries.length === 0) && !sankeyWithFlows) {
    invalid("图表 series 至少需要 1 个系列", { field: "series" });
  } else if (!Array.isArray(rawSeries) && !sankeyWithFlows) {
    invalid("图表 series 必须是系列数组", { field: "series" });
  } else {
    const seriesList = Array.isArray(rawSeries) ? rawSeries : [];
    if (isCircularType(type) && seriesList.length !== 1) {
      invalid(`饼图仅允许单系列，收到 ${seriesList.length} 个系列`, { field: "series", type });
    }
    if (type === "waterfall" && seriesList.length !== 1) {
      invalid(`waterfall 仅允许单系列（分类即瀑布步骤），收到 ${seriesList.length} 个系列`, { field: "series", type });
    }
    if (type === "treemap" && seriesList.length !== 1) {
      invalid(`treemap 仅允许单系列（分类即矩形），收到 ${seriesList.length} 个系列`, { field: "series", type });
    }
    const comboMarks: string[] = [];
    for (let i = 0; i < seriesList.length; i++) {
      const item: unknown = seriesList[i];
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        invalid(`series[${i}] 必须是对象`, { field: "series", index: i });
        continue;
      }
      const series = item as {
        name?: unknown;
        values?: unknown;
        color?: unknown;
        xValues?: unknown;
        sizeValues?: unknown;
        openValues?: unknown;
        highValues?: unknown;
        lowValues?: unknown;
        type?: unknown;
        chartType?: unknown;
        axis?: unknown;
      };
      if (typeof series.name !== "string") {
        invalid(`series[${i}].name 必须是字符串`, { field: "series", index: i, property: "name" });
      }
      if (series.color !== undefined && series.color !== null && typeof series.color !== "string") {
        invalid(`series[${i}].color 必须是颜色角色字符串`, { field: "series", index: i, property: "color" });
      }
      if (type === "combo") {
        const rawMark = series.type ?? series.chartType;
        if (rawMark !== undefined && (typeof rawMark !== "string" || !COMBO_MARKS.has(rawMark))) {
          invalid(`combo series[${i}].type 仅支持 column/line/area（收到 ${String(rawMark)}）`, {
            field: "series",
            index: i,
            property: "type",
          });
        } else {
          comboMarks.push(typeof rawMark === "string" ? rawMark : i === 0 ? "column" : "line");
        }
        if (series.axis !== undefined && (typeof series.axis !== "string" || !COMBO_AXES.has(series.axis))) {
          invalid(`combo series[${i}].axis 仅支持 primary/secondary（收到 ${String(series.axis)}）`, {
            field: "series",
            index: i,
            property: "axis",
          });
        } else if (series.axis === "secondary") {
          invalid(`combo series[${i}] 的次坐标轴（axis="secondary"）尚未实现，请改用 primary`, {
            field: "series",
            index: i,
            property: "axis",
          });
        }
      }
      const values: unknown = series.values;
      let valuesValid = false;
      if (!Array.isArray(values)) {
        invalid(`series[${i}].values 必须是数字数组`, { field: "series", index: i, property: "values" });
      } else {
        valuesValid = values.length === categoryCount;
        if (values.length !== categoryCount) {
          invalid(`series[${i}].values 长度 ${values.length} 与 categories 长度 ${categoryCount} 不一致`, {
            field: "series",
            index: i,
            property: "values",
            expected: categoryCount,
            actual: values.length,
          });
        }
        for (let j = 0; j < values.length; j++) {
          const value: unknown = values[j];
          if (typeof value !== "number" || !Number.isFinite(value)) {
            valuesValid = false;
            invalid(`series[${i}].values[${j}] 必须是有限数值（收到 ${String(value)}）`, {
              field: "series",
              index: i,
              property: "values",
              valueIndex: j,
            });
          }
        }
        if (
          (type === "treemap" || type === "sunburst") &&
          values.some((value) => typeof value === "number" && Number.isFinite(value) && value < 0)
        ) {
          valuesValid = false;
          invalid(`${type} 的 values 必须是非负数（分类/层级面积不支持负值）`, { field: "series", index: i, property: "values" });
        }
      }
      if (isXYType(type)) {
        readNumericChannel(i, "xValues", series.xValues, true);
        if (type === "bubble") readNumericChannel(i, "sizeValues", series.sizeValues, true, true);
      }
      if (type === "candlestick") {
        const high = readNumericChannel(i, "highValues", series.highValues, true);
        const low = readNumericChannel(i, "lowValues", series.lowValues, true);
        const open = readNumericChannel(i, "openValues", series.openValues, false);
        const close = valuesValid && Array.isArray(values) ? (values as number[]) : null;
        if (high && low && close) {
          const hasOpen = open !== null;
          if (series.openValues === undefined || series.openValues === null || open !== null) {
            candlestickOpenModes.add(hasOpen);
          }
          for (let j = 0; j < categoryCount; j++) {
            const h = high[j]!;
            const l = low[j]!;
            const c = close[j]!;
            const o = hasOpen ? open![j]! : undefined;
            if (h < l) {
              invalid(`series[${i}] 第 ${j} 个股价数据 high(${h}) 不能小于 low(${l})`, {
                field: "series",
                index: i,
                valueIndex: j,
              });
              continue;
            }
            const top = Math.max(c, o ?? c);
            const bottom = Math.min(c, o ?? c);
            if (h < top || l > bottom) {
              invalid(`series[${i}] 第 ${j} 个股价数据必须满足 high ≥ max(open, close) 且 low ≤ min(open, close)`, {
                field: "series",
                index: i,
                valueIndex: j,
              });
            }
          }
        }
      }
    }
    if (type === "candlestick" && candlestickOpenModes.size > 1) {
      invalid("candlestick 所有系列必须同时提供 openValues（OHLC）或同时省略（HLC）", { field: "series", property: "openValues" });
    }
    if (type === "combo") {
      for (let i = 0; i < comboMarks.length; i++) {
        const mark = comboMarks[i]!;
        if (mark !== "column" && mark !== "line" && mark !== "area") {
          invalid(`combo series[${i}] 的 mark 无法识别：${mark}`, { field: "series", index: i, property: "type" });
        }
      }
    }
  }

  const rawLegendPosition: unknown = (spec as { legendPosition?: unknown }).legendPosition;
  if (rawLegendPosition !== undefined && (typeof rawLegendPosition !== "string" || !LEGEND_POSITIONS.has(rawLegendPosition))) {
    invalid(`legendPosition 仅支持 top/bottom/right（收到 ${String(rawLegendPosition)}）`, {
      field: "legendPosition",
    });
  }
  if (spec.showLegend !== undefined && typeof spec.showLegend !== "boolean") {
    invalid("showLegend 必须是布尔值", { field: "showLegend" });
  }
  if (spec.showDataLabels !== undefined && typeof spec.showDataLabels !== "boolean") {
    invalid("showDataLabels 必须是布尔值", { field: "showDataLabels" });
  }
  if (spec.title !== undefined && typeof spec.title !== "string") {
    invalid("title 必须是字符串", { field: "title" });
  }
  const rawRadarStyle: unknown = (spec as { radarStyle?: unknown }).radarStyle;
  if (type === "radar" && rawRadarStyle !== undefined) {
    if (typeof rawRadarStyle !== "string" || !RADAR_STYLES.has(rawRadarStyle)) {
      invalid(`radarStyle 仅支持 standard/marker/filled（收到 ${String(rawRadarStyle)}）`, { field: "radarStyle" });
    }
  }
  const rawYAxis: unknown = (spec as { yAxis?: unknown }).yAxis;
  if (!isAxislessType(type) && rawYAxis !== undefined && rawYAxis !== null) {
    if (typeof rawYAxis !== "object" || Array.isArray(rawYAxis)) {
      invalid("yAxis 必须是对象", { field: "yAxis" });
    } else {
      const axis = rawYAxis as { title?: unknown; min?: unknown; max?: unknown; numberFormat?: unknown };
      if (axis.title !== undefined && typeof axis.title !== "string") {
        invalid("yAxis.title 必须是字符串", { field: "yAxis", property: "title" });
      }
      if (axis.min !== undefined && (typeof axis.min !== "number" || !Number.isFinite(axis.min))) {
        invalid("yAxis.min 必须是有限数值", { field: "yAxis", property: "min" });
      }
      if (axis.max !== undefined && (typeof axis.max !== "number" || !Number.isFinite(axis.max))) {
        invalid("yAxis.max 必须是有限数值", { field: "yAxis", property: "max" });
      }
      if (axis.numberFormat !== undefined && (typeof axis.numberFormat !== "string" || !NUMBER_FORMATS.has(axis.numberFormat))) {
        invalid(`yAxis.numberFormat 仅支持 number/percent/integer（收到 ${String(axis.numberFormat)}）`, {
          field: "yAxis",
          property: "numberFormat",
        });
      }
    }
  }
  if (type === "sankey") {
    const rawFlows: unknown = (spec as { flows?: unknown }).flows;
    if (!Array.isArray(rawFlows) || rawFlows.length === 0) {
      invalid("sankey 需要非空 flows 数组（from/to/value）", { field: "flows" });
    } else {
      const nodeNames = new Set(categories);
      for (let i = 0; i < rawFlows.length; i++) {
        const item: unknown = rawFlows[i];
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          invalid(`flows[${i}] 必须是对象`, { field: "flows", index: i });
          continue;
        }
        const flow = item as { from?: unknown; to?: unknown; value?: unknown; color?: unknown };
        if (typeof flow.from !== "string" || !nodeNames.has(flow.from)) {
          invalid(`flows[${i}].from 必须是 categories 中的节点标签`, { field: "flows", index: i, property: "from" });
        }
        if (typeof flow.to !== "string" || !nodeNames.has(flow.to)) {
          invalid(`flows[${i}].to 必须是 categories 中的节点标签`, { field: "flows", index: i, property: "to" });
        }
        if (typeof flow.value !== "number" || !Number.isFinite(flow.value) || flow.value <= 0) {
          invalid(`flows[${i}].value 必须是正有限数值`, { field: "flows", index: i, property: "value" });
        }
        if (flow.color !== undefined && flow.color !== null && typeof flow.color !== "string") {
          invalid(`flows[${i}].color 必须是颜色角色字符串`, { field: "flows", index: i, property: "color" });
        }
      }
    }
  } else if ((spec as { flows?: unknown }).flows !== undefined) {
    invalid("flows 仅用于 type=\"sankey\"", { field: "flows" });
  }

  if (diagnostics.length > 0 || !categoriesValid) {
    return { chart: null, diagnostics };
  }

  /* ------------------------------- 颜色解析 ------------------------------- */
  const resolveRole = (role: unknown): string | undefined => {
    if (typeof role !== "string" || role.length === 0) return undefined;
    const value = getColorRole(theme, schemeName, role);
    if (typeof value !== "string" || !isHexColor(value)) return undefined;
    return normalizeHex(value);
  };

  const categoricalRaw: unknown = (scheme as { data?: { categorical?: unknown } }).data?.categorical;
  const categorical: Array<string | null> = Array.isArray(categoricalRaw)
    ? categoricalRaw.map((value) => (typeof value === "string" && isHexColor(value) ? normalizeHex(value) : null))
    : [];

  const resolvedSeries: ResolvedChartSeries[] = [];
  let pieMeta: PiePaletteMeta | undefined;
  let colorFailed = false;

  if (isCircularType(type)) {
    const source = spec.series[0]!;
    const explicit = source.color !== undefined && source.color !== null;
    if (explicit) {
      const color = resolveRole(source.color);
      if (!color) {
        diagnostics.push(
          error("THEME_UNKNOWN_ROLE", `系列 ${source.name} 的颜色角色不存在：${String(source.color)}`, {
            scheme: schemeName,
            role: source.color,
            seriesIndex: 0,
            source: "series.color",
          }),
        );
        return { chart: null, diagnostics };
      }
      resolvedSeries.push({ name: source.name, values: [...source.values], color });
      pieMeta = { palette: Object.freeze([color]), explicit: true };
    } else {
      if (categorical.length === 0) {
        diagnostics.push(
          error("THEME_UNKNOWN_ROLE", `当前配色方案 ${schemeName} 缺少可用的图表分类色 data.categorical`, {
            scheme: schemeName,
            role: "data.categorical",
            source: "data.categorical",
          }),
        );
        return { chart: null, diagnostics };
      }
      // 每个扇区在解析期就绑定到具体的主题分类色，写层不再需要访问 Theme。
      const pointColors: Array<string | null> = [];
      const missing: number[] = [];
      for (let r = 0; r < categories.length; r++) {
        const paletteIndex = r % categorical.length;
        const color = categorical[paletteIndex] ?? null;
        pointColors.push(color);
        if (color == null && !missing.includes(paletteIndex)) missing.push(paletteIndex);
      }
      if (missing.length > 0) {
        for (const paletteIndex of missing) {
          diagnostics.push(
            error(
              "THEME_UNKNOWN_ROLE",
              `当前配色方案 ${schemeName} 缺少可用的图表分类色 data.categorical.${paletteIndex}`,
              { scheme: schemeName, role: `data.categorical.${paletteIndex}`, source: "data.categorical" },
            ),
          );
        }
        return { chart: null, diagnostics };
      }
      const palette = pointColors as string[];
      resolvedSeries.push({ name: source.name, values: [...source.values], color: palette[0]! });
      pieMeta = { palette: Object.freeze(palette), explicit: false };
    }
  } else {
    const sourceSeries = Array.isArray(spec.series) ? spec.series : [];
    for (let i = 0; i < sourceSeries.length; i++) {
      const source = sourceSeries[i]!;
      let color: string | undefined;
      if (source.color !== undefined && source.color !== null) {
        color = resolveRole(source.color);
        if (!color) {
          diagnostics.push(
            error("THEME_UNKNOWN_ROLE", `系列 ${source.name} 的颜色角色不存在：${String(source.color)}`, {
              scheme: schemeName,
              role: source.color,
              seriesIndex: i,
              source: "series.color",
            }),
          );
        }
      } else {
        const paletteIndex = i % categorical.length;
        color = categorical.length > 0 ? categorical[paletteIndex] ?? undefined : undefined;
        if (!color) {
          diagnostics.push(
            error(
              "THEME_UNKNOWN_ROLE",
              `当前配色方案 ${schemeName} 缺少可用的图表分类色 data.categorical.${Number.isFinite(paletteIndex) ? paletteIndex : i}`,
              {
                scheme: schemeName,
                role: `data.categorical.${i}`,
                seriesIndex: i,
                source: "data.categorical",
              },
            ),
          );
        }
      }
      if (!color) {
        colorFailed = true;
        continue;
      }
      const resolvedSeriesItem: ResolvedChartSeries = { name: source.name, values: [...source.values], color };
      if (isXYType(type) && source.xValues) {
        resolvedSeriesItem.xValues = [...source.xValues];
      }
      if (type === "bubble" && source.sizeValues) {
        resolvedSeriesItem.sizeValues = [...source.sizeValues];
      }
      if (type === "candlestick") {
        if (source.openValues) resolvedSeriesItem.openValues = [...source.openValues];
        resolvedSeriesItem.highValues = [...source.highValues!];
        resolvedSeriesItem.lowValues = [...source.lowValues!];
      }
      if (type === "combo") {
        const mark = source.type ?? source.chartType ?? (i === 0 ? "column" : "line");
        resolvedSeriesItem.markType = mark;
        resolvedSeriesItem.axis = "primary";
      }
      resolvedSeries.push(resolvedSeriesItem);
    }
    if (colorFailed) return { chart: null, diagnostics };
  }

  /* ------------------------------ 图表样式解析 ---------------------------- */
  const chartTheme = theme.data.chart;
  const styleColors = {
    titleColor: { role: chartTheme.titleColor, source: "data.chart.titleColor" },
    labelColor: { role: chartTheme.labelColor, source: "data.chart.labelColor" },
    axisColor: { role: chartTheme.axisColor, source: "data.chart.axisColor" },
    gridColor: { role: chartTheme.gridColor, source: "data.chart.gridColor" },
  } as const;
  const resolvedColors: Partial<Record<keyof typeof styleColors, string>> = {};
  let styleColorFailed = false;
  for (const key of Object.keys(styleColors) as Array<keyof typeof styleColors>) {
    const { role, source } = styleColors[key];
    const value = resolveRole(role);
    if (!value) {
      styleColorFailed = true;
      diagnostics.push(
        error("THEME_UNKNOWN_ROLE", `主题 ${theme.name}: ${source} 引用了不存在的颜色角色 ${String(role)}`, {
          scheme: schemeName,
          role,
          source,
        }),
      );
    } else {
      resolvedColors[key] = value;
    }
  }
  if (styleColorFailed) return { chart: null, diagnostics };

  // 字体族：chart.fontStack（栈 id）→ fontStacks[stack].latin（face id）→ fontFaces[faceId].family。
  const fontStackId = chartTheme.fontStack;
  const stack = theme.fontStacks?.[fontStackId];
  const faceId = stack?.latin;
  let face = faceId !== undefined ? theme.fontFaces?.[faceId] : undefined;
  let fontFamily: string | undefined = face && typeof face.family === "string" && face.family.length > 0 ? face.family : undefined;
  if (fontFamily === undefined) {
    diagnostics.push(
      error(
        "THEME_UNKNOWN_FONT",
        `主题 ${theme.name}: 图表字体栈 ${String(fontStackId)} 未解析到已注册字体 face${faceId !== undefined ? `（${String(faceId)}）` : ""}，退回任一可用字体`,
        { theme: theme.name, fontStack: fontStackId, faceId: faceId ?? null },
      ),
    );
    face = Object.values(theme.fontFaces ?? {}).find(
      (candidate) => candidate && typeof candidate.family === "string" && candidate.family.length > 0,
    );
    fontFamily = face?.family;
    if (fontFamily === undefined) {
      diagnostics.push(
        error("THEME_UNKNOWN_FONT", `主题 ${theme.name}: 没有任何已注册字体 face 可作为图表字体`, {
          theme: theme.name,
          fontStack: fontStackId,
        }),
      );
      return { chart: null, diagnostics };
    }
  }

  const style: ResolvedChartStyle = {
    fontStack: fontStackId,
    fontFamily,
    titleSize: chartTheme.titleSize,
    labelSize: chartTheme.labelSize,
    axisSize: chartTheme.axisSize,
    legendSize: chartTheme.legendSize,
    titleColor: resolvedColors.titleColor!,
    labelColor: resolvedColors.labelColor!,
    axisColor: resolvedColors.axisColor!,
    gridColor: resolvedColors.gridColor!,
  };

  let schematicPalette: ResolvedChartSpec["schematicPalette"] | undefined;
  if (isSchematicType(type)) {
    const categoricalColors = categorical.filter((value): value is string => typeof value === "string");
    const sequentialRaw: unknown = (scheme as { data?: { sequential?: unknown } }).data?.sequential;
    const sequential: string[] = [];
    if (Array.isArray(sequentialRaw)) {
      for (const value of sequentialRaw) {
        if (typeof value === "string" && isHexColor(value)) sequential.push(normalizeHex(value));
      }
    }
    const positive = resolveRole("status.positive.fg");
    const negative = resolveRole("status.critical.fg");
    const neutral = resolveRole("ink.muted");
    if (categoricalColors.length === 0) {
      diagnostics.push(
        error("THEME_UNKNOWN_ROLE", `当前配色方案 ${schemeName} 缺少示意图分类色 data.categorical`, {
          scheme: schemeName,
          role: "data.categorical",
          source: "data.categorical",
        }),
      );
    }
    if (sequential.length === 0) {
      diagnostics.push(
        error("THEME_UNKNOWN_ROLE", `当前配色方案 ${schemeName} 缺少示意图顺序色阶 data.sequential`, {
          scheme: schemeName,
          role: "data.sequential",
          source: "data.sequential",
        }),
      );
    }
    if (!positive || !negative || !neutral) {
      diagnostics.push(
        error("THEME_UNKNOWN_ROLE", `当前配色方案 ${schemeName} 缺少示意图状态/中性色角色`, {
          scheme: schemeName,
          source: "status/ink",
        }),
      );
    }
    if (diagnostics.length > 0) return { chart: null, diagnostics };
    schematicPalette = {
      categorical: categoricalColors,
      sequential,
      positive: positive!,
      negative: negative!,
      neutral: neutral!,
    };
  }

  let waterfall: ResolvedChartSpec["waterfall"];
  if (type === "waterfall") {
    const negativeColor = resolveRole("status.critical.fg");
    if (!negativeColor) {
      diagnostics.push(
        error("THEME_UNKNOWN_ROLE", `瀑布图负值需要 status.critical.fg 颜色角色（配色方案 ${schemeName} 缺失）`, {
          scheme: schemeName,
          role: "status.critical.fg",
          source: "status.critical.fg",
        }),
      );
      return { chart: null, diagnostics };
    }
    let running = 0;
    waterfall = resolvedSeries[0]!.values.map((delta) => {
      const start = running;
      const end = running + delta;
      running = end;
      return {
        start,
        end,
        delta,
        base: Math.min(start, end),
        height: Math.abs(delta),
        color: delta < 0 ? negativeColor : resolvedSeries[0]!.color,
      };
    });
  }

  let flows: ResolvedChartSpec["flows"];
  if (type === "sankey") {
    const categoricalColors = schematicPalette?.categorical ?? categorical.filter((value): value is string => typeof value === "string");
    flows = ((spec as { flows?: Array<{ from: string; to: string; value: number; color?: string }> }).flows ?? []).map((flow, index) => {
      let color = flow.color ? resolveRole(flow.color) : categoricalColors[index % Math.max(1, categoricalColors.length)];
      if (!color) color = categoricalColors[0] ?? "#2b6b78";
      return { from: flow.from, to: flow.to, value: flow.value, color };
    });
  }

  if ((type === "treemap" || type === "sunburst") && !resolvedSeries.some((series) => series.values.some((value) => value > 0))) {
    diagnostics.push(error("CHART_INVALID_DATA", `${type} 至少需要一个正数面积/扇区值`, { field: "series", type }));
    return { chart: null, diagnostics };
  }

  const yAxis: ChartYAxisDef | undefined = isAxislessType(type) ? undefined : rawYAxis != null ? { ...(rawYAxis as ChartYAxisDef) } : undefined;
  const resolved: ChartWithPieMeta = {
    type,
    categories: [...categories],
    series: resolvedSeries,
    ...(spec.title !== undefined ? { title: spec.title } : {}),
    showLegend: spec.showLegend ?? true,
    legendPosition: spec.legendPosition ?? "bottom",
    showDataLabels: spec.showDataLabels ?? false,
    ...(yAxis !== undefined ? { yAxis } : {}),
    ...(type === "radar" ? { radarStyle: (rawRadarStyle as "standard" | "marker" | "filled" | undefined) ?? "marker" } : {}),
    ...(waterfall ? { waterfall } : {}),
    ...(flows ? { flows } : {}),
    ...(schematicPalette ? { schematicPalette } : {}),
    ...(isSchematicType(type) ? { representation: "schematic" as const } : {}),
    style,
    ...(isCircularType(type) && pieMeta ? { sliceColors: pieMeta.explicit ? categories.map(() => resolvedSeries[0]!.color) : [...pieMeta.palette] } : {}),
  };
  if (isCircularType(type) && pieMeta) {
    Object.defineProperty(resolved, PIE_PALETTE_META, {
      value: pieMeta,
      enumerable: false,
      configurable: false,
      writable: false,
    });
  }
  return { chart: resolved, diagnostics };
}
