import { testTheme, themeClone } from "../../../helpers/theme";

import { afterEach, describe, expect, it } from "vitest";
import type { ChartSpecDef } from "@faslide/core";
import { unzipSync } from "@faslide/core/zip";
import { buildChartParts, resolveChartSpec } from "../../../../packages/compiler/src/charts/index";
import { renderChartSvg } from "../../../../packages/scene-web/src/chart";
import { baseSpec, samplePie } from "./helpers/fixtures";
import { childrenNamed, must, parseXml } from "./helpers/xml";

const decoder = new TextDecoder("utf-8");

function resolveOk(spec: ChartSpecDef, theme = testTheme) {
  const result = resolveChartSpec(spec, theme, "default");
  expect(result.diagnostics).toEqual([]);
  expect(result.chart).not.toBeNull();
  return result.chart!;
}

function partsOf(spec: ChartSpecDef, chartId = 1) {
  return buildChartParts(resolveOk(spec), { chartId });
}

function unzipText(parts: ReturnType<typeof buildChartParts>): Record<string, string> {
  const entries = unzipSync(parts.workbook);
  const out: Record<string, string> = {};
  for (const [name, bytes] of Object.entries(entries)) out[name] = decoder.decode(bytes);
  return out;
}

/* -------------------------------- 场景 SVG 最小 DOM 桩 ------------------------------- */
class FakeElement {
  tagName: string;
  attrs: Record<string, string> = {};
  children: FakeElement[] = [];
  textContent = "";
  constructor(tag: string) {
    this.tagName = tag;
  }
  setAttribute(key: string, value: string): void {
    this.attrs[key] = String(value);
  }
  appendChild(child: FakeElement): FakeElement {
    this.children.push(child);
    return child;
  }
}

