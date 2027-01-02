import { isValidDasharray } from "@faslide/contracts";

import {
  CHART_KEYS,
  CHART_ROLE_NAMES,
  SHAPE_KEYS,
  TABLE_KEYS,
  TEXT_KEYS,
  applyRolePatch,
  completeRole,
  isFiniteNumber,
  isRecord,
  neutralBaseline,
  refInfo,
  reportUnknownKeys,
  resolveColorIn,
  resolveFontStackIn,
  resolveInsetsIn,
  resolveNumberIn,
  type AuthorThemeContext,
  type ChartRoleName,
  type CompleteTypeStyle,
  type NormalizedChartStyle,
  type NormalizedChartSurface,
  type NormalizedShapeStyle,
  type NormalizedTableStyle,
  type StyleLocation,
  type TextStylePatch,
  type ValueMode,
} from "./context";
import {
  cloneChartStyle,
  cloneShapeStyle,
  cloneTableStyle,
  normalizeFillIn,
  normalizeGlowIn,
  normalizeShadowIn,
  normalizeStrokeIn,
  rolePatch,
} from "./values";

export function normalizeFontSize(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): number | undefined {
  if (!isFiniteNumber(value) || value <= 0) {
    ctx.diag("VALUE_INVALID", `${where} must be a positive finite number.`, at, where);
    return undefined;
  }
  return value;
}

export function normalizeLetterSpacing(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): number | undefined {
  if (!isFiniteNumber(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a finite number.`, at, where);
    return undefined;
  }
  return value;
}

export function normalizeFontWeight(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation): number | undefined {
  if (value === "normal") return 400;
  if (value === "bold") return 700;
  if (isFiniteNumber(value) && value >= 100 && value <= 900) return value;
  ctx.diag("VALUE_INVALID", `${where} must be "normal", "bold", or a number from 100 through 900.`, at, where);
  return undefined;
}

function parseTextPatch(ctx: AuthorThemeContext, input: Record<string, unknown>, where: string, mode: ValueMode, at?: StyleLocation): TextStylePatch {
  reportUnknownKeys(ctx, input, TEXT_KEYS, where, at);
  const patch: TextStylePatch = {};
  if (input.fontFamily !== undefined) {
    const font = resolveFontStackIn(ctx, input.fontFamily, `${where}.fontFamily`, mode, at);
    if (font !== undefined) patch.font = font;
  }
  if (input.fontSize !== undefined) {
    const size = normalizeFontSize(ctx, input.fontSize, `${where}.fontSize`, at);
    if (size !== undefined) patch.size = size;
  }
  if (input.lineHeight !== undefined) {
    if (!isFiniteNumber(input.lineHeight) || input.lineHeight <= 0) ctx.diag("VALUE_INVALID", `${where}.lineHeight must be a positive finite number.`, at, where);
    else patch.lineHeight = input.lineHeight;
  }
  if (input.letterSpacing !== undefined) {
    const tracking = normalizeLetterSpacing(ctx, input.letterSpacing, `${where}.letterSpacing`, at);
    if (tracking !== undefined) patch.tracking = tracking;
  }
  if (input.color !== undefined) {
    const color = resolveColorIn(ctx, input.color, `${where}.color`, mode, at);
    if (color !== undefined) patch.color = color;
  }
  if (input.fontStyle !== undefined) {
    if (input.fontStyle === "normal") patch.italic = false;
    else if (input.fontStyle === "italic") patch.italic = true;
    else ctx.diag("VALUE_INVALID", `${where}.fontStyle must be "normal" or "italic".`, at, where);
  }
  if (input.textDecoration !== undefined) {
    if (input.textDecoration === "none") {
      patch.underline = false;
      patch.strike = false;
    } else if (input.textDecoration === "underline") {
      patch.underline = true;
      patch.strike = false;
    } else if (input.textDecoration === "line-through") {
      patch.underline = false;
      patch.strike = true;
    } else {
      ctx.diag("VALUE_INVALID", `${where}.textDecoration must be "none", "underline", or "line-through".`, at, where);
    }
  }
  if (input.fontWeight !== undefined) {
    const fontWeight = normalizeFontWeight(ctx, input.fontWeight, `${where}.fontWeight`, at);
    if (fontWeight !== undefined) patch.fontWeight = fontWeight;
  }
  return patch;
}

function namedTextPatch(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): TextStylePatch | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a text style from another theme.`, at, where);
      return undefined;
    }
    if (ref.group !== "textStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a text style reference.`, at, where);
      return undefined;
    }
    const role = ctx.textStyles.get(ref.key);
    if (!role) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown text style ${JSON.stringify(ref.key)}.`, at, where);
      return undefined;
    }
    return rolePatch(role);
  }
  if (typeof value === "string" && mode === "theme") {
    const role = ctx.textStyles.get(value);
    if (!role) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown text style ${JSON.stringify(value)}.`, at, where);
      return undefined;
    }
    return rolePatch(role);
  }
  ctx.diag("VALUE_INVALID", `${where} requires a same-theme text style reference.`, at, where);
  return undefined;
}

