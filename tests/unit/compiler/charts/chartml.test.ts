import { testTheme, themeClone } from "../../../helpers/theme";

import { describe, expect, it } from "vitest";
import type { ChartSpecDef, ResolvedChartSpec, Theme } from "@faslide/core";
import { buildChartParts, resolveChartSpec } from "../../../../packages/compiler/src/charts/index";
import { A_NS, C_NS, R_NS, XML_DECL } from "../../../../packages/compiler/src/charts/xml";
import { baseSpec, samplePie } from "./helpers/fixtures";
import { child, childNames, childrenNamed, descendants, must, opt, parseXml, path, val, type XmlElement } from "./helpers/xml";

function buildXml(spec: ChartSpecDef, theme: Theme = testTheme, language?: string): { xml: string; root: XmlElement; chart: ResolvedChartSpec } {
  const resolved = resolveChartSpec(spec, theme, theme === testTheme || theme.colors === testTheme.colors ? "default" : Object.keys(theme.colors)[0]!);
  if (!resolved.chart) throw new Error(resolved.diagnostics.map((item) => item.message).join("; "));
  const parts = buildChartParts(resolved.chart, { chartId: 1, ...(language ? { language } : {}) });
  const root = parseXml(parts.chartXml);
  return { xml: parts.chartXml, root, chart: resolved.chart };
}

function plot(root: XmlElement): XmlElement {
  return path(root, "c:chart", "c:plotArea");
}

function axes(root: XmlElement): { cat: XmlElement; val: XmlElement } {
  const area = plot(root);
  return { cat: must(area, "c:catAx"), val: must(area, "c:valAx") };
}

function seriesOf(root: XmlElement): XmlElement[] {
  const area = plot(root);
  const group = [...area.children].find((item) => /Chart$/.test(item.name))!;
  return childrenNamed(group, "c:ser");
}

function srgbOf(node: XmlElement): string {
  return must(node, "a:srgbClr").attrs.val!;
}

function solidColor(fill: XmlElement): string {
  return srgbOf(must(fill, "a:solidFill"));
}

describe("ChartML · 文档结构、命名空间与顶层顺序", () => {
  it("完整 XML 声明 + c:chartSpace 三命名空间；chartSpace 子序严格", () => {
    const { xml, root } = buildXml(baseSpec({ title: "Sales" }));
    expect(xml.startsWith(XML_DECL)).toBe(true);
    expect(root.name).toBe("c:chartSpace");
    expect(root.attrs["xmlns:c"]).toBe(C_NS);
    expect(root.attrs["xmlns:a"]).toBe(A_NS);
    expect(root.attrs["xmlns:r"]).toBe(R_NS);
    expect(childNames(root)).toEqual(["c:date1904", "c:lang", "c:roundedCorners", "c:chart", "c:txPr", "c:externalData"]);
    expect(val(must(root, "c:date1904"))).toBe("0");
    expect(val(must(root, "c:roundedCorners"))).toBe("0");
    expect(val(must(root, "c:lang"))).toBe("zh-CN");
    const external = must(root, "c:externalData");
    expect(external.attrs["r:id"]).toBe("rId1");
    expect(childNames(external)).toEqual(["c:autoUpdate"]);
    expect(val(must(external, "c:autoUpdate"))).toBe("0");
  });

  it("自定义 language 写入 c:lang 与各 rich 文本 rPr/@lang；默认 zh-CN", () => {
    const en = buildXml(baseSpec({ title: "Hello", yAxis: { title: "USD" } }), testTheme, "en-US");
    expect(val(must(en.root, "c:lang"))).toBe("en-US");
    const titleRpr = path(en.root, "c:chart", "c:title", "c:tx", "c:rich", "a:p", "a:r", "a:rPr");
    expect(titleRpr.attrs.lang).toBe("en-US");
    const axisTitleRpr = path(axes(en.root).val, "c:title", "c:tx", "c:rich", "a:p", "a:r", "a:rPr");
    expect(axisTitleRpr.attrs.lang).toBe("en-US");

    const zh = buildXml(baseSpec({ title: "你好" }));
    expect(val(must(zh.root, "c:lang"))).toBe("zh-CN");
    expect(path(zh.root, "c:chart", "c:title", "c:tx", "c:rich", "a:p", "a:r", "a:rPr").attrs.lang).toBe("zh-CN");
  });

  it("chart 子序（有标题/图例）：title → autoTitleDeleted → plotArea → legend → plotVisOnly → dispBlanksAs", () => {
    const { root } = buildXml(baseSpec({ title: "Sales" }));
    const chart = must(root, "c:chart");
    expect(childNames(chart)).toEqual([
      "c:title",
      "c:autoTitleDeleted",
      "c:plotArea",
      "c:legend",
      "c:plotVisOnly",
      "c:dispBlanksAs",
    ]);
    expect(val(must(chart, "c:autoTitleDeleted"))).toBe("0");
    expect(val(must(chart, "c:plotVisOnly"))).toBe("1");
    expect(val(must(chart, "c:dispBlanksAs"))).toBe("gap");
  });

  it("无标题时只写 autoTitleDeleted=1，不写 c:title；showLegend=false 时不写 c:legend", () => {
    const { root } = buildXml(baseSpec({ showLegend: false }));
    const chart = must(root, "c:chart");
    expect(childNames(chart)).toEqual(["c:autoTitleDeleted", "c:plotArea", "c:plotVisOnly", "c:dispBlanksAs"]);
    expect(val(must(chart, "c:autoTitleDeleted"))).toBe("1");
    expect(opt(chart, "c:title")).toBeUndefined();
    expect(opt(chart, "c:legend")).toBeUndefined();
    const emptyTitle = buildXml(baseSpec({ title: "" }));
    expect(opt(must(emptyTitle.root, "c:chart"), "c:title")).toBeUndefined();
    expect(val(must(must(emptyTitle.root, "c:chart"), "c:autoTitleDeleted"))).toBe("1");
  });

  it("图表标题 rich 结构：tx → layout → overlay；rPr 含 srgbClr 与 latin/ea 字体", () => {
    const { root, chart } = buildXml(baseSpec({ title: "Quarterly" }));
    const title = must(must(root, "c:chart"), "c:title");
    expect(childNames(title)).toEqual(["c:tx", "c:layout", "c:overlay"]);
    expect(val(must(title, "c:overlay"))).toBe("0");
    const rich = path(title, "c:tx", "c:rich");
    expect(childNames(rich)).toEqual(["a:bodyPr", "a:lstStyle", "a:p"]);
    const paragraph = must(rich, "a:p");
    expect(childNames(paragraph)).toEqual(["a:pPr", "a:r"]);
    const run = must(paragraph, "a:r");
    expect(childNames(run)).toEqual(["a:rPr", "a:t"]);
    expect(must(run, "a:t").text).toBe("Quarterly");
    const rPr = must(run, "a:rPr");
    expect(rPr.attrs.sz).toBe("1500"); // 20px × 75 = 1500 centipoints
    expect(srgbOf(must(rPr, "a:solidFill"))).toBe("1B2726");
    expect(must(rPr, "a:latin").attrs.typeface).toBe("LXGW Neo XiHei");
    expect(must(rPr, "a:ea").attrs.typeface).toBe("LXGW Neo XiHei");
    expect(chart.style.titleColor).toBe("#1b2726");
  });
});