const originalDocument = (globalThis as { document?: unknown }).document;
function withFakeDom<T>(run: () => T): T {
  (globalThis as { document?: unknown }).document = {
    createElementNS: (_ns: string, tag: string) => new FakeElement(tag),
  };
  try {
    return run();
  } finally {
    if (originalDocument === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = originalDocument;
  }
}

function allNodes(root: FakeElement): FakeElement[] {
  const out: FakeElement[] = [];
  const walk = (node: FakeElement): void => {
    for (const child of node.children) {
      out.push(child);
      walk(child);
    }
  };
  walk(root);
  return out;
}

afterEach(() => {
  if (originalDocument === undefined) delete (globalThis as { document?: unknown }).document;
  else (globalThis as { document?: unknown }).document = originalDocument;
});

describe("resolveChartSpec · 原生面积图 area", () => {
  it("多系列解析成功、沿用原生默认值并保持分类/数值/输入不可变", () => {
    const spec = baseSpec({ type: "area" });
    const chart = resolveOk(spec);
    expect(chart.type).toBe("area");
    expect(chart.categories).toEqual(["Q1", "Q2", "Q3", "Q4"]);
    expect(chart.series).toEqual([
      { name: "Revenue", values: [12.5, 18, 9.25, 22], color: "#2b6b78" },
      { name: "Cost", values: [8, 11.5, 7, 13], color: "#b56a28" },
    ]);
    expect(chart.showLegend).toBe(true);
    expect(chart.legendPosition).toBe("bottom");
    expect(chart.showDataLabels).toBe(false);
    expect(chart.categories).not.toBe(spec.categories);
    expect(chart.series[0]!.values).not.toBe(spec.series[0]!.values);
  });

  it("显式颜色角色、标题、yAxis 与数据标签透传", () => {
    const chart = resolveOk(
      baseSpec({
        type: "area",
        title: "趋势",
        showDataLabels: true,
        showLegend: false,
        legendPosition: "right",
        yAxis: { title: "值", min: -5, max: 30, numberFormat: "integer" },
        series: [
          { name: "A", values: [1, 2, 3, 4], color: "primary" },
          { name: "B", values: [4, 3, 2, 1] },
        ],
      }),
    );
    expect(chart.title).toBe("趋势");
    expect(chart.showDataLabels).toBe(true);
    expect(chart.showLegend).toBe(false);
    expect(chart.legendPosition).toBe("right");
    expect(chart.yAxis).toEqual({ title: "值", min: -5, max: 30, numberFormat: "integer" });
    expect(chart.series.map((item) => item.color)).toEqual(["#ae4229", "#b56a28"]);
  });

  it("非法输入诊断：空分类/长度不一致/非有限数值/未知颜色角色均拒绝", () => {
    for (const bad of [
      baseSpec({ type: "area", categories: [] }),
      baseSpec({ type: "area", series: [{ name: "A", values: [1, 2, 3] }] }),
      baseSpec({ type: "area", series: [{ name: "A", values: [1, Number.NaN, 3, 4] }] }),
      baseSpec({ type: "area", series: [{ name: "A", values: [1, 2, 3, 4], color: "brand.missing" }] }),
    ]) {
      const result = resolveChartSpec(bad, testTheme, "default");
      expect(result.chart).toBeNull();
      expect(result.diagnostics.some((item) => item.severity === "error")).toBe(true);
      expect(result.diagnostics.some((item) => item.code === "CHART_INVALID_DATA" || item.code === "THEME_UNKNOWN_ROLE")).toBe(true);
    }
  });
});

describe("resolveChartSpec · 原生环形图 doughnut", () => {
  it("单系列解析成功并绑定逐扇区主题色板（与 pie 同规则）", () => {
    const chart = resolveOk(samplePie({ type: "doughnut" }));
    expect(chart.type).toBe("doughnut");
    expect(chart.series).toEqual([{ name: "Share", values: [42, 23, 19, 16], color: "#2b6b78" }]);
    expect(chart.sliceColors).toEqual(["#2b6b78", "#b56a28", "#6a5b8e", "#6b8738"]);
    expect(chart.style.fontFamily).toBe("LXGW Neo XiHei");
  });

  it("显式颜色覆盖整环；yAxis 被忽略不校验不透传；可整体序列化", () => {
    const chart = resolveOk(
      samplePie({
        type: "doughnut",
        yAxis: { title: "ignored", min: Number.NaN, max: 5, numberFormat: "bogus" as never },
        series: [{ name: "Share", values: [1, 2, 3, 4], color: "primary" }],
      }),
    );
    expect(chart.series[0]!.color).toBe("#ae4229");
    expect(chart.sliceColors).toEqual(["#ae4229", "#ae4229", "#ae4229", "#ae4229"]);
    expect("yAxis" in chart).toBe(false);
    expect(JSON.parse(JSON.stringify(chart))).toEqual(chart);
  });

  it("非法输入诊断：多系列/空系列/空分类/非数值/未知角色均拒绝", () => {
    for (const bad of [
      samplePie({ type: "doughnut", series: [{ name: "A", values: [1, 2, 3, 4] }, { name: "B", values: [4, 3, 2, 1] }] }),
      samplePie({ type: "doughnut", series: [] }),
      samplePie({ type: "doughnut", categories: [] }),
      samplePie({ type: "doughnut", series: [{ name: "A", values: [1, "2" as never, 3, 4] }] }),
      samplePie({ type: "doughnut", series: [{ name: "A", values: [1, 2, 3, 4], color: "brand.missing" }] }),
    ]) {
      const result = resolveChartSpec(bad, testTheme, "default");
      expect(result.chart).toBeNull();
      expect(result.diagnostics.some((item) => item.severity === "error")).toBe(true);
      expect(result.diagnostics.some((item) => item.code === "CHART_INVALID_DATA" || item.code === "THEME_UNKNOWN_ROLE")).toBe(true);
    }
  });
});

describe("ChartML + 内嵌 xlsx · area / doughnut", () => {
  it("area：c:areaChart standard/varyColors=0，逐系列半透明填充+描边，公式/缓存与工作簿一致", () => {
    const parts = partsOf(baseSpec({ type: "area" }));
    expect(parts.contentType).toBe("application/vnd.openxmlformats-officedocument.drawingml.chart+xml");
    const root = parseXml(parts.chartXml);
    const plot = must(must(root, "c:chart"), "c:plotArea");
    const group = must(plot, "c:areaChart");
    expect(childrenNamed(group, "c:grouping")[0]!.attrs.val).toBe("standard");
    expect(childrenNamed(group, "c:varyColors")[0]!.attrs.val).toBe("0");
    const series = childrenNamed(group, "c:ser");
    expect(series).toHaveLength(2);
    expect(series[0]!.children.map((item) => item.name)).toEqual(["c:idx", "c:order", "c:tx", "c:spPr", "c:cat", "c:val"]);
    expect(childrenNamed(group, "c:axId").map((item) => item.attrs.val)).toEqual(["1", "2"]);
    // 坐标轴：垂直类别图 catAx(b) + valAx(l)
    expect(childrenNamed(plot, "c:catAx")[0]!.children.find((item) => item.name === "c:axPos")!.attrs.val).toBe("b");
    expect(childrenNamed(plot, "c:valAx")[0]!.children.find((item) => item.name === "c:axPos")!.attrs.val).toBe("l");
    // 半透明填充 + 实线描边，颜色来自解析后的系列主题色（2b6b78 / b56a28）
    const spPr0 = series[0]!.children.find((item) => item.name === "c:spPr")!;
    expect(spPr0.children.map((item) => item.name)).toEqual(["a:solidFill", "a:ln"]);
    const fillClr = must(spPr0, "a:solidFill").children[0]!;
    expect(fillClr.attrs.val).toBe("2B6B78");
    expect(must(fillClr, "a:alpha").attrs.val).toBe(String(Math.round((0x38 / 255) * 100000)));
    const ln = must(spPr0, "a:ln");
    expect(ln.attrs.w).toBe("25400");
    expect(must(must(ln, "a:solidFill"), "a:srgbClr").attrs.val).toBe("2B6B78");
    // 系列名/分类/数值缓存与内嵌 xlsx 对齐
    const txRef = must(series[0]!, "c:tx");
    expect(must(txRef, "c:strRef").children.find((item) => item.name === "c:f")!.text).toBe("Sheet1!$B$1");
    expect(must(must(must(txRef, "c:strRef"), "c:strCache"), "c:pt").children.find((item) => item.name === "c:v")!.text).toBe("Revenue");
    expect(must(series[1]!, "c:tx").children[0]!.children.find((item) => item.name === "c:f")!.text).toBe("Sheet1!$C$1");
    const texts = unzipText(parts);
    const sst = parseXml(texts["xl/sharedStrings.xml"]!);
    const shared = childrenNamed(sst, "si").map((si) => must(si, "t").text);
    expect(shared).toEqual(["Category", "Revenue", "Cost", "Q1", "Q2", "Q3", "Q4"]);
    const sheet = parseXml(texts["xl/worksheets/sheet1.xml"]!);
    const rows = childrenNamed(must(sheet, "sheetData"), "row");
    expect(rows).toHaveLength(5);
    expect(rows[2]!.attrs.r).toBe("3");
    const numericCells = childrenNamed(rows[2]!, "c").slice(1);
    expect(numericCells.map((cell) => must(cell, "v").text)).toEqual(["18", "11.5"]);
  });

  it("area：数据标签与标题/图例可写出，工作簿确定性且 ChartML 引用与单元格一致", () => {
    const spec = baseSpec({ type: "area", title: "累计趋势 & 成本", showDataLabels: true, legendPosition: "right", yAxis: { numberFormat: "percent" } });
    const a = partsOf(spec, 1);
    const b = partsOf(spec, 2);
    expect(Buffer.from(a.workbook).equals(Buffer.from(b.workbook))).toBe(true);
    const xml = a.chartXml;
    expect(xml).toContain("<c:areaChart>");
    const root = parseXml(xml);
    const group = must(must(must(root, "c:chart"), "c:plotArea"), "c:areaChart");
    for (const ser of childrenNamed(group, "c:ser")) {
      expect(ser.children.map((item) => item.name)).toContain("c:dLbls");
      expect(ser.children.some((item) => item.name === "c:dLbls")).toBe(true);
    }
    expect(must(must(root, "c:chart"), "c:legend").children.some((item) => item.name === "c:legendPos" && item.attrs.val === "r")).toBe(true);
    expect(must(must(root, "c:chart"), "c:plotArea").children.filter((item) => item.name === "c:valAx").length).toBe(1);
    expect(xml).toContain('formatCode="0%"');
    expect(xml).toContain("累计趋势 &amp; 成本");
    const texts = unzipText(a);
    const rows = childrenNamed(must(parseXml(texts["xl/worksheets/sheet1.xml"]!), "sheetData"), "row");
    const cells = childrenNamed(rows[1]!, "c");
    expect(must(cells[1]!, "v").text).toBe("12.5");
    expect(must(cells[2]!, "v").text).toBe("8");
  });

  it("doughnut：c:doughnutChart varyColors=1 + 单系列 + firstSliceAng=0 + holeSize=50，无坐标轴", () => {
    const parts = partsOf(samplePie({ type: "doughnut" }));
    const root = parseXml(parts.chartXml);
    const plot = must(must(root, "c:chart"), "c:plotArea");
    expect(plot.children.map((item) => item.name).slice(0, 2)).toEqual(["c:layout", "c:doughnutChart"]);
    const group = must(plot, "c:doughnutChart");
    expect(group.children.map((item) => item.name)).toEqual(["c:varyColors", "c:ser", "c:firstSliceAng", "c:holeSize"]);
    expect(group.children.find((item) => item.name === "c:varyColors")!.attrs.val).toBe("1");
    expect(group.children.find((item) => item.name === "c:firstSliceAng")!.attrs.val).toBe("0");
    expect(group.children.find((item) => item.name === "c:holeSize")!.attrs.val).toBe("50");
    expect(plot.children.some((item) => item.name === "c:catAx" || item.name === "c:valAx")).toBe(false);
    const ser = must(group, "c:ser");
    expect(ser.children.map((item) => item.name)).toEqual([
      "c:idx", "c:order", "c:tx", "c:spPr", "c:dPt", "c:dPt", "c:dPt", "c:dPt", "c:cat", "c:val",
    ]);
    const colors = childrenNamed(ser, "c:dPt").map((dPt) => must(must(dPt, "c:spPr"), "a:solidFill").children[0]!.attrs.val);
    expect(colors).toEqual(["2B6B78", "B56A28", "6A5B8E", "6B8738"]);
    // 与 pie 不同：仍保留 externalData + 完整内嵌工作簿
    expect(must(root, "c:externalData").attrs["r:id"]).toBe("rId1");
    expect(must(parseXml(parts.relsXml), "Relationship").attrs.Target).toBe("../embeddings/Microsoft_Excel_Worksheet1.xlsx");
    const texts = unzipText(parts);
    const sst = parseXml(texts["xl/sharedStrings.xml"]!);
    expect(childrenNamed(sst, "si").map((si) => must(si, "t").text)).toEqual(["Category", "Share", "Direct", "Partner", "Online", "Retail"]);
  });

  it("doughnut 数据标签：不写 c:dLblPos（环形图不支持 outEnd），而 pie 仍写 outEnd", () => {
    const doughnut = parseXml(partsOf(samplePie({ type: "doughnut", showDataLabels: true })).chartXml);
    const dGroup = must(must(must(doughnut, "c:chart"), "c:plotArea"), "c:doughnutChart");
    const dLbls = must(must(dGroup, "c:ser"), "c:dLbls");
    expect(dLbls.children.map((item) => item.name)).toEqual(["c:numFmt", "c:spPr", "c:txPr", "c:showLegendKey", "c:showVal", "c:showCatName", "c:showSerName", "c:showPercent", "c:showBubbleSize"]);
    expect(dLbls.children.some((item) => item.name === "c:dLblPos")).toBe(false);
    const pie = parseXml(partsOf(samplePie({ type: "pie", showDataLabels: true })).chartXml);
    const pGroup = must(must(must(pie, "c:chart"), "c:plotArea"), "c:pieChart");
    expect(childrenNamed(must(must(pGroup, "c:ser"), "c:dLbls"), "c:dLblPos")[0]!.attrs.val).toBe("outEnd");
  });

  it("doughnut：显式单色覆盖写入全部 dPt 为同一解析色；非法已解析 spec 写出抛清晰错误", () => {
    const parts = partsOf(samplePie({ type: "doughnut", series: [{ name: "Share", values: [1, 2, 3, 4], color: "primary" }] }));
    const root = parseXml(parts.chartXml);
    const ser = must(must(must(must(root, "c:chart"), "c:plotArea"), "c:doughnutChart"), "c:ser");
    const colors = childrenNamed(ser, "c:dPt").map((dPt) => must(must(dPt, "c:spPr"), "a:solidFill").children[0]!.attrs.val);
    expect(colors).toEqual(["AE4229", "AE4229", "AE4229", "AE4229"]);
    const chart = resolveOk(baseSpec({ type: "area" }));
    expect(() => buildChartParts({ ...chart, type: "doughnut" }, { chartId: 1 })).toThrow(/饼图仅允许单系列/);
    expect(() => buildChartParts({ ...chart, type: "bogus" as never }, { chartId: 1 })).toThrow(/不支持的图表类型/);
  });
});

describe("Scene Web SVG 投影 · area / doughnut", () => {
  it("area：输出折线 + 半透明填充路径、圆点标记与图例/分类文字", () => {
    const chart = resolveOk(baseSpec({ type: "area", title: "趋势", showLegend: true }));
    const root = withFakeDom(() => renderChartSvg(chart, 640, 360)) as unknown as FakeElement;
    expect(root.tagName).toBe("svg");
    expect(root.attrs.role).toBe("img");
    expect(root.attrs["aria-label"]).toBe("area: 趋势");
    const nodes = allNodes(root);
    const paths = nodes.filter((node) => node.tagName === "path");
    // 每个系列：面积填充路径(Z) + 折线路径
    const areaFills = paths.filter((node) => node.attrs.fill !== "none" && typeof node.attrs.d === "string" && node.attrs.d.endsWith("Z"));
    expect(areaFills).toHaveLength(2);
    expect(areaFills.map((node) => node.attrs.fill)).toEqual(["#2b6b78", "#b56a28"]);
    expect(areaFills.every((node) => node.attrs.opacity === "0.22")).toBe(true);
    const strokes = paths.filter((node) => node.attrs.fill === "none" && node.attrs.stroke);
    expect(strokes.map((node) => node.attrs.stroke)).toEqual(["#2b6b78", "#b56a28"]);
    expect(nodes.filter((node) => node.tagName === "circle")).toHaveLength(8);
    const texts = nodes.filter((node) => node.tagName === "text").map((node) => node.textContent);
    expect(texts).toContain("趋势");
    expect(texts).toContain("Revenue");
    expect(texts).toContain("Cost");
    for (const category of ["Q1", "Q2", "Q3", "Q4"]) expect(texts).toContain(category);
  });

  it("area：showDataLabels 输出数据标签，隐藏图例时不输出系列图例文字", () => {
    const chart = resolveOk(baseSpec({ type: "area", showDataLabels: true, showLegend: false }));
    const root = withFakeDom(() => renderChartSvg(chart, 640, 360)) as unknown as FakeElement;
    const nodes = allNodes(root);
    const texts = nodes.filter((node) => node.tagName === "text").map((node) => node.textContent);
    expect(texts).not.toContain("Revenue");
    expect(texts).toContain("12.5");
    expect(texts).toContain("22");
  });

  it("doughnut：使用主题逐扇区色板绘制带内孔的环形路径，无填充圆，图例按分类展示", () => {
    const chart = resolveOk(samplePie({ type: "doughnut" }));
    const root = withFakeDom(() => renderChartSvg(chart, 480, 360)) as unknown as FakeElement;
    expect(root.attrs["aria-label"]).toBe("doughnut chart");
    const nodes = allNodes(root);
    const paths = nodes.filter((node) => node.tagName === "path");
    expect(paths).toHaveLength(4);
    expect(paths.map((node) => node.attrs.fill)).toEqual(["#2b6b78", "#b56a28", "#6a5b8e", "#6b8738"]);
    for (const path of paths) {
      expect(path.attrs.d).toMatch(/^M[\d.-]+ [\d.-]+ A/);
      expect((path.attrs.d!.match(/A/g) ?? []).length).toBe(2);
    }
    expect(nodes.filter((node) => node.tagName === "circle")).toHaveLength(0);
    const texts = nodes.filter((node) => node.tagName === "text").map((node) => node.textContent);
    expect(texts).toEqual(expect.arrayContaining(["Direct", "Partner", "Online", "Retail"]));
  });

  it("doughnut：单一正扇区也输出带内孔的 evenodd 环形路径；图例颜色同切片色", () => {
    const chart = resolveOk(samplePie({ type: "doughnut", series: [{ name: "Only", values: [1, 0, 0, 0] }] }));
    const root = withFakeDom(() => renderChartSvg(chart, 480, 360)) as unknown as FakeElement;
    const nodes = allNodes(root);
    const paths = nodes.filter((node) => node.tagName === "path");
    expect(paths).toHaveLength(1);
    expect(paths[0]!.attrs["fill-rule"]).toBe("evenodd");
    expect(paths[0]!.attrs.d).toContain(" A");
    expect(nodes.filter((node) => node.tagName === "circle")).toHaveLength(0);
  });

  it("doughnut：显式单色覆盖时各扇区路径用同一颜色；非正总和时不产生扇区路径但保留根 SVG", () => {
    const overridden = resolveOk(samplePie({ type: "doughnut", series: [{ name: "Share", values: [1, 2, 3, 4], color: "primary" }] }));
    const rootColor = withFakeDom(() => renderChartSvg(overridden, 480, 360)) as unknown as FakeElement;
    const fills = allNodes(rootColor as unknown as FakeElement).filter((node) => node.tagName === "path").map((node) => node.attrs.fill);
    expect(fills).toEqual(["#ae4229", "#ae4229", "#ae4229", "#ae4229"]);
    const zero = resolveOk(samplePie({ type: "doughnut", series: [{ name: "Zero", values: [0, -1, 0, -2] }] }));
    const rootZero = withFakeDom(() => renderChartSvg(zero, 480, 360)) as unknown as FakeElement;
    expect(rootZero.tagName).toBe("svg");
    expect(allNodes(rootZero as unknown as FakeElement).filter((node) => node.tagName === "path")).toHaveLength(0);
  });
});
