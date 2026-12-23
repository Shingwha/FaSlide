import type { ResolvedChartSpec } from "./types";

export * from "./chart-contract";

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