describe("ChartML · column 簇状柱形图", () => {
  const spec = baseSpec({
    title: "Revenue & Cost",
    showDataLabels: true,
    yAxis: { title: "USD", min: -5, max: 120, numberFormat: "integer" },
  });

  it("plotArea 子序：layout → barChart → catAx → valAx；barDir=col、grouping=clustered", () => {
    const { root } = buildXml(spec);
    const area = plot(root);
    expect(childNames(area)).toEqual(["c:layout", "c:barChart", "c:catAx", "c:valAx"]);
    expect(childNames(must(area, "c:layout"))).toEqual([]);
    const bar = must(area, "c:barChart");
    expect(childNames(bar)).toEqual([
      "c:barDir",
      "c:grouping",
      "c:varyColors",
      "c:ser",
      "c:ser",
      "c:axId",
      "c:axId",
    ]);
    expect(val(must(bar, "c:barDir"))).toBe("col");
    expect(val(must(bar, "c:grouping"))).toBe("clustered");
    expect(val(must(bar, "c:varyColors"))).toBe("0");
    expect(childrenNamed(bar, "c:axId").map((item) => item.attrs.val)).toEqual(["1", "2"]);
  });

  it("bar/column c:ser 子序：idx → order → tx → spPr → dLbls? → cat → val，颜色取主题解析值", () => {
    const { root } = buildXml(spec);
    const series = seriesOf(root);
    expect(series).toHaveLength(2);
    for (const [index, ser] of series.entries()) {
      expect(childNames(ser)).toEqual(["c:idx", "c:order", "c:tx", "c:spPr", "c:dLbls", "c:cat", "c:val"]);
      expect(val(must(ser, "c:idx"))).toBe(String(index));
      expect(val(must(ser, "c:order"))).toBe(String(index));
      const spPr = must(ser, "c:spPr");
      expect(childNames(spPr)).toEqual(["a:solidFill"]);
      expect(solidColor(spPr)).toBe(index === 0 ? "2B6B78" : "B56A28");
    }
    const noLabels = buildXml({ ...spec, showDataLabels: false });
    for (const ser of seriesOf(noLabels.root)) {
      expect(childNames(ser)).toEqual(["c:idx", "c:order", "c:tx", "c:spPr", "c:cat", "c:val"]);
      expect(opt(ser, "c:dLbls")).toBeUndefined();
    }
    expect(descendants(noLabels.root, "c:dLbls")).toHaveLength(0);
  });

  it("系列名/分类/数值均写入 c:f 公式与 strCache/numCache，缓存完整", () => {
    const { root } = buildXml(spec);
    const [first, second] = seriesOf(root);

    // c:tx → strRef → c:f + strCache(1 pt)
    const nameRef = path(first!, "c:tx", "c:strRef");
    expect(childNames(nameRef)).toEqual(["c:f", "c:strCache"]);
    expect(must(nameRef, "c:f").text).toBe("Sheet1!$B$1");
    const nameCache = must(nameRef, "c:strCache");
    expect(val(must(nameCache, "c:ptCount"))).toBe("1");
    expect(path(nameCache, "c:pt", "c:v").text).toBe("Revenue");
    const secondNameRef = path(second!, "c:tx", "c:strRef");
    expect(must(secondNameRef, "c:f").text).toBe("Sheet1!$C$1");
    expect(path(secondNameRef, "c:strCache", "c:pt", "c:v").text).toBe("Cost");

    // c:cat → strRef 共享分类范围
    for (const ser of [first!, second!]) {
      const catRef = path(ser, "c:cat", "c:strRef");
      expect(childNames(catRef)).toEqual(["c:f", "c:strCache"]);
      expect(must(catRef, "c:f").text).toBe("Sheet1!$A$2:$A$5");
      const cache = must(catRef, "c:strCache");
      expect(val(must(cache, "c:ptCount"))).toBe("4");
      expect(childrenNamed(cache, "c:pt").map((pt) => ({ idx: pt.attrs.idx, text: must(pt, "c:v").text }))).toEqual([
        { idx: "0", text: "Q1" },
        { idx: "1", text: "Q2" },
        { idx: "2", text: "Q3" },
        { idx: "3", text: "Q4" },
      ]);
    }

    // c:val → numRef → c:f + numCache
    const firstValRef = path(first!, "c:val", "c:numRef");
    expect(childNames(firstValRef)).toEqual(["c:f", "c:numCache"]);
    expect(must(firstValRef, "c:f").text).toBe("Sheet1!$B$2:$B$5");
    const firstCache = must(firstValRef, "c:numCache");
    expect(childNames(firstCache)).toEqual(["c:formatCode", "c:ptCount", "c:pt", "c:pt", "c:pt", "c:pt"]);
    expect(must(firstCache, "c:formatCode").text).toBe("General");
    expect(val(must(firstCache, "c:ptCount"))).toBe("4");
    expect(childrenNamed(firstCache, "c:pt").map((pt) => [pt.attrs.idx, must(pt, "c:v").text])).toEqual([
      ["0", "12.5"],
      ["1", "18"],
      ["2", "9.25"],
      ["3", "22"],
    ]);
    const secondValRef = path(second!, "c:val", "c:numRef");
    expect(must(secondValRef, "c:f").text).toBe("Sheet1!$C$2:$C$5");
    expect(childrenNamed(must(secondValRef, "c:numCache"), "c:pt").map((pt) => must(pt, "c:v").text)).toEqual(["8", "11.5", "7", "13"]);
  });

  it("数据标签 c:dLbls 子序与数值显示：numFmt → spPr → txPr → show*；无 dLblPos", () => {
    const { root } = buildXml(spec);
    const labels = descendants(root, "c:dLbls");
    expect(labels).toHaveLength(2);
    for (const node of labels) {
      expect(childNames(node)).toEqual([
        "c:numFmt",
        "c:spPr",
        "c:txPr",
        "c:showLegendKey",
        "c:showVal",
        "c:showCatName",
        "c:showSerName",
        "c:showPercent",
        "c:showBubbleSize",
      ]);
      expect(must(node, "c:numFmt").attrs).toMatchObject({ formatCode: "0", sourceLinked: "0" });
      expect(childNames(must(node, "c:spPr"))).toEqual(["a:noFill"]);
      const defRPr = path(node, "c:txPr", "a:p", "a:pPr", "a:defRPr");
      expect(defRPr.attrs.sz).toBe("975"); // labelSize 13px × 75
      expect(srgbOf(must(defRPr, "a:solidFill"))).toBe("1B2726"); // labelColor
      expect(must(defRPr, "a:latin").attrs.typeface).toBe("LXGW Neo XiHei");
      expect(must(defRPr, "a:ea").attrs.typeface).toBe("LXGW Neo XiHei");
      expect(val(must(node, "c:showLegendKey"))).toBe("0");
      expect(val(must(node, "c:showVal"))).toBe("1");
      expect(val(must(node, "c:showCatName"))).toBe("0");
      expect(val(must(node, "c:showSerName"))).toBe("0");
      expect(val(must(node, "c:showPercent"))).toBe("0");
      expect(val(must(node, "c:showBubbleSize"))).toBe("0");
      expect(opt(node, "c:dLblPos")).toBeUndefined();
    }
  });

  it("坐标轴：catAx/valAx 顺序、位置、线条/刻度标签颜色、主网格线在 valAx title 之前", () => {
    const { root } = buildXml(spec);
    const { cat, val: valAx } = axes(root);
    expect(childNames(cat)).toEqual([
      "c:axId",
      "c:scaling",
      "c:delete",
      "c:axPos",
      "c:numFmt",
      "c:majorTickMark",
      "c:minorTickMark",
      "c:tickLblPos",
      "c:spPr",
      "c:txPr",
      "c:crossAx",
      "c:crosses",
      "c:auto",
      "c:lblAlgn",
      "c:lblOffset",
      "c:noMultiLvlLbl",
    ]);
    expect(val(must(cat, "c:axId"))).toBe("1");
    expect(childNames(must(cat, "c:scaling"))).toEqual(["c:orientation"]);
    expect(val(must(must(cat, "c:scaling"), "c:orientation"))).toBe("minMax");
    expect(val(must(cat, "c:delete"))).toBe("0");
    expect(val(must(cat, "c:axPos"))).toBe("b");
    expect(must(cat, "c:numFmt").attrs).toMatchObject({ formatCode: "General", sourceLinked: "0" });
    expect(val(must(cat, "c:majorTickMark"))).toBe("none");
    expect(val(must(cat, "c:minorTickMark"))).toBe("none");
    expect(val(must(cat, "c:tickLblPos"))).toBe("nextTo");
    const catLine = path(cat, "c:spPr", "a:ln");
    expect(catLine.attrs).toMatchObject({ w: "9525", cap: "flat", cmpd: "sng", algn: "ctr" });
    expect(solidColor(catLine)).toBe("5C6A65"); // axisColor
    const catDefRPr = path(cat, "c:txPr", "a:p", "a:pPr", "a:defRPr");
    expect(catDefRPr.attrs.sz).toBe("900"); // axisSize 12px × 75
    expect(srgbOf(must(catDefRPr, "a:solidFill"))).toBe("5C6A65");
    expect(must(catDefRPr, "a:latin").attrs.typeface).toBe("LXGW Neo XiHei");
    expect(must(catDefRPr, "a:ea").attrs.typeface).toBe("LXGW Neo XiHei");
    expect(val(must(cat, "c:crossAx"))).toBe("2");
    expect(val(must(cat, "c:crosses"))).toBe("autoZero");
    expect(val(must(cat, "c:auto"))).toBe("1");
    expect(val(must(cat, "c:lblAlgn"))).toBe("ctr");
    expect(val(must(cat, "c:lblOffset"))).toBe("100");
    expect(val(must(cat, "c:noMultiLvlLbl"))).toBe("0");

    expect(childNames(valAx)).toEqual([
      "c:axId",
      "c:scaling",
      "c:delete",
      "c:axPos",
      "c:majorGridlines",
      "c:title",
      "c:numFmt",
      "c:majorTickMark",
      "c:minorTickMark",
      "c:tickLblPos",
      "c:spPr",
      "c:txPr",
      "c:crossAx",
      "c:crosses",
      "c:crossBetween",
    ]);
    expect(val(must(valAx, "c:axId"))).toBe("2");
    expect(val(must(valAx, "c:delete"))).toBe("0");
    expect(val(must(valAx, "c:axPos"))).toBe("l");
    const gridLine = path(valAx, "c:majorGridlines", "c:spPr", "a:ln");
    expect(gridLine.attrs).toMatchObject({ w: "6350", cap: "flat", cmpd: "sng", algn: "ctr" });
    expect(solidColor(gridLine)).toBe("DDD2BF"); // gridColor
    const axisTitle = must(valAx, "c:title");
    expect(childNames(axisTitle)).toEqual(["c:tx", "c:layout", "c:overlay"]);
    // majorGridlines 必须排在 title 之前（ECMA EG_AxShared）
    expect(childNames(valAx).indexOf("c:majorGridlines")).toBeLessThan(childNames(valAx).indexOf("c:title"));
    const axisTitleRPr = path(axisTitle, "c:tx", "c:rich", "a:p", "a:r", "a:rPr");
    expect(axisTitleRPr.attrs.sz).toBe("900");
    expect(srgbOf(must(axisTitleRPr, "a:solidFill"))).toBe("5C6A65");
    expect(must(axisTitleRPr, "a:latin").attrs.typeface).toBe("LXGW Neo XiHei");
    expect(must(axisTitleRPr, "a:ea").attrs.typeface).toBe("LXGW Neo XiHei");
    expect(path(axisTitle, "c:tx", "c:rich", "a:p", "a:r", "a:t").text).toBe("USD");
    expect(must(valAx, "c:numFmt").attrs).toMatchObject({ formatCode: "0", sourceLinked: "0" });
    const valLine = path(valAx, "c:spPr", "a:ln");
    expect(solidColor(valLine)).toBe("5C6A65");
    const valDefRPr = path(valAx, "c:txPr", "a:p", "a:pPr", "a:defRPr");
    expect(valDefRPr.attrs.sz).toBe("900");
    expect(srgbOf(must(valDefRPr, "a:solidFill"))).toBe("5C6A65");
    expect(val(must(valAx, "c:crossAx"))).toBe("1");
    expect(val(must(valAx, "c:crosses"))).toBe("autoZero");
    expect(val(must(valAx, "c:crossBetween"))).toBe("between");
  });

  it("图例 c:legend：legendPos → overlay → txPr；b/t/r 映射正确，字号用 legendSize", () => {
    for (const [position, expected] of [["bottom", "b"], ["top", "t"], ["right", "r"]] as const) {
      const { root, chart } = buildXml(baseSpec({ legendPosition: position }));
      const legend = must(must(root, "c:chart"), "c:legend");
      expect(childNames(legend)).toEqual(["c:legendPos", "c:overlay", "c:txPr"]);
      expect(val(must(legend, "c:legendPos"))).toBe(expected);
      expect(val(must(legend, "c:overlay"))).toBe("0");
      const defRPr = path(legend, "c:txPr", "a:p", "a:pPr", "a:defRPr");
      expect(defRPr.attrs.sz).toBe(String(Math.round(chart.style.legendSize * 75)));
      expect(srgbOf(must(defRPr, "a:solidFill"))).toBe("1B2726");
      expect(must(defRPr, "a:latin").attrs.typeface).toBe("LXGW Neo XiHei");
      expect(must(defRPr, "a:ea").attrs.typeface).toBe("LXGW Neo XiHei");
    }
  });

  it("chartSpace 级默认 c:txPr 位于 chart 之后、externalData 之前，带字体/颜色/字号", () => {
    const { root } = buildXml(baseSpec());
    const names = childNames(root);
    expect(names.indexOf("c:txPr")).toBeGreaterThan(names.indexOf("c:chart"));
    expect(names.indexOf("c:txPr")).toBeLessThan(names.indexOf("c:externalData"));
    const defRPr = path(root, "c:txPr", "a:p", "a:pPr", "a:defRPr");
    expect(defRPr.attrs.sz).toBe("975");
    expect(srgbOf(must(defRPr, "a:solidFill"))).toBe("1B2726");
    expect(must(defRPr, "a:latin").attrs.typeface).toBe("LXGW Neo XiHei");
    expect(must(defRPr, "a:ea").attrs.typeface).toBe("LXGW Neo XiHei");
  });
});

