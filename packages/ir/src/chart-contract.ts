import type { ResolvedChartDataLabels, ResolvedChartSeries, ResolvedChartSpec, ResolvedChartType } from "./types";

export type ChartDataLabelPosition = NonNullable<ResolvedChartDataLabels["position"]>;
export type ChartDataLabelPositionPolicy = "explicit" | "defaultOnly";
export type ChartDataLabelPositionRule = "static" | "series-mark-intersection";
export type ChartAxisKind = "category" | "xy" | "none";
export type ChartSeriesCardinality = "single" | "multiple";

export interface ChartDataLabelContract {
  /**
   * static: allowedPositions is authoritative.
   * series-mark-intersection: allowed positions depend on each combo series mark.
   */
  readonly positionRule: ChartDataLabelPositionRule;
  readonly positionPolicy: ChartDataLabelPositionPolicy;
  readonly allowedPositions: readonly ChartDataLabelPosition[];
  /** Position to serialize when the author did not request one. */
  readonly implicitPosition?: ChartDataLabelPosition;
}

export interface ChartFamilyContract {
  readonly family: ResolvedChartType;
  readonly axis: ChartAxisKind;
  readonly series: ChartSeriesCardinality;
  readonly labels: ChartDataLabelContract;
}

const BAR_POSITIONS = ["outEnd", "inEnd", "center", "insideBase"] as const satisfies readonly ChartDataLabelPosition[];
const LINE_POSITIONS = ["t", "center"] as const satisfies readonly ChartDataLabelPosition[];
const PIE_POSITIONS = ["outEnd", "inEnd", "center"] as const satisfies readonly ChartDataLabelPosition[];
const ALL_POSITIONS = ["outEnd", "inEnd", "center", "insideBase", "t"] as const satisfies readonly ChartDataLabelPosition[];
const EMPTY_POSITIONS: readonly ChartDataLabelPosition[] = [];

/**
 * Single source of truth for native chart family capabilities.
 *
 * Compiler diagnostics, ChartML serialization, and contract tests all consume this table.
 * Doughnut charts intentionally expose no explicit label position: PowerPoint accepts the
 * default centered labels, but an explicit c:dLblPos with visible labels triggers repair.
 */
export const CHART_FAMILY_CONTRACTS = {
  column: {
    family: "column",
    axis: "category",
    series: "multiple",
    labels: { positionRule: "static", positionPolicy: "explicit", allowedPositions: BAR_POSITIONS },
  },
  bar: {
    family: "bar",
    axis: "category",
    series: "multiple",
    labels: { positionRule: "static", positionPolicy: "explicit", allowedPositions: BAR_POSITIONS },
  },
  line: {
    family: "line",
    axis: "category",
    series: "multiple",
    labels: {
      positionRule: "static",
      positionPolicy: "explicit",
      allowedPositions: LINE_POSITIONS,
      implicitPosition: "t",
    },
  },
  area: {
    family: "area",
    axis: "category",
    series: "multiple",
    labels: { positionRule: "static", positionPolicy: "explicit", allowedPositions: LINE_POSITIONS },
  },
  pie: {
    family: "pie",
    axis: "none",
    series: "single",
    labels: {
      positionRule: "static",
      positionPolicy: "explicit",
      allowedPositions: PIE_POSITIONS,
      implicitPosition: "outEnd",
    },
  },
  doughnut: {
    family: "doughnut",
    axis: "none",
    series: "single",
    labels: {
      positionRule: "static",
      positionPolicy: "defaultOnly",
      allowedPositions: EMPTY_POSITIONS,
    },
  },
  scatter: {
    family: "scatter",
    axis: "xy",
    series: "multiple",
    labels: { positionRule: "static", positionPolicy: "explicit", allowedPositions: LINE_POSITIONS },
  },
  bubble: {
    family: "bubble",
    axis: "xy",
    series: "multiple",
    labels: { positionRule: "static", positionPolicy: "explicit", allowedPositions: LINE_POSITIONS },
  },
  radar: {
    family: "radar",
    axis: "category",
    series: "multiple",
    labels: { positionRule: "static", positionPolicy: "explicit", allowedPositions: LINE_POSITIONS },
  },
  candlestick: {
    family: "candlestick",
    axis: "category",
    series: "multiple",
    labels: { positionRule: "static", positionPolicy: "explicit", allowedPositions: LINE_POSITIONS },
  },
  waterfall: {
    family: "waterfall",
    axis: "category",
    series: "single",
    labels: {
      positionRule: "static",
      positionPolicy: "defaultOnly",
      allowedPositions: EMPTY_POSITIONS,
    },
  },
  combo: {
    family: "combo",
    axis: "category",
    series: "multiple",
    labels: {
      positionRule: "series-mark-intersection",
      positionPolicy: "explicit",
      allowedPositions: EMPTY_POSITIONS,
    },
  },
} as const satisfies Record<ResolvedChartType, ChartFamilyContract>;

