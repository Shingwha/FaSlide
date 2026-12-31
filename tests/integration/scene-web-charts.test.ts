// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { ResolvedChartSpec, ResolvedChartStyle, Scene } from "@faslide/ir";
import { renderScenePage } from "@faslide/scene-web";

function style(overrides: Partial<ResolvedChartStyle> = {}): ResolvedChartStyle {
  const role = (fontFamily: string, size: number, color: string) => ({
    fontFamily,
    size,
    color,
    italic: false,
    underline: false,
    strike: false,
    fontWeight: 400,
    tracking: 0,
  });
  const axis = { visible: true, line: { color: "#334155", width: 1, dash: "solid" as const }, ticks: "outside" as const };
  return {
    fontStack: "body",
    fontFamily: "Body Sans",
    titleFontFamily: "Title Serif",
    labelFontFamily: "Label Sans",
    axisFontFamily: "Axis Sans",
    legendFontFamily: "Legend Sans",
    titleSize: 20,
    labelSize: 12,
    axisSize: 10,
    legendSize: 11,
    titleColor: "#111111",
    labelColor: "#222222",
    axisColor: "#334155",
    legendColor: "#445566",
    gridColor: "#dddddd",
    gridWidth: 0.75,
    gridVisible: true,
    chartArea: { fill: null, stroke: null, shadow: null },
    plotArea: { fill: null, stroke: null, shadow: null },
    axes: { category: axis, value: axis },
    series: { fill: null, stroke: null, lineWidth: 2.5, gapWidth: 60, overlap: 0, markerSymbol: "circle", markerSize: 6 },
    dataLabels: { showValue: true, showCategoryName: false, showSeriesName: false, showPercent: false, showBubbleSize: false },
    roles: {
      title: role("Title Serif", 20, "#111111"),
      label: role("Label Sans", 12, "#222222"),
      axis: role("Axis Sans", 10, "#334155"),
      legend: role("Legend Sans", 11, "#445566"),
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

function renderChart(chartSpec: ResolvedChartSpec, size = { width: 400, height: 280 }) {
  const scene: Scene = {
    schema: 2,
    name: "Chart Test",
    size,
    meta: { title: "Chart Test" },
    fontEmbedding: "subset",
    assets: { fonts: {}, images: {} },
    pages: [{
      id: "page",
      index: 0,
      background: [{ kind: "solid", color: "#ffffff" }],
      nodes: [{
        id: "chart",
        kind: "chart",
        frame: { x: 0, y: 0, width: size.width, height: size.height },
        layer: "content",
        opacity: 1,
        chart: chartSpec,
      }],
    }],
  };
  const page = renderScenePage(scene, 0);
  const svg = page.querySelector(".sf-chart-svg") as SVGSVGElement;
  const texts = [...svg.querySelectorAll("text")];
  return {
    svg,
    texts,
    text: (content: string) => texts.find((node) => node.textContent === content),
    label: (content: string) => texts.find((node) => node.textContent === content && (node.getAttribute("font-family") ?? "").includes("__faslide_scene_Label Sans__")),
    rects: [...svg.querySelectorAll("rect")],
    lines: [...svg.querySelectorAll("line")],
  };
}

function hasStroke(node: Element, color: string): boolean {
  return node.getAttribute("stroke") === color;
}

describe("scene-web chart preview", () => {
  it("renders doughnut percent labels centred in the ring and uses the legend colour", () => {
    const spec = chart(
      {
        type: "doughnut",
        categories: ["Climate", "Hotels", "Romance", "Cost"],
        series: [{ name: "Share", values: [38, 27, 21, 14], color: "#8c2b1e" }],
        sliceColors: ["#8c2b1e", "#17293f", "#b4863c", "#5a6b57"],
        showLegend: true,
        legendPosition: "bottom",
        showDataLabels: true,
      },
      {
        labelColor: "#ffffff",
        dataLabels: { showValue: false, showPercent: true, showCategoryName: false, showSeriesName: false, showBubbleSize: false, numberFormat: "percent" },
      },
    );
    const view = renderChart(spec);
    for (const content of ["38%", "27%", "21%", "14%"]) {
      const node = view.label(content)!;
      expect(node, content).toBeTruthy();
      const x = Number(node.getAttribute("x"));
      const y = Number(node.getAttribute("y"));
      // Centre of the doughnut ring (legend at the bottom): labels stay inside the outer radius.
      expect(Math.hypot(x - 200, y - 128.45)).toBeLessThan(100);
      expect(node.getAttribute("fill")).toBe("#ffffff");
    }
    expect(view.text("38")).toBeUndefined();
    const legend = view.text("Climate")!;
    expect(legend.getAttribute("fill")).toBe("#445566");
    expect(legend.getAttribute("font-family")).toContain("__faslide_scene_Legend Sans__");
  });

  it("honours axis visibility, axis lines, ticks, gridlines and the value axis title", () => {
    const tallVertical = (lines: Element[]) =>
      lines.filter((line) => line.getAttribute("x1") === line.getAttribute("x2") && Math.abs(Number(line.getAttribute("y2")) - Number(line.getAttribute("y1"))) > 50);

    const hidden = renderChart(chart({ showDataLabels: false }, { axes: { category: style().axes.category, value: { visible: false, line: null, ticks: "none" } } }));
    expect(hidden.text("0")).toBeUndefined();
    expect(hidden.text("1")).toBeUndefined();
    expect(hidden.text("A")).toBeTruthy();
    expect(tallVertical(hidden.lines)).toHaveLength(0);

    const noValueLine = renderChart(chart({ showDataLabels: false }, { axes: { category: style().axes.category, value: { visible: true, line: null, ticks: "outside" } } }));
    expect(noValueLine.text("0")).toBeTruthy();
    expect(tallVertical(renderChart(chart({ showDataLabels: false })).lines)).toHaveLength(1);
    expect(tallVertical(noValueLine.lines)).toHaveLength(0);

    const noTicks = renderChart(chart({ showDataLabels: false }, { axes: { category: { ...style().axes.category, ticks: "none" }, value: { ...style().axes.value, ticks: "none" } } }));
    expect(noTicks.lines.filter((line) => hasStroke(line, "#334155"))).toHaveLength(2);
    expect(renderChart(chart({ showDataLabels: false })).lines.filter((line) => hasStroke(line, "#334155")).length).toBeGreaterThan(2);

    const noGrid = renderChart(chart({ showDataLabels: false }, { gridVisible: false }));
    expect(noGrid.lines.filter((line) => hasStroke(line, "#dddddd"))).toHaveLength(0);
    const dashedGrid = renderChart(chart({ showDataLabels: false }, { gridDasharray: "dash", gridWidth: 1 }));
    const gridLine = dashedGrid.lines.find((line) => hasStroke(line, "#dddddd"))!;
    expect(gridLine.getAttribute("stroke-dasharray")).toBeTruthy();

    const titled = renderChart(chart({ showDataLabels: false, yAxis: { title: "Revenue" } }));
    const title = titled.text("Revenue")!;
    expect(title.getAttribute("transform")).toContain("rotate(-90");
    expect(title.getAttribute("font-family")).toContain("__faslide_scene_Axis Sans__");
  });

  it("applies chart text roles, font isolation and decorations", () => {
    const spec = chart(
      {
        title: "Sales",
        showLegend: true,
        legendPosition: "bottom",
        series: [{ name: "Series One", values: [1, 2], color: "#8c2b1e" }],
      },
      {
        dataLabels: { ...style().dataLabels, position: "center" },
        roles: {
          title: { ...style().roles.title, italic: true },
          label: { ...style().roles.label, tracking: 1.5 },
          axis: style().roles.axis,
          legend: { ...style().roles.legend, fontWeight: 700 },
        },
      },
    );
    const view = renderChart(spec);
    const title = view.text("Sales")!;
    expect(title.getAttribute("font-family")).toContain("__faslide_scene_Title Serif__");
    expect(title.getAttribute("font-style")).toBe("italic");
    expect(title.getAttribute("fill")).toBe("#111111");
    const axisLabel = view.text("A")!;
    expect(axisLabel.getAttribute("font-family")).toContain("__faslide_scene_Axis Sans__");
    const dataLabel = view.label("1")!;
    expect(dataLabel.getAttribute("letter-spacing")).toBe("1.5");
    expect(dataLabel.getAttribute("fill")).toBe("#222222");
    const legend = view.text("Series One")!;
    expect(legend.getAttribute("font-family")).toContain("__faslide_scene_Legend Sans__");
    expect(legend.getAttribute("font-weight")).toBe("bold");
  });

  it("draws chart area surfaces", () => {
    const view = renderChart(chart({ showDataLabels: false }, { chartArea: { fill: { kind: "solid", color: "#ffeeaa" }, stroke: null, shadow: null } }));
    const area = view.rects.find((rect) => rect.getAttribute("fill") === "#ffeeaa")!;
    expect(area).toBeTruthy();
    expect(Number(area.getAttribute("width"))).toBe(400);
    expect(Number(area.getAttribute("height"))).toBe(280);
  });

  it("derives bar width from gapWidth and stacks series when overlap is -100", () => {
    const wide = renderChart(chart({ showDataLabels: false }, { series: { ...style().series, gapWidth: 100 } }));
    const bar = wide.rects.find((rect) => rect.getAttribute("fill") === "#8c2b1e")!;
    expect(Number(bar.getAttribute("width"))).toBeCloseTo(80.5, 1);
    expect(bar.getAttribute("rx")).toBeNull();

    const stacked = renderChart(chart(
      {
        showDataLabels: false,
        series: [
          { name: "One", values: [1, 2], color: "#8c2b1e" },
          { name: "Two", values: [3, 4], color: "#17293f" },
        ],
      },
      { series: { ...style().series, gapWidth: 0, overlap: -100 } },
    ));
    const bars = stacked.rects.filter((rect) => ["#8c2b1e", "#17293f"].includes(rect.getAttribute("fill") ?? ""));
    expect(bars).toHaveLength(4);
    expect(bars[0]!.getAttribute("x")).toBe(bars[2]!.getAttribute("x"));
    expect(Number(bars[2]!.getAttribute("y")) + Number(bars[2]!.getAttribute("height"))).toBeCloseTo(Number(bars[0]!.getAttribute("y")), 1);
  });

  it("places data labels according to the planned position", () => {
    const outEnd = renderChart(chart({}, { dataLabels: { ...style().dataLabels, position: "outEnd" } }));
    const center = renderChart(chart({}, { dataLabels: { ...style().dataLabels, position: "center" } }));
    expect(Number(outEnd.label("1")!.getAttribute("y"))).toBeLessThan(Number(center.label("1")!.getAttribute("y")));
  });

  it("lays out a right-hand legend with measured width and keeps the plot clear of it", () => {
    const view = renderChart(chart({
      showLegend: true,
      legendPosition: "right",
      showDataLabels: false,
      series: [{ name: "A very long series name", values: [1, 2], color: "#8c2b1e" }],
    }));
    const legend = view.text("A very long series name")!;
    const bar = view.rects.find((rect) => rect.getAttribute("fill") === "#8c2b1e")!;
    expect(Number(legend.getAttribute("x"))).toBeGreaterThan(200);
    expect(Number(bar.getAttribute("x")) + Number(bar.getAttribute("width"))).toBeLessThan(Number(legend.getAttribute("x")));
  });

  it("draws solid bubbles scaled by area", () => {
    const view = renderChart(chart({
      type: "bubble",
      showDataLabels: false,
      series: [{ name: "S", values: [10], xValues: [5], sizeValues: [100], color: "#8c2b1e" }],
    }));
    const circle = [...view.svg.querySelectorAll("circle")].find((node) => node.getAttribute("fill") === "#8c2b1e")!;
    expect(circle.getAttribute("fill-opacity")).toBeNull();
    expect(Number(circle.getAttribute("r"))).toBeGreaterThan(5);
  });
});