describe("ChartML · 数值轴格式与 scaling 边界", () => {
  it.each([
    [undefined, "General"],
    ["number", "General"],
    ["integer", "0"],
    ["percent", "0%"],
  ] as const)("yAxis.numberFormat=%j → c:numFmt formatCode=%s（值轴与数据标签一致）", (numberFormat, expected) => {
    const yAxis = { ...(numberFormat !== undefined ? { numberFormat } : {}), min: 0, max: 10 };
    const { root } = buildXml(baseSpec({ showDataLabels: true, yAxis }));
    const { val: valAx } = axes(root);
    expect(must(valAx, "c:numFmt").attrs).toMatchObject({ formatCode: expected, sourceLinked: "0" });
    for (const node of descendants(root, "c:dLbls")) {
      expect(must(node, "c:numFmt").attrs).toMatchObject({ formatCode: expected, sourceLinked: "0" });
    }
  });

  it("scaling 子序恒为 orientation → max → min；只写提供的边界，max/min 数值原样", () => {
    const onlyMax = axes(buildXml(baseSpec({ yAxis: { max: 250.5 } })).root).val;
    expect(childNames(must(onlyMax, "c:scaling"))).toEqual(["c:orientation", "c:max"]);
    expect(val(must(must(onlyMax, "c:scaling"), "c:max"))).toBe("250.5");

    const onlyMin = axes(buildXml(baseSpec({ yAxis: { min: -2.75 } })).root).val;
    expect(childNames(must(onlyMin, "c:scaling"))).toEqual(["c:orientation", "c:min"]);
    expect(val(must(must(onlyMin, "c:scaling"), "c:min"))).toBe("-2.75");

    const both = axes(buildXml(baseSpec({ yAxis: { max: 0.75, min: -0.25 } })).root).val;
    expect(childNames(must(both, "c:scaling"))).toEqual(["c:orientation", "c:max", "c:min"]);
    expect(val(must(must(both, "c:scaling"), "c:max"))).toBe("0.75");
    expect(val(must(must(both, "c:scaling"), "c:min"))).toBe("-0.25");

    const none = axes(buildXml(baseSpec()).root).val;
    expect(childNames(must(none, "c:scaling"))).toEqual(["c:orientation"]);
    // 无 yAxis.title 时不写值轴 c:title
    expect(opt(none, "c:title")).toBeUndefined();
    expect(opt(onlyMax, "c:title")).toBeUndefined();
  });
});