/** Widen a literal contract entry to the public contract shape. */
export function getChartFamilyContract(type: ResolvedChartType): ChartFamilyContract {
  return CHART_FAMILY_CONTRACTS[type];
}

function intersectPositions(
  left: ReadonlySet<ChartDataLabelPosition>,
  right: readonly ChartDataLabelPosition[],
): ReadonlySet<ChartDataLabelPosition> {
  return new Set(left.size === 0 ? [] : [...left].filter((position) => right.includes(position)));
}

/** Allowed explicit data-label positions for a resolved chart family. */
export function allowedChartDataLabelPositions(
  chart: Pick<ResolvedChartSpec, "type" | "series">,
): ReadonlySet<ChartDataLabelPosition> {
  const contract = getChartFamilyContract(chart.type);
  if (contract.labels.positionPolicy === "defaultOnly") return new Set();

  if (contract.labels.positionRule === "series-mark-intersection") {
    let allowed: ReadonlySet<ChartDataLabelPosition> = new Set(ALL_POSITIONS);
    chart.series.forEach((series: ResolvedChartSeries, index: number) => {
      const mark = series.markType ?? (index === 0 ? "column" : "line");
      allowed = intersectPositions(allowed, mark === "column" ? BAR_POSITIONS : LINE_POSITIONS);
    });
    return allowed;
  }

  return new Set(contract.labels.allowedPositions);
}

export function isChartDataLabelPositionAllowed(
  chart: Pick<ResolvedChartSpec, "type" | "series">,
  position: ChartDataLabelPosition,
): boolean {
  return allowedChartDataLabelPositions(chart).has(position);
}

export type ChartDataLabelPlanReason = "unsupported-position" | "default-only";

export interface ChartDataLabelPlan {
  /** Position that should be serialized as c:dLblPos, or undefined when no explicit element is valid. */
  readonly position?: ChartDataLabelPosition;
  readonly requested?: ChartDataLabelPosition;
  readonly accepted: boolean;
  readonly reason?: ChartDataLabelPlanReason;
}

/**
 * Resolve the only data-label position decision used by both compiler and writer.
 * A rejected request falls back to the contract's implicit position, if any.
 */
export function planChartDataLabels(input: {
  type: ResolvedChartType;
  series: readonly ResolvedChartSeries[];
  requestedPosition?: ChartDataLabelPosition;
}): ChartDataLabelPlan {
  const contract = getChartFamilyContract(input.type);
  const requested = input.requestedPosition;

  if (!requested) {
    return {
      position: contract.labels.implicitPosition,
      accepted: true,
    };
  }

  if (allowedChartDataLabelPositions({ type: input.type, series: [...input.series] }).has(requested)) {
    return {
      position: requested,
      requested,
      accepted: true,
    };
  }

  return {
    position: contract.labels.implicitPosition,
    requested,
    accepted: false,
    reason: contract.labels.positionPolicy === "defaultOnly" ? "default-only" : "unsupported-position",
  };
}

/** Map the public semantic position names to ChartML ST_DLblPos values. */
export function ooxmlChartDataLabelPosition(position: ChartDataLabelPosition): string {
  if (position === "center") return "ctr";
  if (position === "insideBase") return "inBase";
  return position;
}
