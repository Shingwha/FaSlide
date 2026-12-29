import { describe, expect, it } from "vitest";
import type { ResolvedChartSpec, ResolvedChartStyle } from "@faslide/ir";
import {
  PIE_PALETTE_META,
  chartDataLabelFormat,
  chartDataLabelText,
  chartExLabelColor,
  chartLabelColorForFill,
  chartSeriesFill,
  chartSeriesStroke,
  formatChartDataLabel,
  formatChartTick,
  piePointColors,
} from "@faslide/ir";

function style(overrides: Partial<ResolvedChartStyle> = {}): ResolvedChartStyle {
  const role = (size: number, color: string) => ({
    fontFamily: "Base",
    size,
    color,
    italic: false,
    underline: false,
    strike: false,
    fontWeight: 400,
    tracking: 0,
  });
  return {
    fontStack: "body",
    fontFamily: "Base",
    titleFontFamily: "Base",
    labelFontFamily: "Base",
    axisFontFamily: "Base",
    legendFontFamily: "Base",
    titleSize: 20,
    labelSize: 13,
    axisSize: 11,
    legendSize: 11,
    titleColor: "#111111",
    labelColor: "#17272b",
    axisColor: "#52606a",
    legendColor: "#17272b",
    gridColor: "#dddddd",
    gridWidth: 0.75,
    gridVisible: true,
    chartArea: { fill: null, stroke: null, shadow: null },
    plotArea: { fill: null, stroke: null, shadow: null },
    axes: {
      category: { visible: true, line: null, ticks: "outside" },
      value: { visible: true, line: null, ticks: "outside" },
    },
    series: { fill: null, stroke: null, lineWidth: 2, gapWidth: 150, overlap: 0, markerSymbol: "circle", markerSize: 6 },
    dataLabels: { showValue: true, showCategoryName: false, showSeriesName: false, showPercent: false, showBubbleSize: false },
    roles: {
      title: role(20, "#111111"),
      label: role(13, "#17272b"),
      axis: role(11, "#52606a"),
      legend: role(11, "#17272b"),
    },
    ...overrides,
  };
}

function chart(overrides: Partial<ResolvedChartSpec> = {}, styleOverrides: Partial<ResolvedChartStyle> = {}): ResolvedChartSpec {
  return {
    type: "column",
    categories: ["A", "B"],
    series: [{ name: "Value", values: [1, 2], color: "#8c2b1e" }],
    showLegend: false,
    legendPosition: "bottom",
    showDataLabels: true,
    style: style(styleOverrides),
    ...overrides,
  };
}

describe("shared chart render helpers", () => {
  it("formats data labels and ticks with one rule set", () => {
    expect(formatChartDataLabel(0.384, "percent")).toBe("38.4%");
    expect(formatChartDataLabel(12.6, "integer")).toBe("13");
    expect(formatChartDataLabel(1.234, "number")).toBe("1.23");
    expect(formatChartDataLabel(5, undefined)).toBe("5");
    expect(formatChartTick(0.5, undefined, 0.5)).toBe("0.5");
    expect(formatChartTick(1.5, "number", 0.5)).toBe("1.5");
    expect(formatChartTick(2, "integer", 1)).toBe("2");
  });

  it("prefers the data label number format over the axis format", () => {
    const base = chart({ yAxis: { numberFormat: "integer" } });
    expect(chartDataLabelFormat(base)).toBe("integer");
    const overridden = chart(
      { yAxis: { numberFormat: "integer" } },
      { dataLabels: { ...style().dataLabels, numberFormat: "percent" } },
    );
    expect(chartDataLabelFormat(overridden)).toBe("percent");
  });

  it("builds data label text from the show flags only", () => {
    const labels = style().dataLabels;
    expect(chartDataLabelText({ ...labels, showValue: false, showPercent: true }, "percent", { value: 38, percent: 0.38 })).toBe("38%");
    expect(
      chartDataLabelText({ ...labels, showCategoryName: true, showSeriesName: true }, "integer", {
        value: 12,
        category: "A",
        seriesName: "Value",
      }),
    ).toBe("Value, A, 12");
    expect(
      chartDataLabelText({ ...labels, showCategoryName: true, showSeriesName: true, showPercent: true, showBubbleSize: true }, "number", {
        value: 12,
        category: "A",
        seriesName: "Value",
        percent: 0.38,
        bubbleSize: 20,
      }),
    ).toBe("Value, A, 12, 38%, 20");
    expect(
      chartDataLabelText({ ...labels, showValue: false, showCategoryName: false, showSeriesName: false, showPercent: false, showBubbleSize: false }, undefined, { value: 12 }),
    ).toBe("");
  });

  it("resolves pie colors from sliceColors, palette metadata, then a shade ramp", () => {
    const pie = chart({ type: "pie", series: [{ name: "Share", values: [1, 2, 3], color: "#112233" }], sliceColors: ["#aa0000", "#00aa00", "#0000aa"] });
    expect(piePointColors(pie, 3)).toEqual(["#aa0000", "#00aa00", "#0000aa"]);

    const explicit = { ...chart({ type: "pie", series: [{ name: "Share", values: [1, 2], color: "#112233" }] }), [PIE_PALETTE_META]: { palette: [], explicit: true } } as ResolvedChartSpec;
    expect(piePointColors(explicit, 2)).toEqual(["#112233", "#112233"]);

    const palette = { ...chart({ type: "pie", series: [{ name: "Share", values: [1, 2, 3], color: "#112233" }] }), [PIE_PALETTE_META]: { palette: ["#aa0000", "#00aa00"], explicit: false } } as ResolvedChartSpec;
    expect(piePointColors(palette, 3)).toEqual(["#aa0000", "#00aa00", "#aa0000"]);

    const ramp = piePointColors(chart({ type: "pie", series: [{ name: "Share", values: [1, 2], color: "#112233" }] }), 2);
    expect(ramp[0]).toBe("#112233");
    expect(ramp[1]).not.toBe("#112233");
  });

  it("resolves effective series fill and stroke overrides", () => {
    const series = { name: "Value", values: [1, 2], color: "#8c2b1e" };
    expect(chartSeriesFill(chart(), series)).toEqual({ kind: "solid", color: "#8c2b1e" });
    expect(chartSeriesFill(chart(), series, "tint")).toEqual({ kind: "solid", color: "#8c2b1e38" });
    const override = chart({}, { series: { ...style().series, fill: { kind: "solid", color: "#123456" }, stroke: { color: "#654321", width: 3, dash: "dash" } } });
    expect(chartSeriesFill(override, series)).toEqual({ kind: "solid", color: "#123456" });
    expect(chartSeriesStroke(override, series)).toEqual({ color: "#654321", width: 3, dash: "dash" });
    expect(chartSeriesStroke(chart(), series)).toEqual({ color: "#8c2b1e", width: 2, dash: "solid" });
  });

  it("keeps label contrast and ChartEx label rules consistent", () => {
    expect(chartLabelColorForFill("#8c2b1e", "#17272b")).toBe("#FFFFFF");
    expect(chartLabelColorForFill("#f6f1e7", "#17272b")).toBe("#17272b");
    expect(chartExLabelColor(style(), "#8c2b1e")).toBe("#FFFFFF");
    expect(chartExLabelColor(style(), "#f6f1e7")).toBe("#17272b");
    expect(chartExLabelColor(style({ labelColor: "#ff00aa" }), "#8c2b1e")).toBe("#ff00aa");
  });
});
