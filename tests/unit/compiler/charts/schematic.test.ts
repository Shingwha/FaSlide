import { testTheme } from "../../../helpers/theme";

import { describe, expect, it } from "vitest";
import type { ChartSpecDef, SceneGroupNode } from "@faslide/core";
import { strFromU8 } from "@faslide/core/zip";
import { resolveChartSpec } from "../../../../packages/compiler/src/charts/index";

import { buildDeckZip } from "./helpers/remaining";

function resolveOk(spec: ChartSpecDef) {
  const result = resolveChartSpec(spec, testTheme, "default");
  if (!result.chart || result.diagnostics.length > 0) {
    throw new Error(result.diagnostics.map((item) => item.message).join("; "));
  }
  return result.chart;
}

const heatmap: ChartSpecDef = {
  type: "heatmap",
  categories: ["Mon", "Tue", "Wed"],
  series: [
    { name: "AM", values: [10, 30, 20] },
    { name: "PM", values: [25, 5, 40] },
  ],
  title: "Heatmap",
  showDataLabels: true,
};

const treemap: ChartSpecDef = {
  type: "treemap",
  categories: ["Direct", "Partner", "Online", "Retail"],
  series: [{ name: "Revenue", values: [40, 25, 20, 15] }],
  title: "Treemap",
};

const sunburst: ChartSpecDef = {
  type: "sunburst",
  categories: ["Q1", "Q2", "Q3", "Q4"],
  series: [
    { name: "North", values: [30, 20, 10, 5] },
    { name: "South", values: [15, 15, 20, 25] },
  ],
  title: "Sunburst",
};

const sankey: ChartSpecDef = {
  type: "sankey",
  categories: ["Ingest", "Transform", "Quality", "Publish"],
  series: [],
  flows: [
    { from: "Ingest", to: "Transform", value: 70 },
    { from: "Ingest", to: "Quality", value: 30 },
    { from: "Transform", to: "Publish", value: 55 },
    { from: "Quality", to: "Publish", value: 25 },
  ],
  title: "Sankey",
};

describe("schematic resolve", () => {
  it.each([
    ["heatmap", heatmap],
    ["treemap", treemap],
    ["sunburst", sunburst],
    ["sankey", sankey],
  ] as const)("%s 解析为 schematic 并带已解析色池", (type, spec) => {
    const chart = resolveOk(spec);
    expect(chart.type).toBe(type);
    expect(chart.representation).toBe("schematic");
    expect(chart.schematicPalette?.categorical.length).toBeGreaterThan(0);
    expect(chart.schematicPalette?.sequential.length).toBeGreaterThan(0);
    expect("yAxis" in chart).toBe(false);
  });

  it("treemap/sunburst 负值被拒绝；sankey 流量端点与正值被校验", () => {
    const bad = [
      { ...treemap, series: [{ name: "A", values: [1, 2, -3, 4] }] },
      { ...treemap, series: [{ name: "A", values: [0, 0, 0, 0] }] },
      { ...sunburst, series: [{ name: "A", values: [1, 2, -3, 4] }] },
      { ...sankey, flows: [{ from: "Ingest", to: "Missing", value: 1 }] },
      { ...sankey, flows: [{ from: "Ingest", to: "Publish", value: 0 }] },
      { ...sankey, flows: [] },
    ];
    for (const spec of bad) {
      const result = resolveChartSpec(spec as ChartSpecDef, testTheme, "default");
      expect(result.chart).toBeNull();
      expect(result.diagnostics.some((item) => item.severity === "error")).toBe(true);
    }
  });
});

describe("schematic compileDeck + writePptx", () => {
  it.each([
    ["heatmap", heatmap],
    ["treemap", treemap],
    ["sunburst", sunburst],
    ["sankey", sankey],
  ] as const)("%s 编译为 Scene 原生形状组并导出可编辑 p:grpSp/p:sp（无 chart 部件）", async (type, spec) => {
    const { compiled, zip } = await buildDeckZip(spec);
    const node = compiled.scene.pages[0]!.nodes[0]! as SceneGroupNode;
    expect(node.kind).toBe("group");
    expect(node.tags).toEqual(expect.arrayContaining(["chart:schematic", `chart:${type}`]));
    expect(node.children.length).toBeGreaterThan(0);
    expect(node.children.every((child) => child.kind === "shape")).toBe(true);
    expect(Object.keys(zip).some((name) => name.startsWith("ppt/charts/"))).toBe(false);
    const slideXml = strFromU8(zip["ppt/slides/slide1.xml"]!);
    expect(slideXml).toContain("<p:grpSp>");
    expect(slideXml).toContain("<p:sp>");
    expect(slideXml).not.toContain("<p:graphicFrame");
    expect(strFromU8(zip["[Content_Types].xml"]!)).not.toContain("drawingml.chart+xml");
  });
});
