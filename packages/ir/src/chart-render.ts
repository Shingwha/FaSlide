import type {
  ChartYAxisDef,
  HexColor,
  ResolvedChartDataLabels,
  ResolvedChartSeries,
  ResolvedChartSpec,
  ResolvedChartStyle,
  ResolvedPaint,
  ResolvedStroke,
} from "./types";
import { PIE_PALETTE_META, type ChartWithPieMeta } from "./charts";
import { contrastRatio, mixColors, normalizeHex } from "./theme/color";

/**
 * Shared chart render rules consumed by both the PPTX writer and the web preview.
 * Keeping them here guarantees that formatting, label content, palette fallbacks and
 * contrast decisions stay identical across output targets.
 */

export type ChartNumberFormat = NonNullable<ChartYAxisDef["numberFormat"]>;

/** Data labels prefer their own numberFormat; otherwise they follow the value axis format. */
export function chartDataLabelFormat(chart: Pick<ResolvedChartSpec, "style" | "yAxis">): ChartNumberFormat | undefined {
  return chart.style.dataLabels.numberFormat ?? chart.yAxis?.numberFormat;
}

export function formatChartDataLabel(value: number, format: ChartNumberFormat | undefined): string {
  if (format === "percent") return `${Number((value * 100).toFixed(1))}%`;
  if (format === "integer") return String(Math.round(value));
  return String(Number(value.toFixed(2)));
}

export function formatChartTick(value: number, format: ChartNumberFormat | undefined, step: number): string {
  if (format === "percent") return `${Number((value * 100).toFixed(1))}%`;
  if (format === "integer") return String(Math.round(value));
  if (Math.abs(step) >= 1 && Math.abs(step - Math.round(step)) < 1e-8) return String(Math.round(value));
  const digits = Math.max(0, Math.min(4, Math.ceil(-Math.log10(Math.abs(step || 1))) + 1));
  return String(Number(value.toFixed(digits)));
}

export interface ChartDataLabelParts {
  value: number;
  category?: string;
  seriesName?: string;
  /** Fraction of the whole (0..1) for pie and doughnut slices. */
  percent?: number;
  /** Raw bubble size for bubble charts. */
  bubbleSize?: number;
}

/** Mirrors the c:show* flags: only enabled fields appear, in PowerPoint's order. */
export function chartDataLabelText(
  labels: ResolvedChartDataLabels,
  format: ChartNumberFormat | undefined,
  parts: ChartDataLabelParts,
): string {
  const out: string[] = [];
  if (labels.showSeriesName && parts.seriesName) out.push(parts.seriesName);
  if (labels.showCategoryName && parts.category) out.push(parts.category);
  if (labels.showValue) out.push(formatChartDataLabel(parts.value, format));
  if (labels.showPercent && parts.percent !== undefined) out.push(formatChartDataLabel(parts.percent, "percent"));
  if (labels.showBubbleSize && parts.bubbleSize !== undefined) out.push(formatChartDataLabel(parts.bubbleSize, format));
  return out.join(", ");
}

const PIE_SHADE_STEPS = [0, 0.2, -0.16, 0.4, -0.32, 0.6, -0.48, 0.78, -0.64] as const;

/**
 * Per-slice colors for pie and doughnut charts: serialized sliceColors first,
 * then the resolved theme palette, then a deterministic shade ramp from the series color.
 */
export function piePointColors(chart: ResolvedChartSpec, count: number): HexColor[] {
  if (count <= 0) return [];
  const base = normalizeHex(chart.series[0]?.color ?? "#145ec7");
  if (Array.isArray(chart.sliceColors) && chart.sliceColors.length > 0) {
    return Array.from({ length: count }, (_, index) => chart.sliceColors![index % chart.sliceColors!.length]!);
  }
  const meta = (chart as ChartWithPieMeta)[PIE_PALETTE_META];
  if (meta) {
    if (meta.explicit) return Array.from({ length: count }, () => base);
    if (meta.palette.length > 0) {
      return Array.from({ length: count }, (_, index) => meta.palette[index % meta.palette.length]!);
    }
  }
  return Array.from({ length: count }, (_, index) => {
    const step = PIE_SHADE_STEPS[index % PIE_SHADE_STEPS.length]!;
    if (step === 0) return base;
    return mixColors(base, step > 0 ? "#ffffff" : "#000000", Math.abs(step));
  });
}

/** Effective series fill: an explicit series.fill override wins over the series color (tint adds 38/255 alpha). */
export function chartSeriesFill(
  chart: Pick<ResolvedChartSpec, "style">,
  series: ResolvedChartSeries,
  fallback: "solid" | "tint" = "solid",
): ResolvedPaint {
  if (chart.style.series.fill) return chart.style.series.fill;
  return { kind: "solid", color: fallback === "tint" ? `${series.color}38` : series.color };
}

/** Effective series stroke: an explicit series.stroke override wins over the series color and lineWidth. */
export function chartSeriesStroke(chart: Pick<ResolvedChartSpec, "style">, series: ResolvedChartSeries): ResolvedStroke {
  return chart.style.series.stroke ?? { color: series.color, width: chart.style.series.lineWidth, dash: "solid" };
}

/** Label color with the stronger contrast against a filled mark (waterfall bars). */
export function chartLabelColorForFill(fill: HexColor, labelColor: HexColor): HexColor {
  return contrastRatio("#FFFFFF", fill) >= contrastRatio(labelColor, fill) ? "#FFFFFF" : labelColor;
}

/**
 * ChartEx tile label color: keep the theme labelColor unless it is the neutral dark baseline
 * and white contrasts better with the root palette (mirrors the chartStyle dataLabel slot).
 */
export function chartExLabelColor(style: ResolvedChartStyle, firstColor: HexColor): HexColor {
  const baseline = "#17272b";
  if (style.labelColor.toLowerCase() === baseline && contrastRatio("#FFFFFF", firstColor) > contrastRatio(baseline, firstColor)) {
    return "#FFFFFF";
  }
  return style.labelColor;
}