describe("ChartML · bar 条形图", () => {
  const spec = baseSpec({
    type: "bar",
    showDataLabels: true,
    yAxis: { title: "Share", min: 0, max: 1, numberFormat: "percent" },
  });

  it("c:barChart + barDir=bar、grouping=clustered；类别轴在左(l)、值轴在下(b)", () => {
    const { root } = buildXml(spec);
    const area = plot(root);
    expect(childNames(area)).toEqual(["c:layout", "c:barChart", "c:catAx", "c:valAx"]);
    const bar = must(area, "c:barChart");
    expect(childNames(bar)).toEqual(["c:barDir", "c:grouping", "c:varyColors", "c:ser", "c:ser", "c:axId", "c:axId"]);
    expect(val(must(bar, "c:barDir"))).toBe("bar");
    expect(val(must(bar, "c:grouping"))).toBe("clustered");
    expect(val(must(bar, "c:varyColors"))).toBe("0");
    const { cat, val: valAx } = axes(root);
    expect(val(must(cat, "c:axPos"))).toBe("l");
    expect(val(must(valAx, "c:axPos"))).toBe("b");
    expect(must(valAx, "c:numFmt").attrs.formatCode).toBe("0%");
    expect(childNames(must(valAx, "c:scaling"))).toEqual(["c:orientation", "c:max", "c:min"]);
    expect(descendants(valAx, "c:majorGridlines")).toHaveLength(1);
    const labels = descendants(root, "c:dLbls");
    expect(labels).toHaveLength(2);
    for (const node of labels) {
      expect(must(node, "c:numFmt").attrs.formatCode).toBe("0%");
      expect(opt(node, "c:dLblPos")).toBeUndefined();
    }
    expect(seriesOf(root).map((ser) => solidColor(must(ser, "c:spPr")))).toEqual(["2B6B78", "B56A28"]);
  });
});