export function resolveTextStyleIn(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation, mode: ValueMode = "local"): TextStylePatch | undefined {
  if (value === undefined) return undefined;
  if (refInfo(value) || typeof value === "string") return namedTextPatch(ctx, value, `${where}.base`, mode, at);
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a text style patch or text style reference.`, at, where);
    return undefined;
  }
  let patch: TextStylePatch = {};
  if (value.base !== undefined) patch = namedTextPatch(ctx, value.base, `${where}.base`, mode, at) ?? {};
  return { ...patch, ...parseTextPatch(ctx, value, where, mode, at) };
}

function parseShapeStyle(ctx: AuthorThemeContext, input: Record<string, unknown>, where: string, mode: ValueMode, at?: StyleLocation): NormalizedShapeStyle {
  reportUnknownKeys(ctx, input, SHAPE_KEYS, where, at);
  const out: NormalizedShapeStyle = {};
  if (input.fill !== undefined) {
    const fill = normalizeFillIn(ctx, input.fill, `${where}.fill`, mode, at);
    if (fill !== undefined) out.fill = fill;
  }
  if (input.stroke !== undefined) {
    const stroke = normalizeStrokeIn(ctx, input.stroke, `${where}.stroke`, mode, at);
    if (stroke !== undefined) out.stroke = stroke;
  }
  if (input.boxShadow !== undefined) {
    const shadow = normalizeShadowIn(ctx, input.boxShadow, `${where}.boxShadow`, mode, at);
    if (shadow !== undefined) out.boxShadow = shadow;
  }
  if (input.glow !== undefined) {
    const glow = normalizeGlowIn(ctx, input.glow, `${where}.glow`, mode, at);
    if (glow !== undefined) out.glow = glow;
  }
  if (input.borderRadius !== undefined) {
    const radius = resolveNumberIn(ctx, input.borderRadius, "radii", `${where}.borderRadius`, mode, at);
    if (radius !== undefined) out.borderRadius = radius;
  }
  return out;
}

export function resolveShapeStyleIn(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation, mode: ValueMode = "local"): NormalizedShapeStyle | undefined {
  if (value === undefined) return undefined;
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id) {
      ctx.diag("THEME_REFERENCE_FOREIGN", `${where} references a shape style from another theme.`, at, where);
      return undefined;
    }
    if (ref.group !== "shapeStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a shape style reference.`, at, where);
      return undefined;
    }
    const style = ctx.shapeStyles.get(ref.key);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown shape style ${JSON.stringify(ref.key)}.`, at, where);
      return undefined;
    }
    return cloneShapeStyle(style);
  }
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a shape style patch or reference.`, at, where);
    return undefined;
  }
  let out: NormalizedShapeStyle = {};
  if (value.base !== undefined) {
    const base = namedShapeStyle(ctx, value.base, `${where}.base`, mode, at);
    if (base) out = cloneShapeStyle(base);
  }
  return { ...out, ...parseShapeStyle(ctx, value, where, mode, at) };
}

