import { diagnostic, type Diagnostic } from "@faslide/contracts";
import {
  getColorRole,
  isHexColor,
  normalizeHex,
  type ChartSurfaceStyleDef,
  type ChartThemeDef,
  type PaintDef,
  type ResolvedChartAxisStyle,
  type ResolvedChartDataLabels,
  type ResolvedChartRoleStyle,
  type ResolvedChartSeriesStyle,
  type ResolvedChartStyle,
  type ResolvedChartSurface,
  type ResolvedPaint,
  type ResolvedShadow,
  type ResolvedStroke,
  type ShadowTokenDef,
  type Theme,
} from "@faslide/ir";

function resolvePaint(paint: PaintDef | null | undefined): ResolvedPaint | null {
  if (!paint) return null;
  if (paint.kind === "solid") return { kind: "solid", color: paint.color, ...(paint.opacity !== undefined ? { opacity: paint.opacity } : {}) };
  if (paint.kind === "pattern") return { kind: "pattern", pattern: paint.pattern, foreground: paint.foreground, background: paint.background };
  const stops = paint.stops.map((stop) => ({ position: stop.position, color: stop.color, ...(stop.opacity !== undefined ? { opacity: stop.opacity } : {}) }));
  return paint.kind === "radialGradient"
    ? { kind: "radialGradient", stops, ...(paint.focus ? { focus: { ...paint.focus } } : {}) }
    : { kind: "linearGradient", angle: paint.angle, stops };
}

function resolveShadow(shadow: ShadowTokenDef | null | undefined): ResolvedShadow | null {
  if (!shadow) return null;
  return {
    color: shadow.color,
    blur: shadow.blur,
    offsetX: shadow.offsetX,
    offsetY: shadow.offsetY,
    ...(shadow.opacity !== undefined ? { opacity: shadow.opacity } : {}),
  };
}

function resolveSurface(surface: ChartSurfaceStyleDef | undefined): ResolvedChartSurface {
  return {
    fill: resolvePaint(surface?.fill),
    stroke: surface?.stroke ?? null,
    shadow: resolveShadow(surface?.boxShadow),
  };
}

function resolveAxis(
  axis: { visible?: boolean; line?: ResolvedStroke | null; ticks?: "none" | "outside" | "inside" } | undefined,
  fallbackColor: string,
): ResolvedChartAxisStyle {
  const value = axis;
  return {
    visible: value?.visible ?? true,
    line: value?.line === undefined ? { color: fallbackColor, width: 1, dash: "solid" } : value.line,
    ticks: value?.ticks ?? "outside",
  };
}

export function resolveChartStyle(
  theme: Theme,
  schemeName: string,
  chartTheme: ChartThemeDef,
  diagnostics: Diagnostic[],
): ResolvedChartStyle | null {
  const fail = (message: string, details?: Record<string, unknown>): null => {
    diagnostics.push(diagnostic("error", "THEME_UNKNOWN_ROLE", message, details));
    return null;
  };
  const resolveRole = (role: string): string | undefined => {
    const value = getColorRole(theme, schemeName, role);
    return typeof value === "string" && isHexColor(value) ? normalizeHex(value) : undefined;
  };
  const titleColor = resolveRole(chartTheme.titleColor);
  const labelColor = resolveRole(chartTheme.labelColor);
  const axisColor = resolveRole(chartTheme.axisColor);
  const legendColor = resolveRole(chartTheme.legendColor);
  const gridColor = resolveRole(chartTheme.gridColor);
  if (!titleColor || !labelColor || !axisColor || !legendColor || !gridColor) return fail(`Theme ${theme.name}: chart style references an unknown color role.`);

  const stack = theme.fontStacks?.[chartTheme.fontStack];
  const faceId = stack?.latin;
  let face = faceId !== undefined ? theme.fontFaces?.[faceId] : undefined;
  let fontFamily = face && typeof face.family === "string" && face.family.length > 0 ? face.family : undefined;
  if (fontFamily === undefined) {
    diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `Theme ${theme.name}: chart font stack ${String(chartTheme.fontStack)} did not resolve to a registered font face; using an available fallback font.`, {
      details: { fontStack: chartTheme.fontStack, faceId: faceId ?? null },
    }));
    face = Object.values(theme.fontFaces ?? {}).find((candidate) => candidate && typeof candidate.family === "string" && candidate.family.length > 0);
    fontFamily = face?.family;
    if (fontFamily === undefined) return fail(`Theme ${theme.name}: no registered font face is available for chart text.`);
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
  const roleStyle = (role: keyof typeof roleFamily, size: number, color: string): ResolvedChartRoleStyle => ({
    fontFamily: roleFamily[role],
    size,
    color,
    italic: roleDecoration?.[role]?.italic ?? false,
    underline: roleDecoration?.[role]?.underline ?? false,
    strike: roleDecoration?.[role]?.strike ?? false,
    fontWeight: roleDecoration?.[role]?.fontWeight ?? 400,
    tracking: roleDecoration?.[role]?.tracking ?? 0,
  });
  const series = chartTheme.series;
  const dataLabels = chartTheme.dataLabels;
  const resolvedSeries: ResolvedChartSeriesStyle = {
    fill: resolvePaint(series?.fill),
    stroke: series?.stroke ?? null,
    lineWidth: series?.lineWidth ?? 2,
    ...(series?.dasharray !== undefined ? { dasharray: series.dasharray } : {}),
    gapWidth: series?.gapWidth ?? 150,
    overlap: series?.overlap ?? 0,
    markerSymbol: series?.markerSymbol ?? "circle",
    markerSize: series?.markerSize ?? 6,
  };
  const resolvedLabels: ResolvedChartDataLabels = {
    ...(dataLabels?.position !== undefined ? { position: dataLabels.position } : {}),
    showValue: dataLabels?.showValue ?? true,
    showCategoryName: dataLabels?.showCategoryName ?? false,
    showSeriesName: dataLabels?.showSeriesName ?? false,
    showPercent: dataLabels?.showPercent ?? false,
    showBubbleSize: dataLabels?.showBubbleSize ?? false,
    ...(dataLabels?.numberFormat !== undefined ? { numberFormat: dataLabels.numberFormat } : {}),
  };
  return {
    fontStack: chartTheme.fontStack,
    fontFamily,
    titleFontFamily: roleFamily.title,
    labelFontFamily: roleFamily.label,
    axisFontFamily: roleFamily.axis,
    legendFontFamily: roleFamily.legend,
    titleSize: chartTheme.titleSize,
    labelSize: chartTheme.labelSize,
    axisSize: chartTheme.axisSize,
    legendSize: chartTheme.legendSize,
    titleColor,
    labelColor,
    axisColor,
    legendColor,
    gridColor,
    gridWidth: chartTheme.gridWidth ?? 0.75,
    ...(chartTheme.gridDasharray !== undefined ? { gridDasharray: chartTheme.gridDasharray } : {}),
    gridVisible: chartTheme.gridVisible ?? true,
    chartArea: resolveSurface(chartTheme.chartArea),
    plotArea: resolveSurface(chartTheme.plotArea),
    axes: {
      category: resolveAxis(chartTheme.axes?.category, axisColor),
      value: resolveAxis(chartTheme.axes?.value, axisColor),
    },
    series: resolvedSeries,
    dataLabels: resolvedLabels,
    roles: {
      title: roleStyle("title", chartTheme.titleSize, titleColor),
      label: roleStyle("label", chartTheme.labelSize, labelColor),
      axis: roleStyle("axis", chartTheme.axisSize, axisColor),
      legend: roleStyle("legend", chartTheme.legendSize, legendColor),
    },
  };
}