describe("ChartML · line 折线图", () => {
  const spec = baseSpec({ type: "line", showDataLabels: true, yAxis: { numberFormat: "number" } });

  it("c:lineChart + grouping=standard；ser 子序含 marker/dLbls/smooth", () => {
    const { root } = buildXml(spec);
    const area = plot(root);
    expect(childNames(area)).toEqual(["c:layout", "c:lineChart", "c:catAx", "c:valAx"]);
    const line = must(area, "c:lineChart");
    expect(childNames(line)).toEqual(["c:grouping", "c:varyColors", "c:ser", "c:ser", "c:axId", "c:axId"]);
    expect(val(must(line, "c:grouping"))).toBe("standard");
    expect(val(must(line, "c:varyColors"))).toBe("0");
    expect(childrenNamed(line, "c:axId").map((item) => item.attrs.val)).toEqual(["1", "2"]);

    const series = seriesOf(root);
    expect(series).toHaveLength(2);
    for (const [index, ser] of series.entries()) {
      expect(childNames(ser)).toEqual(["c:idx", "c:order", "c:tx", "c:spPr", "c:marker", "c:dLbls", "c:cat", "c:val", "c:smooth"]);
      expect(val(must(ser, "c:idx"))).toBe(String(index));
      expect(val(must(ser, "c:order"))).toBe(String(index));
      const color = index === 0 ? "2B6B78" : "B56A28";
      const ln = must(must(ser, "c:spPr"), "a:ln");
      expect(ln.attrs).toMatchObject({ w: "25400", cap: "flat", cmpd: "sng", algn: "ctr" });
      expect(childNames(ln)).toEqual(["a:solidFill"]);
      expect(solidColor(ln)).toBe(color);
      const marker = must(ser, "c:marker");
      expect(childNames(marker)).toEqual(["c:symbol", "c:size", "c:spPr"]);
      expect(val(must(marker, "c:symbol"))).toBe("circle");
      expect(val(must(marker, "c:size"))).toBe("6");
      expect(solidColor(must(marker, "c:spPr"))).toBe(color);
      expect(val(must(ser, "c:smooth"))).toBe("0");
    }
    const { cat, val: valAx } = axes(root);
    expect(val(must(cat, "c:axPos"))).toBe("b");
    expect(val(must(valAx, "c:axPos"))).toBe("l");
    expect(must(valAx, "c:numFmt").attrs.formatCode).toBe("General");
    for (const node of descendants(root, "c:dLbls")) {
      expect(must(node, "c:numFmt").attrs.formatCode).toBe("General");
      expect(val(must(node, "c:showVal"))).toBe("1");
      expect(opt(node, "c:dLblPos")).toBeUndefined();
    }
  });

  it("showDataLabels=false 时折线 ser 无 c:dLbls，仍保留 marker 与 smooth", () => {
    const { root } = buildXml({ ...spec, showDataLabels: false });
    for (const ser of seriesOf(root)) {
      expect(childNames(ser)).toEqual(["c:idx", "c:order", "c:tx", "c:spPr", "c:marker", "c:cat", "c:val", "c:smooth"]);
    }
    expect(descendants(root, "c:dLbls")).toHaveLength(0);
  });
});