function namedShapeStyle(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): NormalizedShapeStyle | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id || ref.group !== "shapeStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme shape style reference.`, at, where);
      return undefined;
    }
    const style = ctx.shapeStyles.get(ref.key);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown shape style ${JSON.stringify(ref.key)}.`, at, where);
      return undefined;
    }
    return cloneShapeStyle(style);
  }
  if (typeof value === "string" && mode === "theme") {
    const style = ctx.shapeStyles.get(value);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown shape style ${JSON.stringify(value)}.`, at, where);
      return undefined;
    }
    return cloneShapeStyle(style);
  }
  ctx.diag("VALUE_INVALID", `${where} requires a same-theme shape style reference.`, at, where);
  return undefined;
}

export function neutralTableStyle(): NormalizedTableStyle {
  return {
    headerFill: { kind: "solid", color: "#2456d6" },
    headerRoleKey: "__tableHeaderBaseline",
    bodyFill: { kind: "solid", color: "#ffffff" },
    bodyRoleKey: "__baseline",
    stripeFill: { kind: "solid", color: "#f6f7f9" },
    stripeRows: false,
    border: { color: "#d5cdbd", width: 1, dash: "solid" },
    padding: { top: 10, right: 14, bottom: 10, left: 14 },
  };
}

function tableRole(ctx: AuthorThemeContext, value: unknown, fallback: CompleteTypeStyle, where: string, mode: ValueMode, at?: StyleLocation): CompleteTypeStyle {
  if (value === undefined) return completeRole(fallback);
  const patch = resolveTextStyleIn(ctx, value, where, at, mode);
  return patch ? applyRolePatch(fallback, patch) : completeRole(fallback);
}

function parseTableStyle(ctx: AuthorThemeContext, input: Record<string, unknown>, where: string, mode: ValueMode, at?: StyleLocation): NormalizedTableStyle {
  reportUnknownKeys(ctx, input, TABLE_KEYS, where, at);
  const out = neutralTableStyle();
  if (input.header !== undefined) {
    if (!isRecord(input.header)) ctx.diag("VALUE_INVALID", `${where}.header must be an object.`, at, where);
    else {
      reportUnknownKeys(ctx, input.header, ["fill", "textStyle"], `${where}.header`, at);
      if (input.header.fill !== undefined) {
        const fill = normalizeFillIn(ctx, input.header.fill, `${where}.header.fill`, mode, at);
        if (fill !== undefined) out.headerFill = fill;
      }
      if (input.header.textStyle !== undefined) {
        const fallback = completeRole(ctx.theme.type[out.headerRoleKey] ?? { ...neutralBaseline(), color: "#ffffff" });
        out.headerRoleKey = ctx.registerRole(tableRole(ctx, input.header.textStyle, fallback, `${where}.header.textStyle`, mode, at));
      }
    }
  }
  if (input.body !== undefined) {
    if (!isRecord(input.body)) ctx.diag("VALUE_INVALID", `${where}.body must be an object.`, at, where);
    else {
      reportUnknownKeys(ctx, input.body, ["fill", "textStyle", "stripeFill", "stripeRows"], `${where}.body`, at);
      if (input.body.fill !== undefined) {
        const fill = normalizeFillIn(ctx, input.body.fill, `${where}.body.fill`, mode, at);
        if (fill !== undefined) out.bodyFill = fill;
      }
      if (input.body.textStyle !== undefined) {
        const fallback = completeRole(ctx.theme.type[out.bodyRoleKey] ?? neutralBaseline());
        out.bodyRoleKey = ctx.registerRole(tableRole(ctx, input.body.textStyle, fallback, `${where}.body.textStyle`, mode, at));
      }
      if (input.body.stripeFill !== undefined) {
        const fill = normalizeFillIn(ctx, input.body.stripeFill, `${where}.body.stripeFill`, mode, at);
        if (fill !== undefined) out.stripeFill = fill;
      }
      if (input.body.stripeRows !== undefined) {
        if (typeof input.body.stripeRows !== "boolean") ctx.diag("VALUE_INVALID", `${where}.body.stripeRows must be a boolean.`, at, where);
        else out.stripeRows = input.body.stripeRows;
      }
    }
  }
  if (input.border !== undefined) {
    const border = normalizeStrokeIn(ctx, input.border, `${where}.border`, mode, at);
    if (border !== undefined) out.border = border ? { color: border.color, width: border.width, dash: border.dash, ...(border.opacity !== undefined ? { opacity: border.opacity } : {}) } : null;
  }
  if (input.padding !== undefined) {
    const padding = resolveInsetsIn(ctx, input.padding, `${where}.padding`, mode, at);
    if (padding !== undefined) out.padding = padding;
  }
  return out;
}

