import { testTheme } from "../../../helpers/theme";

import { describe, expect, it } from "vitest";
import type { ChartSpecDef, SceneChartNode } from "@faslide/core";
import { resolveChartSpec } from "../../../../packages/compiler/src/charts/index";

import { allNodes, buildDeckZip, partsOf, renderSvg, resolveOk } from "./helpers/remaining";
import { childrenNamed, must, parseXml } from "./helpers/xml";

const decoder = new TextDecoder("utf-8");

function spec(overrides: Partial<ChartSpecDef> = {}): ChartSpecDef {
  return {
    type: "combo",
    categories: ["Q1", "Q2", "Q3", "Q4"],
    series: [
      { name: "Revenue", values: [12, 18, 9, 22], type: "column" },
      { name: "Margin", values: [4, 6, 3, 8], type: "line" },
    ],
    ...overrides,
  };
}

describe("combo resolve", () => {
  it("逐系列 mark 解析；省略时第一列其余折线", () => {
    const chart = resolveOk(spec());
    expect(chart.type).toBe("combo");
    expect(chart.series.map((series) => [series.name, series.markType, series.axis])).toEqual([
      ["Revenue", "column", "primary"],
      ["Margin", "line", "primary"],
    ]);
    expect(chart.representation).toBeUndefined();
  });

  it("显式 column/line/area 混合与 chartType 别名", () => {
    const chart = resolveOk(
      spec({
        series: [
          { name: "Base", values: [10, 12, 11, 14], type: "column" },
          { name: "Trend", values: [11, 13, 13, 16], chartType: "line" },
          { name: "Band", values: [8, 9, 9, 10], type: "area" },
        ],
      }),
    );
    expect(chart.series.map((series) => series.markType)).toEqual(["column", "line", "area"]);
  });

  it("非法 mark、次坐标轴、长度不符明确诊断", () => {
    for (const bad of [
      spec({ series: [{ name: "A", values: [1, 2, 3, 4], type: "bar" as never }] }),
      spec({ series: [{ name: "A", values: [1, 2, 3, 4], axis: "secondary" }] }),
      spec({ series: [{ name: "A", values: [1, 2, 3] }] }),
    ]) {
      const result = resolveChartSpec(bad, testTheme, "default");
      expect(result.chart).toBeNull();
      expect(result.diagnostics.some((item) => item.severity === "error")).toBe(true);
    }
  });
});

describe("combo ChartML", () => {
  it("barChart + lineChart + areaChart 共享同一对 axId，系列 idx 保持全局顺序", () => {
    const parts = partsOf(
      spec({
        series: [
          { name: "Base", values: [10, 12, 11, 14], type: "column" },
          { name: "Trend", values: [11, 13, 13, 16], type: "line" },
          { name: "Band", values: [8, 9, 9, 10], type: "area" },
        ],
      }),
    );
    const plot = must(must(parseXml(parts.chartXml), "c:chart"), "c:plotArea");
    expect(plot.children.map((item) => item.name)).toEqual(
      expect.arrayContaining(["c:barChart", "c:lineChart", "c:areaChart", "c:catAx", "c:valAx"]),
    );
    for (const name of ["c:barChart", "c:lineChart", "c:areaChart"]) {
      expect(childrenNamed(must(plot, name), "c:axId").map((item) => item.attrs.val)).toEqual(["1", "2"]);
    }
    const lineSeries = childrenNamed(must(plot, "c:lineChart"), "c:ser");
    expect(lineSeries).toHaveLength(1);
    expect(must(lineSeries[0]!, "c:idx").attrs.val).toBe("1");
    expect(must(lineSeries[0]!, "c:tx").children[0]!.children.find((item) => item.name === "c:f")!.text).toBe("Sheet1!$C$1");
  });
});

describe("combo Scene SVG + PPTX", () => {
  it("SVG 同时绘制柱、折线与面积", () => {
    const root = renderSvg(
      spec({
        series: [
          { name: "Base", values: [10, 12, 11, 14], type: "column" },
          { name: "Trend", values: [11, 13, 13, 16], type: "line" },
          { name: "Band", values: [8, 9, 9, 10], type: "area" },
        ],
        showDataLabels: true,
      }),
    );
    const nodes = allNodes(root);
    expect(
      nodes.filter((node) => node.tagName === "rect" && Number(node.attrs.width) > 20 && node.attrs.fill === "#2b6b78"),
    ).toHaveLength(4);
    expect(nodes.filter((node) => node.tagName === "path" && node.attrs.stroke === "#b56a28")).toHaveLength(1);
    expect(nodes.filter((node) => node.tagName === "path" && node.attrs.fill === "#6a5b8e")).toHaveLength(1);
    expect(nodes.filter((node) => node.tagName === "circle" && node.attrs.fill === "#b56a28")).toHaveLength(4);
  });

  it("compileDeck + writePptx 生成组合 ChartML 与内嵌 xlsx", async () => {
    const { compiled, zip } = await buildDeckZip(spec());
    const sceneNode = compiled.scene.pages[0]!.nodes[0]! as SceneChartNode;
    expect(sceneNode.kind).toBe("chart");
    expect(sceneNode.chart.type).toBe("combo");
    const chartXml = decoder.decode(zip["ppt/charts/chart1.xml"]!);
    expect(chartXml).toContain("<c:barChart>");
    expect(chartXml).toContain("<c:lineChart>");
    expect(chartXml).toContain("<c:catAx>");
    expect(chartXml).toContain("<c:valAx>");
    expect(zip["ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx"]).toBeDefined();
  });
});