describe("ChartML · pie 饼图", () => {
  it("c:pieChart + varyColors=1 + 单系列；无坐标轴/网格线；dPt 逐点使用主题分类色并循环", () => {
    const spec = samplePie({
      title: "Channel mix",
      showDataLabels: true,
      categories: ["Direct", "Partner", "Online", "Retail", "Web", "Phone", "Other"],
      series: [{ name: "Share", values: [24, 18, 15, 12, 10, 9, 12] }],
    });
    const { root } = buildXml(spec);
    const area = plot(root);
    expect(childNames(area)).toEqual(["c:layout", "c:pieChart"]);
    expect(opt(area, "c:catAx")).toBeUndefined();
    expect(opt(area, "c:valAx")).toBeUndefined();
    expect(opt(area, "c:barChart")).toBeUndefined();
    expect(opt(area, "c:lineChart")).toBeUndefined();
    expect(descendants(root, "c:catAx")).toHaveLength(0);
    expect(descendants(root, "c:valAx")).toHaveLength(0);
    expect(descendants(root, "c:majorGridlines")).toHaveLength(0);

    const pie = must(area, "c:pieChart");
    expect(childNames(pie)).toEqual(["c:varyColors", "c:ser"]);
    expect(val(must(pie, "c:varyColors"))).toBe("1");
    const ser = must(pie, "c:ser");
    expect(childNames(ser)).toEqual([
      "c:idx",
      "c:order",
      "c:tx",
      "c:spPr",
      "c:dPt",
      "c:dPt",
      "c:dPt",
      "c:dPt",
      "c:dPt",
      "c:dPt",
      "c:dPt",
      "c:dLbls",
      "c:cat",
      "c:val",
    ]);
    expect(solidColor(must(ser, "c:spPr"))).toBe("2B6B78");
    const palette = testTheme.colors.default!.data.categorical.map((color) => color.replace("#", "").toUpperCase());
    const expected = spec.categories.map((_, index) => palette[index % palette.length]!);
    const points = childrenNamed(ser, "c:dPt");
    expect(points).toHaveLength(7);
    for (const [index, point] of points.entries()) {
      expect(childNames(point)).toEqual(["c:idx", "c:bubble3D", "c:spPr"]);
      expect(val(must(point, "c:idx"))).toBe(String(index));
      expect(val(must(point, "c:bubble3D"))).toBe("0");
      expect(solidColor(must(point, "c:spPr"))).toBe(expected[index]);
    }
    expect(expected[6]).toBe("2B6B78"); // 第 7 个扇区回到 data.categorical[0]

    const labels = must(ser, "c:dLbls");
    expect(childNames(labels)).toEqual([
      "c:numFmt",
      "c:spPr",
      "c:txPr",
      "c:dLblPos",
      "c:showLegendKey",
      "c:showVal",
      "c:showCatName",
      "c:showSerName",
      "c:showPercent",
      "c:showBubbleSize",
    ]);
    expect(val(must(labels, "c:dLblPos"))).toBe("outEnd");
    expect(val(must(labels, "c:showVal"))).toBe("1");
    expect(path(ser, "c:cat", "c:strRef", "c:f").text).toBe("Sheet1!$A$2:$A$8");
    expect(path(ser, "c:val", "c:numRef", "c:f").text).toBe("Sheet1!$B$2:$B$8");
    expect(path(ser, "c:tx", "c:strRef", "c:f").text).toBe("Sheet1!$B$1");
  });

  it("pie showDataLabels=false：无 dLbls；无标题/图例时结构仍合法", () => {
    const { root } = buildXml(samplePie({ showLegend: false }));
    const ser = must(must(plot(root), "c:pieChart"), "c:ser");
    expect(childNames(ser)).toEqual(["c:idx", "c:order", "c:tx", "c:spPr", "c:dPt", "c:dPt", "c:dPt", "c:dPt", "c:cat", "c:val"]);
    expect(descendants(root, "c:dLbls")).toHaveLength(0);
    const chart = must(root, "c:chart");
    expect(childNames(chart)).toEqual(["c:autoTitleDeleted", "c:plotArea", "c:plotVisOnly", "c:dispBlanksAs"]);
  });

  it("作者显式指定 series[0].color 时逐点颜色使用该覆盖色（整张饼一致）", () => {
    const { root } = buildXml(samplePie({ series: [{ name: "Share", values: [42, 23, 19, 16], color: "primary" }] }));
    const ser = must(must(plot(root), "c:pieChart"), "c:ser");
    expect(solidColor(must(ser, "c:spPr"))).toBe("AE4229");
    expect(childrenNamed(ser, "c:dPt").map((point) => solidColor(must(point, "c:spPr")))).toEqual(["AE4229", "AE4229", "AE4229", "AE4229"]);
  });

  it("手工构造/丢失内部元数据的 ResolvedChartSpec：从系列色派生确定性 dPt，首点严格等于系列色", () => {
    const resolved = resolveChartSpec(samplePie(), testTheme, "default").chart!;
    const cloned = structuredClone(resolved); // 非枚举 symbol 元数据被丢弃
    const parts = buildChartParts(cloned, { chartId: 2 });
    const root = parseXml(parts.chartXml);
    const points = childrenNamed(must(must(plot(root), "c:pieChart"), "c:ser"), "c:dPt");
    const colors = points.map((point) => solidColor(must(point, "c:spPr")));
    expect(colors).toHaveLength(4);
    expect(colors[0]).toBe("2B6B78");
    expect(colors.every((color) => /^[0-9A-F]{6}$/.test(color))).toBe(true);
    expect(new Set(colors).size).toBe(4);
    // 再生成一次完全一致
    expect(buildChartParts(cloned, { chartId: 2 }).chartXml).toBe(parts.chartXml);
  });
});

