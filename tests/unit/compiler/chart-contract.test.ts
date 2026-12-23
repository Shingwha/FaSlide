import { describe, expect, it } from "vitest";
import {
  CHART_FAMILY_CONTRACTS,
  allowedChartDataLabelPositions,
  getChartFamilyContract,
  planChartDataLabels,
  type ResolvedChartSeries,
  type ResolvedChartType,
} from "@faslide/ir";

const chartTypes = Object.keys(CHART_FAMILY_CONTRACTS) as ResolvedChartType[];

function series(markType?: "column" | "line" | "area"): ResolvedChartSeries {
  return { name: "S", values: [1, 2], color: "#0c6b63", ...(markType ? { markType } : {}) };
}

describe("chart family contracts", () => {
  it("declares a complete contract for every native chart family", () => {
    expect(new Set(chartTypes)).toEqual(
      new Set<ResolvedChartType>([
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
      ]),
    );
  });

  it("keeps default-only chart families free of explicit label positions", () => {
    for (const type of chartTypes) {
      const contract = getChartFamilyContract(type);
      if (contract.labels.positionPolicy === "defaultOnly") {
        expect(contract.labels.allowedPositions, type).toEqual([]);
        expect(contract.labels.implicitPosition, type).toBeUndefined();
      }
    }
  });

  it("preserves the established implicit positions for pie and line", () => {
    expect(getChartFamilyContract("pie").labels.implicitPosition).toBe("outEnd");
    expect(getChartFamilyContract("line").labels.implicitPosition).toBe("t");
    expect(getChartFamilyContract("doughnut").labels.implicitPosition).toBeUndefined();
  });

  it("rejects explicit positions for doughnut charts and falls back to the default", () => {
    for (const position of ["center", "inEnd", "outEnd"] as const) {
      const plan = planChartDataLabels({ type: "doughnut", series: [series()], requestedPosition: position });
      expect(plan).toEqual({
        position: undefined,
        requested: position,
        accepted: false,
        reason: "default-only",
      });
    }

    expect(planChartDataLabels({ type: "doughnut", series: [series()] })).toEqual({
      position: undefined,
      accepted: true,
    });
  });

  it("accepts supported pie and column positions and falls back to pie's implicit outEnd", () => {
    expect(planChartDataLabels({ type: "pie", series: [series()] })).toEqual({
      position: "outEnd",
      accepted: true,
    });
    expect(planChartDataLabels({ type: "pie", series: [series()], requestedPosition: "center" })).toEqual({
      position: "center",
      requested: "center",
      accepted: true,
    });
    expect(planChartDataLabels({ type: "column", series: [series()], requestedPosition: "insideBase" })).toEqual({
      position: "insideBase",
      requested: "insideBase",
      accepted: true,
    });
    expect(planChartDataLabels({ type: "column", series: [series()], requestedPosition: "t" })).toEqual({
      position: undefined,
      requested: "t",
      accepted: false,
      reason: "unsupported-position",
    });
  });

  it("intersects combo label positions by series mark", () => {
    const comboSeries = [series("column"), series("line")];
    expect([...allowedChartDataLabelPositions({ type: "combo", series: comboSeries })]).toEqual(["center"]);
    expect(planChartDataLabels({ type: "combo", series: comboSeries, requestedPosition: "center" })).toEqual({
      position: "center",
      requested: "center",
      accepted: true,
    });
    expect(planChartDataLabels({ type: "combo", series: comboSeries, requestedPosition: "outEnd" })).toEqual({
      position: undefined,
      requested: "outEnd",
      accepted: false,
      reason: "unsupported-position",
    });
  });
});
