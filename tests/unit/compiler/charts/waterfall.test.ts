import { testTheme } from "../../../helpers/theme";

import { describe, expect, it } from "vitest";
import type { ChartSpecDef, SceneChartNode } from "@faslide/core";
import { unzipSync } from "@faslide/core/zip";
import { resolveChartSpec } from "../../../../packages/compiler/src/charts/index";

import { allNodes, buildDeckZip, partsOf, renderSvg, resolveOk } from "./helpers/remaining";
import { childrenNamed, descendants, must, parseXml } from "./helpers/xml";

const decoder = new TextDecoder("utf-8");

function spec(overrides: Partial<ChartSpecDef> = {}): ChartSpecDef {
  return {
    type: "waterfall",
    categories: ["Start", "Q1", "Q2", "Q3"],
    series: [{ name: "Revenue", values: [120, -30, 45, -15] }],
    ...overrides,
  };
}

describe("waterfall resolve", () => {
  it("单系列增量自动累计为 base/height，负值使用状态色", () => {
    const chart = resolveOk(spec({ showDataLabels: true, title: "瀑布" }));
    expect(chart.type).toBe("waterfall");
    expect(chart.waterfall).toEqual([
      { start: 0, end: 120, delta: 120, base: 0, height: 120, color: "#2b6b78" },
      { start: 120, end: 90, delta: -30, base: 90, height: 30, color: "#97291f" },
      { start: 90, end: 135, delta: 45, base: 90, height: 45, color: "#2b6b78" },
      { start: 135, end: 120, delta: -15, base: 120, height: 15, color: "#97291f" },
    ]);
    expect(chart.representation).toBeUndefined();
    expect(JSON.parse(JSON.stringify(chart))).toEqual(chart);
  });

  it("多系列/非法值/空分类明确诊断", () => {
    for (const bad of [
      spec({ series: [{ name: "A", values: [1, 2, 3, 4] }, { name: "B", values: [1, 2, 3, 4] }] }),
      spec({ series: [{ name: "A", values: [1, Number.NaN, 3, 4] }] }),
      spec({ categories: [] }),
    ]) {
      const result = resolveChartSpec(bad, testTheme, "default");
      expect(result.chart).toBeNull();
      expect(result.diagnostics.some((item) => item.severity === "error")).toBe(true);
    }
  });
});

describe("waterfall ChartML + xlsx", () => {
  it("stacked bar 近似：透明基座、逐点色、带符号标签与列引用", () => {
    const parts = partsOf(spec({ showDataLabels: true }));
    const root = parseXml(parts.chartXml);
    const plot = must(must(root, "c:chart"), "c:plotArea");
    const group = must(plot, "c:barChart");
    expect(must(group, "c:barDir").attrs.val).toBe("col");
    expect(must(group, "c:grouping").attrs.val).toBe("stacked");
    const series = childrenNamed(group, "c:ser");
    expect(series).toHaveLength(2);
    expect(must(series[0]!, "c:spPr").children.map((item) => item.name)).toEqual(["a:noFill"]);
    expect(must(series[1]!, "c:spPr").children.map((item) => item.name)).toEqual(["a:noFill"]);
    const baseRef = must(series[0]!, "c:val").children[0]!;
    expect(baseRef.children.find((item) => item.name === "c:f")!.text).toBe("Sheet1!$B$2:$B$5");
    const heightRef = must(series[1]!, "c:val").children[0]!;
    expect(heightRef.children.find((item) => item.name === "c:f")!.text).toBe("Sheet1!$D$2:$D$5");
    expect(childrenNamed(series[1]!, "c:dPt")).toHaveLength(4);
    const labels = childrenNamed(series[1]!, "c:dLbls")[0]!;
    expect(
      childrenNamed(labels, "c:dLbl").map((label) => descendants(label, "a:t").map((item) => item.text).join("")),
    ).toEqual(["+120", "-30", "+45", "-15"]);
  });

  it("工作簿四列 Category/Base/原始增量/Height 与 ChartML 引用一致", () => {
    const parts = partsOf(spec());
    const entries = Object.fromEntries(Object.entries(unzipSync(parts.workbook)).map(([name, bytes]) => [name, decoder.decode(bytes)]));
    const sst = parseXml(entries["xl/sharedStrings.xml"]!);
    expect(childrenNamed(sst, "si").map((si) => must(si, "t").text)).toEqual([
      "Category",
      "Base",
      "Revenue",
      "Height",
      "Start",
      "Q1",
      "Q2",
      "Q3",
    ]);
    const sheet = parseXml(entries["xl/worksheets/sheet1.xml"]!);
    const rows = childrenNamed(must(sheet, "sheetData"), "row");
    expect(rows).toHaveLength(5);
    const numeric = childrenNamed(rows[2]!, "c").filter((cell) => cell.attrs.t === undefined).map((cell) => must(cell, "v").text);
    expect(numeric).toEqual(["90", "-30", "30"]);
  });
});

describe("waterfall Scene SVG + PPTX", () => {
  it("SVG 绘制 4 根瀑布柱、3 条连接线、带符号标签", () => {
    const root = renderSvg(spec({ showDataLabels: true, title: "瀑布" }));
    const nodes = allNodes(root);
    expect(
      nodes.filter(
        (node) =>
          node.tagName === "rect" &&
          Number(node.attrs.width) > 20 &&
          (node.attrs.fill === "#2b6b78" || node.attrs.fill === "#97291f"),
      ),
    ).toHaveLength(4);
    expect(nodes.filter((node) => node.tagName === "line" && node.attrs["stroke-dasharray"] === "4 3")).toHaveLength(3);
    const texts = nodes.filter((node) => node.tagName === "text").map((node) => node.textContent);
    expect(texts).toEqual(expect.arrayContaining(["瀑布", "Revenue", "Start", "Q1", "+120", "-30", "+45", "-15"]));
  });

  it("compileDeck + writePptx 生成 chart 节点、ChartML、xlsx 与关系", async () => {
    const { compiled, zip } = await buildDeckZip(spec({ showDataLabels: true }));
    const sceneNode = compiled.scene.pages[0]!.nodes[0]! as SceneChartNode;
    expect(sceneNode.kind).toBe("chart");
    expect(sceneNode.chart.type).toBe("waterfall");
    expect(Object.keys(zip)).toEqual(
      expect.arrayContaining([
        "ppt/charts/chart1.xml",
        "ppt/charts/_rels/chart1.xml.rels",
        "ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx",
      ]),
    );
    const chartXml = decoder.decode(zip["ppt/charts/chart1.xml"]!);
    expect(chartXml).toContain("<c:barChart>");
    expect(chartXml).toContain('<c:grouping val="stacked"/>');
    expect(chartXml).toContain('<c:overlap val="100"/>');
  });
});