describe("ChartML · 字体、颜色、字号与转义", () => {
  it("所有文本节点（title/legend/axis/axisTitle/dLabels/chartSpace）的 latin 与 ea 均使用 style.fontFamily", () => {
    const theme = themeClone();
    theme.data.chart.fontStack = "heading";
    theme.data.chart.titleSize = 18.6;
    theme.data.chart.labelSize = 11.3;
    theme.data.chart.axisSize = 10;
    theme.data.chart.legendSize = 12.4;
    const { root, chart } = buildXml(
      baseSpec({ title: "T", showDataLabels: true, yAxis: { title: "Y" } }),
      theme,
    );
    expect(chart.style.fontFamily).toBe("Source Han Serif CN");
    const latins = descendants(root, "a:latin");
    const eas = descendants(root, "a:ea");
    expect(latins.length).toBeGreaterThanOrEqual(7);
    expect(latins.every((node) => node.attrs.typeface === "Source Han Serif CN")).toBe(true);
    expect(eas.length).toBe(latins.length);
    expect(eas.every((node) => node.attrs.typeface === "Source Han Serif CN")).toBe(true);

    // px → centipoints：Math.round(px × 75)
    expect(path(root, "c:chart", "c:title", "c:tx", "c:rich", "a:p", "a:r", "a:rPr").attrs.sz).toBe(String(Math.round(18.6 * 75)));
    expect(path(root, "c:chart", "c:legend", "c:txPr", "a:p", "a:pPr", "a:defRPr").attrs.sz).toBe(String(Math.round(12.4 * 75)));
    expect(path(axes(root).val, "c:title", "c:tx", "c:rich", "a:p", "a:r", "a:rPr").attrs.sz).toBe("750");
    expect(path(axes(root).cat, "c:txPr", "a:p", "a:pPr", "a:defRPr").attrs.sz).toBe("750");
    for (const labels of descendants(root, "c:dLbls")) {
      expect(path(labels, "c:txPr", "a:p", "a:pPr", "a:defRPr").attrs.sz).toBe(String(Math.round(11.3 * 75)));
    }
    expect(path(root, "c:txPr", "a:p", "a:pPr", "a:defRPr").attrs.sz).toBe(String(Math.round(11.3 * 75)));
  });

  it("颜色全部输出为大写 6 位 a:srgbClr，不使用 schemeClr/prstClr/sysClr", () => {
    for (const type of ["column", "bar", "line", "pie"] as const) {
      const spec = type === "pie" ? samplePie({ showDataLabels: true }) : baseSpec({ type, showDataLabels: true, yAxis: { title: "Y" } });
      const { root } = buildXml(spec);
      const colors = descendants(root, "a:srgbClr");
      expect(colors.length).toBeGreaterThan(0);
      expect(colors.every((node) => /^[0-9A-F]{6}$/.test(node.attrs.val ?? ""))).toBe(true);
      expect(descendants(root, "a:schemeClr")).toHaveLength(0);
      expect(descendants(root, "a:prstClr")).toHaveLength(0);
      expect(descendants(root, "a:sysClr")).toHaveLength(0);
    }
  });

  it("标题、坐标轴标题、系列名、分类名中的 XML 特殊字符与 Unicode 被正确转义并可还原", () => {
    const title = `R&D <Q1> "alpha" 'beta' 中文 🚀`;
    const categories = [`A<B & C>`, `"quoted"`, `'single'`, `line\nbreak`];
    const names = [`Sales & <Gross>`, `净利 "Net" 'x'`];
    const axisTitle = `USD & <Earnings> "k"`;
    const spec: ChartSpecDef = {
      type: "column",
      title,
      categories,
      series: [
        { name: names[0]!, values: [1, 2, 3, 4] },
        { name: names[1]!, values: [-1, 2.5, 0, 1e-7] },
      ],
      showDataLabels: true,
      yAxis: { title: axisTitle, min: 0, max: 4000000 },
    };
    const { xml, root } = buildXml(spec);
    expect(xml).toContain("R&amp;D &lt;Q1&gt;");
    expect(path(root, "c:chart", "c:title", "c:tx", "c:rich", "a:p", "a:r", "a:t").text).toBe(title);
    expect(path(axes(root).val, "c:title", "c:tx", "c:rich", "a:p", "a:r", "a:t").text).toBe(axisTitle);
    const series = seriesOf(root);
    expect(series.map((ser) => path(ser, "c:tx", "c:strRef", "c:strCache", "c:pt", "c:v").text)).toEqual(names);
    for (const ser of series) {
      expect(childrenNamed(must(path(ser, "c:cat", "c:strRef"), "c:strCache"), "c:pt").map((pt) => must(pt, "c:v").text)).toEqual(categories);
    }
    expect(childrenNamed(must(path(series[1]!, "c:val", "c:numRef"), "c:numCache"), "c:pt").map((pt) => must(pt, "c:v").text)).toEqual([
      "-1",
      "2.5",
      "0",
      "1e-7",
    ]);
  });

  it("空字符串系列名/分类按 resolve 契约不会出现（只校验非空分类）；数字格式 -0 规范为 0、大数/小数原样缓存", () => {
    const spec = baseSpec({
      categories: ["A", "B", "C"],
      series: [{ name: "S", values: [-0, 0.1 + 0.2, 123456789.125] }],
    });
    const { root } = buildXml(spec);
    const ptTexts = childrenNamed(must(path(seriesOf(root)[0]!, "c:val", "c:numRef"), "c:numCache"), "c:pt").map((pt) => must(pt, "c:v").text);
    expect(ptTexts).toEqual(["0", "0.30000000000000004", "123456789.125"]);
  });
});

describe("ChartML · 确定性", () => {
  it("同一 resolved spec + 相同 language 两次生成 chartXml 字符串完全相同；chartId 不影响 chartXml", () => {
    const resolved = resolveChartSpec(baseSpec({ title: "Det", showDataLabels: true }), testTheme, "default").chart!;
    const a = buildChartParts(resolved, { chartId: 1, language: "zh-CN" });
    const b = buildChartParts(resolved, { chartId: 9, language: "zh-CN" });
    expect(a.chartXml).toBe(b.chartXml);
    expect(a.chartXml).toBe(buildChartParts(resolved, { chartId: 1, language: "zh-CN" }).chartXml);
    expect(buildChartParts(resolved, { chartId: 1, language: "en-US" }).chartXml).not.toBe(a.chartXml);
  });
});
