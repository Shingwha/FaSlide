import type { ResolvedChartDataLabels, ResolvedChartSeries, ResolvedChartSpec } from "./types";

export type ChartDataLabelPosition = NonNullable<ResolvedChartDataLabels["position"]>;

const BAR_LABEL_POSITIONS: ReadonlySet<ChartDataLabelPosition> = new Set(["outEnd", "inEnd", "center", "insideBase"]);
const LINE_LABEL_POSITIONS: ReadonlySet<ChartDataLabelPosition> = new Set(["t", "center"]);
const PIE_LABEL_POSITIONS: ReadonlySet<ChartDataLabelPosition> = new Set(["outEnd", "inEnd", "center"]);
const DOUGHNUT_LABEL_POSITIONS: ReadonlySet<ChartDataLabelPosition> = new Set(["inEnd", "center"]);
const ALL_LABEL_POSITIONS: ReadonlySet<ChartDataLabelPosition> = new Set(["outEnd", "inEnd", "center", "insideBase", "t"]);

function intersectPositions(
  left: ReadonlySet<ChartDataLabelPosition>,
  right: ReadonlySet<ChartDataLabelPosition>,
): ReadonlySet<ChartDataLabelPosition> {
  return new Set([...left].filter((position) => right.has(position)));
}

/** PowerPoint accepts different data-label positions for different native chart families. */
export function allowedChartDataLabelPositions(
  chart: Pick<ResolvedChartSpec, "type" | "series">,
): ReadonlySet<ChartDataLabelPosition> {
  switch (chart.type) {
    case "column":
    case "bar":
      return BAR_LABEL_POSITIONS;
    case "line":
    case "area":
    case "scatter":
    case "bubble":
    case "radar":
    case "candlestick":
      return LINE_LABEL_POSITIONS;
    case "pie":
      return PIE_LABEL_POSITIONS;
    case "doughnut":
      return DOUGHNUT_LABEL_POSITIONS;
    case "waterfall":
      return ALL_LABEL_POSITIONS;
    case "combo": {
      let allowed: ReadonlySet<ChartDataLabelPosition> = ALL_LABEL_POSITIONS;
      chart.series.forEach((series: ResolvedChartSeries, index: number) => {
        const mark = series.markType ?? (index === 0 ? "column" : "line");
        allowed = intersectPositions(allowed, mark === "column" ? BAR_LABEL_POSITIONS : LINE_LABEL_POSITIONS);
      });
      return allowed;
    }
  }
}

export function isChartDataLabelPositionAllowed(
  chart: Pick<ResolvedChartSpec, "type" | "series">,
  position: ChartDataLabelPosition,
): boolean {
  return allowedChartDataLabelPositions(chart).has(position);
}

/** Map the public semantic position names to ChartML ST_DLblPos values. */
export function ooxmlChartDataLabelPosition(position: ChartDataLabelPosition): string {
  if (position === "center") return "ctr";
  if (position === "insideBase") return "inBase";
  return position;
}

/**
 * Non-enumerable metadata attached during chart resolution for per-slice pie colors.
 * The serialized chart shape stays unchanged; the writer falls back to deterministic
 * series-derived colors when metadata is absent.
 */
export interface PiePaletteMeta {
  /** Categorical theme colors normalized to lowercase #rrggbb, one per category. */
  readonly palette: readonly string[];
  /** True when the author set series[0].color, giving the whole pie one color. */
  readonly explicit: boolean;
}

export const PIE_PALETTE_META: unique symbol = Symbol("faslide.charts.piePalette");

export type ChartWithPieMeta = ResolvedChartSpec & {
  readonly [PIE_PALETTE_META]?: PiePaletteMeta;
};

/**
 * Normalize bubble sizes against the global maximum: the largest area is 100,
 * positive values keep at least 2, zero stays 0, and all results use up to three decimals
 * so ChartML caches and xlsx cells carry the same numbers.
 */
export function bubbleAreaSizes(sizeSeries: ReadonlyArray<readonly number[] | undefined>): number[][] {
  let max = 0;
  for (const sizes of sizeSeries) {
    for (const value of sizes ?? []) if (Number.isFinite(value) && value > max) max = value;
  }
  return sizeSeries.map((sizes) =>
    (sizes ?? []).map((value) => {
      if (!Number.isFinite(value) || value <= 0 || max <= 0) return 0;
      return Math.max(2, Math.round((100 * value / max) * 1000) / 1000);
    }),
  );
}

/** Zero-based Sheet1 columns for extended series. */
export interface ExtendedSeriesColumns {
  x?: number;
  y?: number;
  size?: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
}

export function extendedColumnLayout(
  chart: Pick<ResolvedChartSpec, "type" | "series">,
): ExtendedSeriesColumns[] | null {
  if (chart.type === "scatter" || chart.type === "bubble") {
    let next = 0;
    return chart.series.map(() => {
      const columns: ExtendedSeriesColumns = { x: next++, y: next++ };
      if (chart.type === "bubble") columns.size = next++;
      return columns;
    });
  }
  if (chart.type === "candlestick") {
    let next = 1;
    return chart.series.map((series) => {
      const columns: ExtendedSeriesColumns = {};
      if (series.openValues) columns.open = next++;
      columns.high = next++;
      columns.low = next++;
      columns.close = next++;
      return columns;
    });
  }
  return null;
}
