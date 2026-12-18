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
import { PIE_PALETTE_META, type ChartWithPieMeta, type PiePaletteMeta } from "@faslide/core";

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
]);
const isCircularType = (type: ResolvedChartType): boolean => type === "pie" || type === "doughnut";
const isXYType = (type: ResolvedChartType): boolean => type === "scatter" || type === "bubble";
/** 明确拒绝的未支持类型，不做静默近似。 */
const KNOWN_UNSUPPORTED_TYPES: ReadonlySet<string> = new Set(["line3D", "funnel", "map", "stock3D", "heatmap", "sankey"]);
const RADAR_STYLES: ReadonlySet<string> = new Set(["standard", "marker", "filled"]);
const COMBO_MARKS: ReadonlySet<string> = new Set(["column", "line", "area"]);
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
      error("THEME_UNKNOWN_SCHEME", `Color scheme does not exist: ${String(schemeName)}.`, { scheme: schemeName, theme: theme?.name }),
    );
  }
  const scheme = theme.colors[schemeName]!;

  if (!spec || typeof spec !== "object") {
    return fail(error("CHART_INVALID_DATA", "Chart spec must be an object.", { field: "spec" }));
  }

  const rawType = (spec as { type?: unknown }).type;
  if (typeof rawType !== "string" || !SUPPORTED_TYPES.has(rawType)) {
    const known = typeof rawType === "string" && KNOWN_UNSUPPORTED_TYPES.has(rawType);
    return fail(
      error(
        "CHART_UNSUPPORTED_TYPE",
        `Unsupported chart type: ${String(rawType)} (${known ? "not provided by this version" : "unknown type"}).`,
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
    invalid("Chart categories must be a non-empty array of strings.", { field: "categories" });
  } else {
    for (let i = 0; i < rawCategories.length; i++) {
      const value: unknown = rawCategories[i];
      if (typeof value !== "string" || value.trim().length === 0) {
        categoriesValid = false;
        invalid(`categories[${i}] must be a non-empty string.`, { field: "categories", index: i });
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
        invalid(`series[${seriesIndex}] is missing required field ${property}.`, { field: "series", index: seriesIndex, property });
      }
      return null;
    }
    if (!Array.isArray(raw)) {
      invalid(`series[${seriesIndex}].${property} must be an array of numbers.`, { field: "series", index: seriesIndex, property });
      return null;
    }
    let channelValid = true;
    if (raw.length !== categoryCount) {
      invalid(`series[${seriesIndex}].${property} length ${raw.length} does not match the ${categoryCount} categories.`, {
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
        invalid(`series[${seriesIndex}].${property}[${j}] must be a finite number (received ${String(value)}).`, {
          field: "series",
          index: seriesIndex,
          property,
          valueIndex: j,
        });
        channelValid = false;
      } else if (nonNegative && value < 0) {
        invalid(`series[${seriesIndex}].${property}[${j}] must be non-negative (received ${String(value)}).`, {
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
  if (!Array.isArray(rawSeries)) {
    invalid("Chart series must be an array of series objects.", { field: "series" });
  } else if (rawSeries.length === 0) {
    invalid("Chart requires at least one data series.", { field: "series" });
  } else {
    const seriesList = Array.isArray(rawSeries) ? rawSeries : [];
    if (isCircularType(type) && seriesList.length !== 1) {
      invalid(`Pie charts allow exactly one series; received ${seriesList.length}.`, { field: "series", type });
    }
    if (type === "waterfall" && seriesList.length !== 1) {
      invalid(`Waterfall charts allow exactly one series (categories are the steps); received ${seriesList.length}.`, { field: "series", type });
    }
    const comboMarks: string[] = [];
    for (let i = 0; i < seriesList.length; i++) {
      const item: unknown = seriesList[i];
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        invalid(`series[${i}] must be an object.`, { field: "series", index: i });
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
      };
      if (typeof series.name !== "string") {
        invalid(`series[${i}].name must be a string.`, { field: "series", index: i, property: "name" });
      }
      if (series.color !== undefined && series.color !== null && typeof series.color !== "string") {
        invalid(`series[${i}].color must be a hex color string.`, { field: "series", index: i, property: "color" });
      }
      if (type === "combo") {
        const rawMark = series.type;
        if (rawMark !== undefined && (typeof rawMark !== "string" || !COMBO_MARKS.has(rawMark))) {
          invalid(`combo series[${i}].type supports only column, line, or area (received ${String(rawMark)}).`, {
            field: "series",
            index: i,
            property: "type",
          });
        } else {
          comboMarks.push(typeof rawMark === "string" ? rawMark : i === 0 ? "column" : "line");
        }
      }
      const values: unknown = series.values;
      let valuesValid = false;
      if (!Array.isArray(values)) {
        invalid(`series[${i}].values must be an array of numbers.`, { field: "series", index: i, property: "values" });
      } else {
        valuesValid = values.length === categoryCount;
        if (values.length !== categoryCount) {
          invalid(`series[${i}].values length ${values.length} does not match the ${categoryCount} categories.`, {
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
            invalid(`series[${i}].values[${j}] must be a finite number (received ${String(value)}).`, {
              field: "series",
              index: i,
              property: "values",
              valueIndex: j,
            });
          }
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
              invalid(`series[${i}] point ${j}: candlestick high (${h}) cannot be less than low (${l}).`, {
                field: "series",
                index: i,
                valueIndex: j,
              });
              continue;
            }
            const top = Math.max(c, o ?? c);
            const bottom = Math.min(c, o ?? c);
            if (h < top || l > bottom) {
              invalid(`series[${i}] point ${j} must satisfy high >= max(open, close) and low <= min(open, close).`, {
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
      invalid("All candlestick series must provide openValues (OHLC) or omit them (HLC).", { field: "series", property: "openValues" });
    }
    if (type === "combo") {
      for (let i = 0; i < comboMarks.length; i++) {
        const mark = comboMarks[i]!;
        if (mark !== "column" && mark !== "line" && mark !== "area") {
          invalid(`Unrecognized mark in combo series[${i}]: ${mark}.`, { field: "series", index: i, property: "type" });
        }
      }
    }
  }
  const rawLegendPosition: unknown = (spec as { legendPosition?: unknown }).legendPosition;
  if (rawLegendPosition !== undefined && (typeof rawLegendPosition !== "string" || !LEGEND_POSITIONS.has(rawLegendPosition))) {
    invalid(`legendPosition supports only top, bottom, or right (received ${String(rawLegendPosition)}).`, {
      field: "legendPosition",
    });
  }
  if (spec.showLegend !== undefined && typeof spec.showLegend !== "boolean") {
    invalid("showLegend must be a boolean.", { field: "showLegend" });
  }
  if (spec.showDataLabels !== undefined && typeof spec.showDataLabels !== "boolean") {
    invalid("showDataLabels must be a boolean.", { field: "showDataLabels" });
  }
  if (spec.title !== undefined && typeof spec.title !== "string") {
    invalid("title must be a string.", { field: "title" });
  }
  const rawRadarStyle: unknown = (spec as { radarStyle?: unknown }).radarStyle;
  if (type === "radar" && rawRadarStyle !== undefined) {
    if (typeof rawRadarStyle !== "string" || !RADAR_STYLES.has(rawRadarStyle)) {
      invalid(`radarStyle supports only standard, marker, or filled (received ${String(rawRadarStyle)}).`, { field: "radarStyle" });
    }
  }
  const rawYAxis: unknown = (spec as { yAxis?: unknown }).yAxis;
  if (isCircularType(type) && rawYAxis !== undefined && rawYAxis !== null && typeof rawYAxis === "object" && !Array.isArray(rawYAxis)) {
    // Circular charts have no value axis, but yAxis.numberFormat is still useful for their data labels.
    // Other value-axis fields remain permissively ignored for compatibility.
    const format = (rawYAxis as { numberFormat?: unknown }).numberFormat;
    if (format !== undefined && (typeof format !== "string" || !NUMBER_FORMATS.has(format))) {
      invalid(`yAxis.numberFormat supports only number, percent, or integer (received ${String(format)}).`, {
        field: "yAxis",
        property: "numberFormat",
      });
    }
  } else if (!isCircularType(type) && rawYAxis !== undefined && rawYAxis !== null) {
    if (typeof rawYAxis !== "object" || Array.isArray(rawYAxis)) {
      invalid("yAxis must be an object.", { field: "yAxis" });
    } else {
      const axis = rawYAxis as { title?: unknown; min?: unknown; max?: unknown; numberFormat?: unknown };
      if (axis.title !== undefined && typeof axis.title !== "string") {
        invalid("yAxis.title must be a string.", { field: "yAxis", property: "title" });
      }
      if (axis.min !== undefined && (typeof axis.min !== "number" || !Number.isFinite(axis.min))) {
        invalid("yAxis.min must be a finite number.", { field: "yAxis", property: "min" });
      }
      if (axis.max !== undefined && (typeof axis.max !== "number" || !Number.isFinite(axis.max))) {
        invalid("yAxis.max must be a finite number.", { field: "yAxis", property: "max" });
      }
      if (axis.numberFormat !== undefined && (typeof axis.numberFormat !== "string" || !NUMBER_FORMATS.has(axis.numberFormat))) {
        invalid(`yAxis.numberFormat supports only number, percent, or integer (received ${String(axis.numberFormat)}).`, {
          field: "yAxis",
          property: "numberFormat",
        });
      }
    }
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
          error("THEME_UNKNOWN_ROLE", `Series ${source.name} references an unknown color: ${String(source.color)}.`, {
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
          error("THEME_UNKNOWN_ROLE", `Color scheme ${schemeName} has no usable categorical chart colors.`, {
            scheme: schemeName,
            role: "data.categorical",
            source: "data.categorical",
          }),
        );
        return { chart: null, diagnostics };
      }
      // 每个扇区在解析期就绑定到具体的主题分类色，写入阶段无需访问 Theme。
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
              `Color scheme ${schemeName} is missing categorical chart color index ${paletteIndex}.`,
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
            error("THEME_UNKNOWN_ROLE", `Series ${source.name} references an unknown color: ${String(source.color)}.`, {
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
              `Color scheme ${schemeName} is missing categorical chart color index ${Number.isFinite(paletteIndex) ? paletteIndex : i}.`,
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
        const mark = source.type ?? (i === 0 ? "column" : "line");
        resolvedSeriesItem.markType = mark;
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
    legendColor: { role: chartTheme.legendColor, source: "data.chart.legendColor" },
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
        error("THEME_UNKNOWN_ROLE", `Theme ${theme.name}: ${source} references unknown color role ${String(role)}.`, {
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
        `Theme ${theme.name}: chart font stack ${String(fontStackId)} did not resolve to a registered font face${faceId !== undefined ? ` (${String(faceId)})` : ""}; using an available fallback font.`,
        { theme: theme.name, fontStack: fontStackId, faceId: faceId ?? null },
      ),
    );
    face = Object.values(theme.fontFaces ?? {}).find(
      (candidate) => candidate && typeof candidate.family === "string" && candidate.family.length > 0,
    );
    fontFamily = face?.family;
    if (fontFamily === undefined) {
      diagnostics.push(
        error("THEME_UNKNOWN_FONT", `Theme ${theme.name}: no registered font face is available for chart text.`, {
          theme: theme.name,
          fontStack: fontStackId,
        }),
      );
      return { chart: null, diagnostics };
    }
  }

  const registeredFamily = (stackId: string | undefined): string | undefined => {
    if (!stackId) return undefined;
    const candidate = theme.fontStacks?.[stackId];
    const candidateFace = candidate?.latin !== undefined ? theme.fontFaces?.[candidate.latin] : undefined;
    return typeof candidateFace?.family === "string" && candidateFace.family.length > 0 ? candidateFace.family : undefined;
  };

  const roleFamily = {
    title: registeredFamily(chartTheme.titleFontStack) ?? fontFamily,
    label: registeredFamily(chartTheme.labelFontStack) ?? fontFamily,
    axis: registeredFamily(chartTheme.axisFontStack) ?? fontFamily,
    legend: registeredFamily(chartTheme.legendFontStack) ?? fontFamily,
  };
  const roleDecoration = chartTheme.roleDecorations;
  const roleStyle = (role: keyof typeof roleFamily, size: number, color: string) => ({
    fontFamily: roleFamily[role],
    size,
    color,
    italic: roleDecoration?.[role]?.italic ?? false,
    underline: roleDecoration?.[role]?.underline ?? false,
    strike: roleDecoration?.[role]?.strike ?? false,
    fontWeight: roleDecoration?.[role]?.fontWeight ?? 400,
    tracking: roleDecoration?.[role]?.tracking ?? 0,
  });
  const style: ResolvedChartStyle = {
    fontStack: fontStackId,
    fontFamily,
    titleFontFamily: roleFamily.title,
    labelFontFamily: roleFamily.label,
    axisFontFamily: roleFamily.axis,
    legendFontFamily: roleFamily.legend,
    titleSize: chartTheme.titleSize,
    labelSize: chartTheme.labelSize,
    axisSize: chartTheme.axisSize,
    legendSize: chartTheme.legendSize,
    titleColor: resolvedColors.titleColor!,
    labelColor: resolvedColors.labelColor!,
    axisColor: resolvedColors.axisColor!,
    legendColor: resolvedColors.legendColor!,
    gridColor: resolvedColors.gridColor!,
    roles: {
      title: roleStyle("title", chartTheme.titleSize, resolvedColors.titleColor!),
      label: roleStyle("label", chartTheme.labelSize, resolvedColors.labelColor!),
      axis: roleStyle("axis", chartTheme.axisSize, resolvedColors.axisColor!),
      legend: roleStyle("legend", chartTheme.legendSize, resolvedColors.legendColor!),
    },
  };

  let waterfall: ResolvedChartSpec["waterfall"];
  if (type === "waterfall") {
    const negativeColor = resolveRole("danger");
    if (!negativeColor) {
      diagnostics.push(
        error("THEME_UNKNOWN_ROLE", `Waterfall negative values require the theme danger color, which is missing from scheme ${schemeName}.`, {
          scheme: schemeName,
          role: "danger",
          source: "danger",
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

  const circularFormat =
    isCircularType(type) && typeof rawYAxis === "object" && rawYAxis !== null && !Array.isArray(rawYAxis)
      ? (rawYAxis as { numberFormat?: unknown }).numberFormat
      : undefined;
  const yAxis: ChartYAxisDef | undefined = isCircularType(type)
    ?
      typeof circularFormat === "string" &&
      NUMBER_FORMATS.has(circularFormat)
      ? { numberFormat: circularFormat as NonNullable<ChartYAxisDef["numberFormat"]> }
      : undefined
    : rawYAxis != null
      ? { ...(rawYAxis as ChartYAxisDef) }
      : undefined;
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