function namedTableStyle(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): NormalizedTableStyle | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id || ref.group !== "tableStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme table style reference.`, at, where);
      return undefined;
    }
    const style = ctx.tableStyles.get(ref.key);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown table style ${JSON.stringify(ref.key)}.`, at, where);
      return undefined;
    }
    return cloneTableStyle(style);
  }
  if (typeof value === "string" && mode === "theme") {
    const style = ctx.tableStyles.get(value);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown table style ${JSON.stringify(value)}.`, at, where);
      return undefined;
    }
    return cloneTableStyle(style);
  }
  ctx.diag("VALUE_INVALID", `${where} requires a same-theme table style reference.`, at, where);
  return undefined;
}

export function resolveTableStyleIn(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation, mode: ValueMode = "local"): NormalizedTableStyle | undefined {
  if (value === undefined) return undefined;
  const ref = refInfo(value);
  if (ref) return namedTableStyle(ctx, value, where, mode, at);
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a table style patch or reference.`, at, where);
    return undefined;
  }
  let out = neutralTableStyle();
  if (value.base !== undefined) out = namedTableStyle(ctx, value.base, `${where}.base`, mode, at) ?? out;
  return parseTableStyle(ctx, value, where, mode, at);
}

function chartBaselineRoles(): Record<ChartRoleName, CompleteTypeStyle> {
  return {
    title: { ...neutralBaseline(), size: 20, color: "#17272b" },
    label: { ...neutralBaseline(), size: 13, color: "#17272b" },
    axis: { ...neutralBaseline(), size: 12, color: "#52606a" },
    legend: { ...neutralBaseline(), size: 13, color: "#17272b" },
  };
}

export function defaultChartStyle(): NormalizedChartStyle {
  return {
    fontStack: "__baseline",
    roles: chartBaselineRoles(),
    gridColor: "#d5cdbd",
    gridWidth: 0.75,
    gridVisible: true,
    chartArea: {},
    plotArea: {},
    axes: {
      category: { visible: true, ticks: "outside" },
      value: { visible: true, ticks: "outside" },
    },
    series: { lineWidth: 2, gapWidth: 150, overlap: 0, markerSymbol: "circle", markerSize: 6 },
    dataLabels: { showValue: true, showCategoryName: false, showSeriesName: false, showPercent: false, showBubbleSize: false },
  };
}

function namedChartStyle(ctx: AuthorThemeContext, value: unknown, where: string, mode: ValueMode, at?: StyleLocation): NormalizedChartStyle | undefined {
  const ref = refInfo(value);
  if (ref) {
    if (ref.themeId !== ctx.definition.id || ref.group !== "chartStyles") {
      ctx.diag("VALUE_INVALID", `${where} requires a same-theme chart style reference.`, at, where);
      return undefined;
    }
    const style = ctx.chartStyles.get(ref.key);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown chart style ${JSON.stringify(ref.key)}.`, at, where);
      return undefined;
    }
    return cloneChartStyle(style);
  }
  if (typeof value === "string" && mode === "theme") {
    const style = ctx.chartStyles.get(value);
    if (!style) {
      ctx.diag("THEME_UNKNOWN_ROLE", `${where} references unknown chart style ${JSON.stringify(value)}.`, at, where);
      return undefined;
    }
    return cloneChartStyle(style);
  }
  ctx.diag("VALUE_INVALID", `${where} requires a same-theme chart style reference.`, at, where);
  return undefined;
}

