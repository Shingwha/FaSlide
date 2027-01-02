import { beforeAll, describe, expect, it } from "vitest";
import * as S from "@faslide/sdk";
import { compileDeck } from "@faslide/compiler";
import type { FontRegistry } from "@faslide/fonts";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts, deckOf } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

async function exportZip(theme: S.Theme, children: S.AuthorNode[]) {
  const result = await compileOk(theme, children, { fonts });
  const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
  return { result, bytes, zip: unzipSync(bytes) };
}

function chartXml(zip: Record<string, Uint8Array>, id: number): string {
  const bytes = zip[`ppt/charts/chart${id}.xml`];
  expect(bytes, `ppt/charts/chart${id}.xml`).toBeTruthy();
  return strFromU8(bytes!);
}

function piePointColors(xml: string): string[] {
  return [...xml.matchAll(/<c:dPt>.*?<a:srgbClr val="([0-9A-F]{6})"\/><\/a:solidFill>/g)].map(
    (match) => `#${match[1]!.toLowerCase()}`,
  );
}

describe("native chart authoring and export", () => {
  it("preserves theme and local palettes and honors an explicit series color", async () => {
    const palette = ["#2447FF", "#FF5C5C", "#00A878", "#F4B400"];
    const adapted = ["#AA2200", "#007755", "#2244CC"];
    const theme = S.defineTheme({
  id: "native-charts-test",
      colors: { ...COLORS },
      chartStyles: { light: { palette, label: { color: "#1F2937", fontSize: 16 } } },
      chartPalettes: { categorical: adapted as any },
    });
    const local: S.ChartStyleInput = {
      palette: palette.map((color) => color as `#${string}`),
      fontFamily: theme.fonts.heading,
      label: { color: theme.colors.text, fontSize: 15 },
    };
    const categories = ["Q1", "Q2", "Q3", "Q4"];
    const values = [0.38, 0.26, 0.2, 0.16];
    const { result, zip } = await exportZip(theme, [
      S.chart({ id: "theme-donut", type: "doughnut", categories, series: [{ name: "Share", values }], style: theme.chartStyles.light, showDataLabels: true, yAxis: { numberFormat: "percent" }, frame: [20, 20, 280, 180] }),
      S.chart({ id: "local-donut", type: "doughnut", categories, series: [{ name: "Share", values }], style: local, showDataLabels: true, frame: [310, 20, 280, 180] }),
      S.chart({ id: "local-column", type: "column", categories, series: [{ name: "Score", values: [3, 5, 2, 4] }], style: local, frame: [600, 20, 280, 180] }),
      S.chart({ id: "explicit-donut", type: "doughnut", categories, series: [{ name: "Share", values, color: theme.colors.accent }], style: theme.chartStyles.light, frame: [890, 20, 280, 180] }),
      S.chart({ id: "default-donut", type: "doughnut", categories, series: [{ name: "Share", values }], showDataLabels: true, frame: [20, 220, 280, 180] }),
    ]);
    const byId = new Map((result.scene.pages[0]!.nodes as any[]).map((node) => [node.id, node]));
    const lowerPalette = palette.map((color) => color.toLowerCase());
    const lowerAdapted = adapted.map((color) => color.toLowerCase());
    expect(byId.get("theme-donut").chart.sliceColors).toEqual(lowerPalette);
    expect(byId.get("local-donut").chart.sliceColors).toEqual(lowerPalette);
    expect(byId.get("explicit-donut").chart.sliceColors).toEqual(Array(4).fill(COLORS.accent.toLowerCase()));
    expect(byId.get("default-donut").chart.sliceColors).toEqual([...lowerAdapted, lowerAdapted[0]]);
    const column = byId.get("local-column").chart;
    expect(column.series[0].color).toBe("#2447ff");
    expect(column.style).toMatchObject({ fontStack: "heading", labelColor: "#111827", labelSize: 15 });

    expect(piePointColors(chartXml(zip, 1))).toEqual(lowerPalette);
    expect(piePointColors(chartXml(zip, 2))).toEqual(lowerPalette);
    expect(chartXml(zip, 3)).toMatch(/<c:barChart>.*<c:spPr><a:solidFill><a:srgbClr val="2447FF"\/>/s);
    expect(piePointColors(chartXml(zip, 4))).toEqual(Array(4).fill("#8a4b0f"));
    expect(piePointColors(chartXml(zip, 5))).toEqual([...lowerAdapted, lowerAdapted[0]]);
  });

  it("resolves complete chart text roles, plain role patches, fonts, and legend colors consistently", async () => {
    const styleTheme = S.defineTheme({
  id: "native-charts-test-1",
      colors: { ...COLORS, text: "#223344", accent: "#AA2200" },
      fonts: { heading: "Source Han Serif CN", body: "MiSans" },
      chartStyles: {
        brand: {
          fontFamily: "heading",
          title: { fontSize: 30, color: "#123456" },
          label: { fontSize: 15, color: "text", fontStyle: "italic", textDecoration: "underline", letterSpacing: 1.5 },
          legend: { color: "primary" },
        },
      },
    });
    const local: S.ChartStyleInput = {
      fontFamily: styleTheme.fonts.heading,
      title: { fontSize: 27, color: styleTheme.colors.accent, fontStyle: "italic" },
      label: { fontSize: 14 },
    };
    const chart = (id: string, style?: S.ChartStyleLike) => S.chart({
      id, frame: [20, 20, 360, 220], type: "column", title: "Revenue", categories: ["A", "B"],
      series: [{ name: "Actual", values: [1, 2] }], ...(style ? { style } : {}),
    });
    const { result, zip } = await exportZip(styleTheme, [chart("brand", styleTheme.chartStyles.brand), chart("local", local), chart("neutral")]);
    const byId = new Map((result.scene.pages[0]!.nodes as any[]).map((node) => [node.id, node]));
    expect(byId.get("brand").chart.style).toMatchObject({
      fontStack: "heading",
      titleFontFamily: "Tiny Display",
      labelFontFamily: "Tiny Display",
      axisFontFamily: "Tiny Display",
      legendFontFamily: "Tiny Display",
      titleSize: 30,
      titleColor: "#123456",
      labelSize: 15,
      labelColor: "#223344",
      legendColor: "#1f3a93",
    });
    expect(byId.get("local").chart.style).toMatchObject({
      fontStack: "heading",
      titleFontFamily: "Tiny Display",
      labelFontFamily: "Tiny Display",
      titleSize: 27,
      titleColor: "#aa2200",
      labelSize: 14,
      labelColor: "#17272b",
      legendColor: "#17272b",
    });
    expect(byId.get("neutral").chart.style).toMatchObject({
      fontStack: "__baseline",
      titleSize: 20,
      titleColor: "#17272b",
      labelSize: 13,
      labelColor: "#17272b",
      axisColor: "#52606a",
      legendColor: "#17272b",
      gridColor: "#d5cdbd",
    });
    expect(byId.get("brand").chart.style.roles.label).toMatchObject({ fontFamily: "Tiny Display", size: 15, italic: true, underline: true, tracking: 1.5, color: "#223344" });
    expect(byId.get("local").chart.style.roles.title).toMatchObject({ fontFamily: "Tiny Display", size: 27, italic: true, underline: false, tracking: 0, color: "#aa2200" });
    expect(byId.get("local").chart.style.roles.label).toMatchObject({ italic: false, underline: false, tracking: 0 });
    expect(byId.get("neutral").chart.style.roles.title).toMatchObject({ italic: false, underline: false, tracking: 0 });
    const brandXml = chartXml(zip, 1);
    expect(brandXml).toContain("Tiny Display");
    expect(brandXml).toContain('<a:srgbClr val="123456"/>');
    expect(brandXml).toContain('<a:srgbClr val="223344"/>');
    expect(brandXml).toContain('<a:srgbClr val="1F3A93"/>');
    expect(brandXml).toContain('i="1" u="sng" strike="noStrike" spc="113"');
    expect(chartXml(zip, 2)).toContain('i="1" u="none" strike="noStrike">');
  });

  it("writes percentage labels for circular charts and formatted custom waterfall labels", async () => {
    const theme = S.defineTheme({
  id: "native-charts-test-2", colors: { ...COLORS } });
    const { zip } = await exportZip(theme, [
      S.chart({ id: "percent-donut", type: "doughnut", categories: ["One", "Two", "Three"], series: [{ name: "Share", values: [0.38, 0.42, 0.2] }], showDataLabels: true, yAxis: { numberFormat: "percent" }, frame: [20, 20, 280, 220] }),
      S.chart({ id: "waterfall-percent", type: "waterfall", categories: ["Growth", "More", "Drop"], series: [{ name: "Net", values: [0.25, 0.1, -0.05] }], showDataLabels: true, yAxis: { numberFormat: "percent" }, frame: [320, 20, 360, 240] }),
      S.chart({ id: "waterfall-count", type: "waterfall", categories: ["Start", "Add"], series: [{ name: "People", values: [1.6, -0.4] }], showDataLabels: true, yAxis: { numberFormat: "integer" }, frame: [700, 20, 320, 240] }),
    ]);
    const donutXml = chartXml(zip, 1);
    expect(donutXml).toContain('<c:dLbls><c:numFmt formatCode="0%" sourceLinked="0"/>');
    expect(donutXml).not.toMatch(/<c:(?:valAx|catAx)>/);
    expect(piePointColors(donutXml)).toHaveLength(3);

    const labels = (xml: string) => [...xml.matchAll(/<a:t>([^<]+)<\/a:t>/g)].map((match) => match[1]);
    const waterfallXml = chartXml(zip, 2);
    expect(waterfallXml).toContain('<c:barChart><c:barDir val="col"/><c:grouping val="stacked"/>');
    expect(waterfallXml).not.toContain("waterfallChart");
    expect(waterfallXml).toMatch(/<c:dLbls><c:dLbl>/);
    expect(labels(waterfallXml)).toEqual(expect.arrayContaining(["+25%", "+10%", "-5%"]));
    expect(labels(chartXml(zip, 3))).toEqual(expect.arrayContaining(["+2", "0"]));
  });

  it("exports treemap and sunburst as deterministic native ChartEx with embedded hierarchy workbooks", async () => {
    const theme = S.defineTheme({
  id: "native-charts-test-3",
      colors: { ...COLORS },
      chartStyles: { brand: { palette: ["#2563EB", "#F59E0B", "#10B981"], label: { fontSize: 14 } } },
    });
    const nodes = [{ name: "Company", children: [
      { name: "East", children: [{ name: "Shanghai", value: 20 }, { name: "Hangzhou", value: 25 }] },
      { name: "North", value: 30 },
      { name: "South", children: [{ name: "Guangzhou", value: 15 }] },
    ] }];
    const children: S.AuthorNode[] = [
      S.chart({ id: "tree", type: "treemap", nodes, seriesName: "Revenue", title: "Regional revenue", style: theme.chartStyles.brand, frame: [30, 30, 500, 300] }),
      S.chart({ id: "column", type: "column", categories: ["A", "B"], series: [{ name: "Income", values: [1, 2] }], frame: [550, 30, 260, 180] }),
      S.chart({ id: "sun", type: "sunburst", nodes, seriesName: "Revenue", title: "Regional revenue", style: theme.chartStyles.brand, frame: [560, 240, 360, 300] }),
    ];
    const first = await exportZip(theme, children);
    const second = await exportZip(theme, children);
    const nodesOut = first.result.scene.pages[0]!.nodes as any[];
    const tree = nodesOut.find((node) => node.id === "tree");
    expect(tree).toMatchObject({ kind: "chartex", chart: { type: "treemap", depth: 3 } });
    expect(tree.chart.rows.map((row: any) => [row.path, row.value])).toEqual([
      [["Company", "East", "Shanghai"], 20],
      [["Company", "East", "Hangzhou"], 25],
      [["Company", "Company", "North"], 30],
      [["Company", "South", "Guangzhou"], 15],
    ]);
    expect(nodesOut.filter((node) => node.kind === "chartex").map((node) => node.id)).toEqual(["tree", "sun"]);

    const paths = Object.keys(first.zip);
    expect(paths).toEqual(expect.arrayContaining([
      "ppt/charts/chartEx1.xml", "ppt/charts/style1.xml", "ppt/charts/colors1.xml",
      "ppt/charts/chart2.xml",
      "ppt/charts/chartEx3.xml", "ppt/charts/style3.xml", "ppt/charts/colors3.xml",
      "ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx", "ppt/embeddings/Microsoft_Excel_Worksheet3.xlsx",
      "ppt/media/chartex-fallback.png",
    ]));
    const contentTypes = strFromU8(first.zip["[Content_Types].xml"]!);
    for (const type of ["chartex+xml", "chartstyle+xml", "chartcolorstyle+xml"]) {
      expect(contentTypes).toContain(type);
    }
    const treemapXml = strFromU8(first.zip["ppt/charts/chartEx1.xml"]!);
    const sunXml = strFromU8(first.zip["ppt/charts/chartEx3.xml"]!);
    expect(treemapXml).toContain('<cx:series layoutId="treemap"');
    expect(treemapXml).toContain('<cx:parentLabelLayout val="overlapping"/>');
    expect(treemapXml).toContain('<cx:lvl ptCount="4"><cx:pt idx="0">Shanghai</cx:pt>');
    expect(treemapXml).toContain("Regional revenue");
    expect(sunXml).toContain('<cx:series layoutId="sunburst"');
    expect(sunXml).not.toContain("parentLabelLayout");
    expect(treemapXml).toBe(strFromU8(second.zip["ppt/charts/chartEx1.xml"]!));

    const slideXml = strFromU8(first.zip["ppt/slides/slide1.xml"]!);
    expect(slideXml).toContain('xmlns:cx1="http://schemas.microsoft.com/office/drawing/2015/9/8/chartex"');
    expect(slideXml.match(/<mc:Choice Requires="cx1">/g)).toHaveLength(2);
    expect(slideXml.match(/<mc:Fallback>/g)).toHaveLength(2);
    expect(slideXml).toContain("<p:spPr><a:xfrm>");
    expect(slideXml).not.toContain("<p:spPr><p:xfrm>");
    expect(strFromU8(first.zip["ppt/slides/_rels/slide1.xml.rels"]!)).toContain("../charts/chartEx1.xml");
    const nested = unzipSync(first.zip["ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx"]!);
    const shared = strFromU8(nested["xl/sharedStrings.xml"]!);
    for (const text of ["Company", "East", "Shanghai", "Hangzhou", "Revenue"]) expect(shared).toContain(text);
    expect(strFromU8(nested["xl/worksheets/sheet1.xml"]!)).toContain(">20<");
  });

  it("writes radar series without the invalid smooth element", async () => {
    const theme = S.defineTheme({
  id: "native-charts-test-4", colors: { ...COLORS } });
    const { zip } = await exportZip(theme, [
      S.chart({ id: "radar", type: "radar", categories: ["A", "B", "C"], series: [{ name: "One", values: [2, 4, 3] }], radarStyle: "marker", frame: [20, 20, 360, 280] }),
    ]);
    expect(chartXml(zip, 1)).not.toContain("<c:smooth");
  });

  it("fills area series without an outline and strokes only the top edge with a hidden companion line", async () => {
    const theme = S.defineTheme({
  id: "native-charts-test-5", colors: { ...COLORS } });
    const { zip } = await exportZip(theme, [
      S.chart({ id: "area", type: "area", categories: ["A", "B", "C"], series: [
        { name: "One", values: [1, 3, 2] },
        { name: "Two", values: [2, 2, 4] },
      ], showLegend: true, showDataLabels: true, frame: [20, 20, 360, 240] }),
      S.chart({ id: "combo", type: "combo", categories: ["A", "B"], series: [
        { name: "Bars", type: "column", values: [2, 4] },
        { name: "Band", type: "area", values: [1, 2] },
      ], showLegend: true, frame: [400, 20, 360, 240] }),
    ]);
    const areaXml = chartXml(zip, 1);
    const areaGroup = areaXml.match(/<c:areaChart>.*?<\/c:areaChart>/s)![0];
    const lineGroup = areaXml.match(/<c:lineChart>.*?<\/c:lineChart>/s)![0];
    expect(areaGroup.match(/<c:ser>/g)).toHaveLength(2);
    expect(areaGroup.match(/<a:ln><a:noFill\/><\/a:ln>/g)).toHaveLength(2);
    expect(areaGroup).toContain("<c:dLbls>");
    expect(lineGroup.match(/<c:ser>/g)).toHaveLength(2);
    expect(lineGroup.match(/<c:marker><c:symbol val="none"\/><\/c:marker>/g)).toHaveLength(2);
    expect(lineGroup).not.toContain("<c:dLbls>");
    expect(lineGroup).toContain('<c:idx val="2"/>');
    expect(lineGroup).toContain('<c:idx val="3"/>');
    expect(areaXml).toContain('<c:legendEntry><c:idx val="2"/><c:delete val="1"/></c:legendEntry><c:legendEntry><c:idx val="3"/><c:delete val="1"/></c:legendEntry>');

    const comboXml = chartXml(zip, 2);
    expect(comboXml).toContain("<c:areaChart>");
    expect(comboXml).toContain('<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/><c:ser><c:idx val="3"/>');
    expect(comboXml).toContain('<c:legendEntry><c:idx val="3"/><c:delete val="1"/></c:legendEntry>');
    expect(comboXml).not.toContain('<c:legendEntry><c:idx val="0"/>');
  });

  it("guards chart-type-specific data label positions and maps semantic names", async () => {
    const theme = S.defineTheme({
  id: "native-charts-test-6",
      colors: { ...COLORS },
      chartStyles: { unsafe: { dataLabels: { position: "outEnd" } } },
    });
    const result = await compileOk(theme, [
      S.chart({ id: "line", type: "line", categories: ["A", "B"], series: [{ name: "Trend", values: [1, 2] }], showDataLabels: true, style: theme.chartStyles.unsafe, frame: [20, 20, 280, 180] }),
      S.chart({ id: "doughnut", type: "doughnut", categories: ["A", "B"], series: [{ name: "Share", values: [0.4, 0.6] }], showDataLabels: true, style: theme.chartStyles.unsafe, frame: [320, 20, 280, 180] }),
      S.chart({ id: "bar", type: "bar", categories: ["A", "B"], series: [{ name: "Value", values: [1, 2] }], showDataLabels: true, style: theme.chartStyles.unsafe, frame: [620, 20, 280, 180] }),
      S.chart({ id: "pie", type: "pie", categories: ["A", "B"], series: [{ name: "Share", values: [0.4, 0.6] }], showDataLabels: true, style: theme.chartStyles.unsafe, frame: [920, 20, 280, 180] }),
      S.chart({ id: "center", type: "column", categories: ["A", "B"], series: [{ name: "Value", values: [1, 2] }], showDataLabels: true, style: { dataLabels: { position: "center" } }, frame: [20, 220, 280, 180] }),
      S.chart({ id: "inside-base", type: "column", categories: ["A", "B"], series: [{ name: "Value", values: [1, 2] }], showDataLabels: true, style: { dataLabels: { position: "insideBase" } }, frame: [320, 220, 280, 180] }),
      S.chart({ id: "doughnut-center", type: "doughnut", categories: ["A", "B"], series: [{ name: "Share", values: [0.4, 0.6] }], showDataLabels: true, style: { dataLabels: { position: "center", showValue: false, showPercent: true } }, frame: [620, 220, 280, 180] }),
      S.chart({ id: "doughnut-inend", type: "doughnut", categories: ["A", "B"], series: [{ name: "Share", values: [0.4, 0.6] }], showDataLabels: true, style: { dataLabels: { position: "inEnd" } }, frame: [920, 220, 280, 180] }),
      S.chart({ id: "pie-center", type: "pie", categories: ["A", "B"], series: [{ name: "Share", values: [0.4, 0.6] }], showDataLabels: true, style: { dataLabels: { position: "center" } }, frame: [20, 420, 280, 180] }),
    ], { fonts });

    const labelDiagnostics = result.diagnostics.filter((item) => item.code === "CAPABILITY_APPROXIMATION");
    expect(labelDiagnostics.map((item) => item.details?.chartType)).toEqual(expect.arrayContaining(["line", "doughnut"]));
    expect(labelDiagnostics.filter((item) => item.details?.chartType === "doughnut")).toHaveLength(3);
    const nodes = result.scene.pages[0]!.nodes as any[];
    for (const id of ["line", "doughnut", "doughnut-center", "doughnut-inend"]) {
      const node = nodes.find((item) => item.id === id);
      expect(node.chart.style.dataLabels.position).toBeUndefined();
      // Defense in depth: even hand-built invalid IR must not produce repair-triggering ChartML.
      node.chart.style.dataLabels.position = "outEnd";
    }

    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const zip = unzipSync(bytes);
    expect(chartXml(zip, 1)).not.toContain('<c:dLblPos val="outEnd"/>');
    expect(chartXml(zip, 2)).not.toContain('<c:dLblPos val="outEnd"/>');
    expect(chartXml(zip, 3)).toContain('<c:dLblPos val="outEnd"/>');
    expect(chartXml(zip, 4)).toContain('<c:dLblPos val="outEnd"/>');
    expect(chartXml(zip, 5)).toContain('<c:dLblPos val="ctr"/>');
    expect(chartXml(zip, 6)).toContain('<c:dLblPos val="inBase"/>');
    expect(chartXml(zip, 7)).not.toContain("<c:dLblPos");
    expect(chartXml(zip, 8)).not.toContain("<c:dLblPos");
    expect(chartXml(zip, 9)).toContain('<c:dLblPos val="ctr"/>');
  });

  it("rolls up hierarchy levels and rejects malformed trees", async () => {
    const theme = S.defineTheme({
  id: "native-charts-test-7", colors: { ...COLORS } });
    const nodes = [{ name: "Company", children: [
      { name: "East", children: [{ name: "Shanghai", value: 20 }, { name: "Hangzhou", value: 25 }] },
      { name: "North", value: 30 },
      { name: "South", children: [{ name: "Guangzhou", value: 15 }] },
    ] }];
    const rolled = await compileOk(theme, [
      S.chart({ id: "rolled", type: "treemap", nodes, seriesName: "Revenue", maxDepth: 2, showDataLabels: false, frame: [20, 20, 400, 240] }),
    ], { fonts });
    const out = rolled.scene.pages[0]!.nodes[0] as any;
    expect(out.chart.depth).toBe(2);
    expect(out.chart.showDataLabels).toBe(false);
    expect(out.chart.rows.map((row: any) => [row.path, row.value])).toEqual([
      [["Company", "East"], 45],
      [["Company", "North"], 30],
      [["Company", "South"], 15],
    ]);

    const invalid = await compileDeck(deckOf(theme, [
      S.chart({
        id: "bad",
        type: "sunburst",
        frame: [20, 20, 400, 240],
        nodes: [
          { id: "dup", name: "A", value: -1, children: [{ id: "child", name: "B", value: 2 }] },
          { id: "dup", name: "C", value: 3 },
        ],
        maxDepth: 0,
      }),
    ]), { fonts });
    expect(invalid.diagnostics.map((item) => [item.code, item.locator?.nodeId, item.details?.field, item.details?.id])).toEqual([
      ["CHART_INVALID_DATA", "bad", "nodes", "dup"],
      ["CHART_INVALID_DATA", "bad", "maxDepth", undefined],
      ["CHART_INVALID_DATA", "bad", "nodes", undefined],
    ]);
    expect(invalid.scene.pages[0]!.nodes).toEqual([]);
  });
});