export function resolveChartStyleIn(ctx: AuthorThemeContext, value: unknown, where: string, at?: StyleLocation, mode: ValueMode = "local"): NormalizedChartStyle | undefined {
  if (value === undefined) return undefined;
  const ref = refInfo(value);
  if (ref) return namedChartStyle(ctx, value, where, mode, at);
  if (!isRecord(value)) {
    ctx.diag("VALUE_INVALID", `${where} must be a chart style patch or reference.`, at, where);
    return undefined;
  }
  const out: NormalizedChartStyle = value.base !== undefined
    ? namedChartStyle(ctx, value.base, `${where}.base`, mode, at) ?? defaultChartStyle()
    : defaultChartStyle();
  if (value.palette !== undefined) {
    if (!Array.isArray(value.palette) || value.palette.length === 0) ctx.diag("VALUE_INVALID", `${where}.palette must be a non-empty color array.`, at, where);
    else {
      const palette: string[] = [];
      for (let index = 0; index < value.palette.length; index++) {
        const color = resolveColorIn(ctx, value.palette[index], `${where}.palette[${index}]`, mode, at);
        if (color) palette.push(color);
      }
      out.palette = palette;
    }
  }
  if (value.fontFamily !== undefined) {
    const font = resolveFontStackIn(ctx, value.fontFamily, `${where}.fontFamily`, mode, at);
    if (font) {
      out.fontStack = font;
      for (const role of CHART_ROLE_NAMES) out.roles[role].font = font;
    }
  }
  for (const role of CHART_ROLE_NAMES) {
    if (value[role] === undefined) continue;
    const patch = resolveTextStyleIn(ctx, value[role], `${where}.${role}`, at, mode);
    if (patch) out.roles[role] = applyRolePatch(out.roles[role], patch);
  }
  const parseSurface = (raw: unknown, label: string): NormalizedChartSurface | undefined => {
    if (!isRecord(raw)) {
      ctx.diag("VALUE_INVALID", `${where}.${label} must be an object.`, at, where);
      return undefined;
    }
    reportUnknownKeys(ctx, raw, ["fill", "stroke", "boxShadow"], `${where}.${label}`, at);
    const surface: NormalizedChartSurface = {};
    if (raw.fill !== undefined) {
      const fill = normalizeFillIn(ctx, raw.fill, `${where}.${label}.fill`, mode, at);
      if (fill !== undefined) surface.fill = fill;
    }
    if (raw.stroke !== undefined) {
      const stroke = normalizeStrokeIn(ctx, raw.stroke, `${where}.${label}.stroke`, mode, at);
      if (stroke !== undefined) surface.stroke = stroke;
    }
    if (raw.boxShadow !== undefined) {
      const shadow = normalizeShadowIn(ctx, raw.boxShadow, `${where}.${label}.boxShadow`, mode, at);
      if (shadow !== undefined) surface.boxShadow = shadow;
    }
    return surface;
  };
  if (value.chartArea !== undefined) {
    const surface = parseSurface(value.chartArea, "chartArea");
    if (surface) out.chartArea = surface;
  }
  if (value.plotArea !== undefined) {
    const surface = parseSurface(value.plotArea, "plotArea");
    if (surface) out.plotArea = surface;
  }
  if (value.grid !== undefined) {
    if (!isRecord(value.grid)) ctx.diag("VALUE_INVALID", `${where}.grid must be an object.`, at, where);
    else {
      reportUnknownKeys(ctx, value.grid, ["color", "width", "dasharray", "visible"], `${where}.grid`, at);
      if (value.grid.color !== undefined) {
        const color = resolveColorIn(ctx, value.grid.color, `${where}.grid.color`, mode, at);
        if (color) out.gridColor = color;
      }
      if (value.grid.width !== undefined) {
        const width = resolveNumberIn(ctx, value.grid.width, "strokeWidths", `${where}.grid.width`, mode, at);
        if (width !== undefined) out.gridWidth = width;
      }
      if (value.grid.dasharray !== undefined) {
        if (typeof value.grid.dasharray !== "string" || !isValidDasharray(value.grid.dasharray)) ctx.diag("VALUE_INVALID", `${where}.grid.dasharray must be an OOXML preset or numeric dash/gap lengths such as "8 5".`, at, where);
        else out.gridDasharray = value.grid.dasharray;
      }
      if (value.grid.visible !== undefined) {
        if (typeof value.grid.visible !== "boolean") ctx.diag("VALUE_INVALID", `${where}.grid.visible must be a boolean.`, at, where);
        else out.gridVisible = value.grid.visible;
      }
    }
  }
  if (value.axes !== undefined) {
    if (!isRecord(value.axes)) ctx.diag("VALUE_INVALID", `${where}.axes must be an object.`, at, where);
    else {
      reportUnknownKeys(ctx, value.axes, ["category", "value"], `${where}.axes`, at);
      for (const axisName of ["category", "value"] as const) {
        const raw = value.axes[axisName];
        if (raw === undefined) continue;
        if (!isRecord(raw)) {
          ctx.diag("VALUE_INVALID", `${where}.axes.${axisName} must be an object.`, at, where);
          continue;
        }
        reportUnknownKeys(ctx, raw, ["visible", "line", "ticks"], `${where}.axes.${axisName}`, at);
        const axis = out.axes[axisName];
        if (raw.visible !== undefined) {
          if (typeof raw.visible !== "boolean") ctx.diag("VALUE_INVALID", `${where}.axes.${axisName}.visible must be a boolean.`, at, where);
          else axis.visible = raw.visible;
        }
        if (raw.line !== undefined) {
          const line = normalizeStrokeIn(ctx, raw.line, `${where}.axes.${axisName}.line`, mode, at);
          if (line !== undefined) axis.line = line;
        }
        if (raw.ticks !== undefined) {
          if (raw.ticks !== "none" && raw.ticks !== "outside" && raw.ticks !== "inside") ctx.diag("VALUE_INVALID", `${where}.axes.${axisName}.ticks must be none, outside, or inside.`, at, where);
          else axis.ticks = raw.ticks;
        }
      }
    }
  }
  if (value.series !== undefined) {
    if (!isRecord(value.series)) ctx.diag("VALUE_INVALID", `${where}.series must be an object.`, at, where);
    else {
      reportUnknownKeys(ctx, value.series, ["fill", "stroke", "lineWidth", "dasharray", "gapWidth", "overlap", "marker"], `${where}.series`, at);
      if (value.series.fill !== undefined) {
        const fill = normalizeFillIn(ctx, value.series.fill, `${where}.series.fill`, mode, at);
        if (fill !== undefined) out.series.fill = fill;
      }
      if (value.series.stroke !== undefined) {
        const stroke = normalizeStrokeIn(ctx, value.series.stroke, `${where}.series.stroke`, mode, at);
        if (stroke !== undefined) out.series.stroke = stroke;
      }
      if (value.series.lineWidth !== undefined) {
        const width = resolveNumberIn(ctx, value.series.lineWidth, "strokeWidths", `${where}.series.lineWidth`, mode, at);
        if (width !== undefined) out.series.lineWidth = width;
      }
      if (value.series.dasharray !== undefined) {
        if (typeof value.series.dasharray !== "string" || !isValidDasharray(value.series.dasharray)) ctx.diag("VALUE_INVALID", `${where}.series.dasharray must be an OOXML preset or numeric dash/gap lengths such as "8 5".`, at, where);
        else out.series.dasharray = value.series.dasharray;
      }
      if (value.series.gapWidth !== undefined) {
        if (!isFiniteNumber(value.series.gapWidth) || value.series.gapWidth < 0 || value.series.gapWidth > 500) ctx.diag("VALUE_INVALID", `${where}.series.gapWidth must be between 0 and 500.`, at, where);
        else out.series.gapWidth = value.series.gapWidth;
      }
      if (value.series.overlap !== undefined) {
        if (!isFiniteNumber(value.series.overlap) || value.series.overlap < -100 || value.series.overlap > 100) ctx.diag("VALUE_INVALID", `${where}.series.overlap must be between -100 and 100.`, at, where);
        else out.series.overlap = value.series.overlap;
      }
      if (value.series.marker !== undefined) {
        if (!isRecord(value.series.marker)) ctx.diag("VALUE_INVALID", `${where}.series.marker must be an object.`, at, where);
        else {
          reportUnknownKeys(ctx, value.series.marker, ["symbol", "size"], `${where}.series.marker`, at);
          if (value.series.marker.symbol !== undefined) {
            const symbol = value.series.marker.symbol;
            if (symbol !== "circle" && symbol !== "square" && symbol !== "diamond" && symbol !== "triangle" && symbol !== "none") ctx.diag("VALUE_INVALID", `${where}.series.marker.symbol is invalid.`, at, where);
            else out.series.markerSymbol = symbol;
          }
          if (value.series.marker.size !== undefined) {
            if (!isFiniteNumber(value.series.marker.size) || value.series.marker.size < 2 || value.series.marker.size > 72) ctx.diag("VALUE_INVALID", `${where}.series.marker.size must be between 2 and 72.`, at, where);
            else out.series.markerSize = value.series.marker.size;
          }
        }
      }
    }
  }
  if (value.dataLabels !== undefined) {
    if (!isRecord(value.dataLabels)) ctx.diag("VALUE_INVALID", `${where}.dataLabels must be an object.`, at, where);
    else {
      reportUnknownKeys(ctx, value.dataLabels, ["position", "showValue", "showCategoryName", "showSeriesName", "showPercent", "showBubbleSize", "numberFormat"], `${where}.dataLabels`, at);
      if (value.dataLabels.position !== undefined) {
        const position = value.dataLabels.position;
        if (position !== "outEnd" && position !== "inEnd" && position !== "center" && position !== "insideBase" && position !== "t") ctx.diag("VALUE_INVALID", `${where}.dataLabels.position is invalid.`, at, where);
        else out.dataLabels.position = position;
      }
      for (const key of ["showValue", "showCategoryName", "showSeriesName", "showPercent", "showBubbleSize"] as const) {
        if (value.dataLabels[key] !== undefined) {
          if (typeof value.dataLabels[key] !== "boolean") ctx.diag("VALUE_INVALID", `${where}.dataLabels.${key} must be a boolean.`, at, where);
          else out.dataLabels[key] = value.dataLabels[key];
        }
      }
      if (value.dataLabels.numberFormat !== undefined) {
        const format = value.dataLabels.numberFormat;
        if (format !== "number" && format !== "percent" && format !== "integer") ctx.diag("VALUE_INVALID", `${where}.dataLabels.numberFormat is invalid.`, at, where);
        else out.dataLabels.numberFormat = format;
      }
    }
  }
  reportUnknownKeys(ctx, value, CHART_KEYS, where, at);
  return out;
}
