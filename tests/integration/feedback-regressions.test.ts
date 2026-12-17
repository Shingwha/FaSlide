import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as S from "@faslide/sdk";
import { compileDeck, compileNormalizedDeck, compileProject, loadThemeFonts } from "@faslide/compiler";
import { normalizeAuthorDeck } from "../../packages/compiler/src/authoring/normalize";
import { contrastRatio, type AssetTable } from "@faslide/core";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import type { FontRegistry } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";

const repoRoot = resolve(".");
const FIXTURE = resolve(repoRoot, "tests/fixtures/projects/multifile-deck");
let fonts: FontRegistry;
let assets: AssetTable;

beforeAll(async () => {
  const compiled = await compileProject(FIXTURE);
  expect(compiled.result.diagnostics).toEqual([]);
  fonts = compiled.fonts;
  assets = compiled.assets;
});

const COLORS = {
  background: "#FFFFFF", surface: "#FFFFFF", text: "#111827", muted: "#52606D",
  primary: "#1F3A93", onPrimary: "#FFFFFF", border: "#D7DDE8",
  accent: "#8A4B0F", positive: "#15803D", warning: "#B45309", danger: "#B42318", info: "#1D4ED8",
} as const;

function deckOf(theme: S.Theme, children: S.AuthorNode[], title = "Regression") {
  return S.defineDeck({ title, theme, sections: [S.section({ id: "main", slides: [S.slide({ id: "page", children })] })] });
}

async function compile(theme: S.Theme, children: S.AuthorNode[]) {
  const result = await compileDeck(deckOf(theme, children), { fonts, assets });
  expect(result.diagnostics.map((d) => `${d.code}: ${d.message}`)).toEqual([]);
  return result;
}

async function exportZip(theme: S.Theme, children: S.AuthorNode[]) {
  const result = await compile(theme, children);
  const bytes = await writePptx(result.scene, { fonts, images: assets }, { deterministic: true });
  return { result, zip: unzipSync(bytes) };
}

function chartXml(zip: Record<string, Uint8Array>, id: number): string {
  const bytes = zip[`ppt/charts/chart${id}.xml`];
  expect(bytes, `ppt/charts/chart${id}.xml should exist`).toBeTruthy();
  return strFromU8(bytes!);
}

function piePointColors(xml: string): string[] {
  return [...xml.matchAll(/<c:dPt>.*?<a:srgbClr val="([0-9A-F]{6})"\/><\/a:solidFill>/g)].map((match) => `#${match[1]!.toLowerCase()}`);
}

function textSpan(shapes: any[], prefix: string): any {
  const node = shapes.find((shape) => shape.id.includes(prefix) && shape.text);
  expect(node, `text shape matching ${prefix}`).toBeTruthy();
  return node.text.paragraphs.flatMap((paragraph: any) => paragraph.lines.flatMap((line: any) => line.spans))[0];
}

function shapeTexts(shapes: any[]): Array<{ id: string; text: string; color: string; size: number }> {
  return shapes.filter((shape) => shape.text).map((shape) => {
    const span = shape.text.paragraphs[0].lines[0].spans[0];
    return { id: shape.id, text: span.text, color: span.color.toLowerCase(), size: span.fontSize };
  });
}

function primaryContrastsPassOver(fill: string, shapes: any[], prefix: string): boolean {
  const span = textSpan(shapes, prefix);
  return contrastRatio(span.color, fill) >= 4.5;
}

describe("chart authoring regressions", () => {
  it("keeps a multi-color style palette on uncolored doughnuts/pies and preserves explicit monochrome overrides", async () => {
    const palette = ["#2447FF", "#FF5C5C", "#00A878", "#F4B400"];
    const adapted = ["#AA2200", "#007755", "#2244CC"];
    const theme = S.defineTheme({
      name: "Charts",
      colors: { ...COLORS },
      fonts: { heading: "Source Han Serif CN", body: "MiSans" },
      chartStyles: { light: { palette, labelColor: "#1F2937", labelSize: 16 } },
      chartPalettes: { categorical: adapted as any },
    });
    const local = S.defineChartStyle({
      palette: theme.chartPalettes.categorical,
      font: theme.fonts.heading,
      labelColor: theme.colors.text,
      labelSize: 15,
    });
    const categories = ["首期", "增长", "流失", "其他"];
    const values = [0.38, 0.26, 0.2, 0.16];
    const { result, zip } = await exportZip(theme, [
      S.chart({ id: "theme-donut", type: "doughnut", categories, series: [{ name: "占比", values }], style: theme.chartStyles.light, showDataLabels: true, yAxis: { numberFormat: "percent" }, box: [20, 20, 280, 180] }),
      S.chart({ id: "local-donut", type: "doughnut", categories, series: [{ name: "占比", values }], style: local, showDataLabels: true, box: [310, 20, 280, 180] }),
      S.chart({ id: "theme-pie", type: "pie", categories, series: [{ name: "占比", values }], style: theme.chartStyles.light, box: [600, 20, 280, 180] }),
      S.chart({ id: "local-column", type: "column", categories: ["A", "B", "C", "D"], series: [{ name: "指标", values: [3, 5, 2, 4] }], style: local, box: [890, 20, 280, 180] }),
      S.chart({ id: "explicit-donut", type: "doughnut", categories, series: [{ name: "占比", values, color: theme.colors.accent }], style: theme.chartStyles.light, box: [20, 240, 280, 180] }),
    ]);
    const nodes = result.scene.pages[0]!.nodes as any[];
    const byId = new Map(nodes.map((node) => [node.id, node]));
    expect(byId.get("theme-donut").chart.sliceColors).toEqual(palette.map((color) => color.toLowerCase()));
    expect(byId.get("local-donut").chart.sliceColors).toEqual(["#aa2200", "#007755", "#2244cc", "#aa2200"]);
    expect(byId.get("theme-pie").chart.sliceColors).toEqual(palette.map((color) => color.toLowerCase()));
    expect(byId.get("explicit-donut").chart.sliceColors).toEqual(Array(4).fill(COLORS.accent.toLowerCase()));
    const column = byId.get("local-column").chart;
    expect(column.series[0].color).toBe("#aa2200");
    expect(column.style.fontStack).toBe("heading");
    expect(column.style.labelColor).toBe(COLORS.text.toLowerCase());
    expect(column.style.labelSize).toBe(15);

    expect(piePointColors(chartXml(zip, 1))).toEqual(palette.map((c) => c.toLowerCase()));
    expect(piePointColors(chartXml(zip, 2))).toEqual(["#aa2200", "#007755", "#2244cc", "#aa2200"]);
    expect(piePointColors(chartXml(zip, 3))).toEqual(palette.map((c) => c.toLowerCase()));
    expect(chartXml(zip, 4)).toMatch(/<c:barChart>.*<c:spPr><a:solidFill><a:srgbClr val="AA2200"\/>/s);
    expect(piePointColors(chartXml(zip, 5))).toEqual(Array(4).fill("#8a4b0f"));
  });

  it("applies decimal percent formatting to circular data labels and formats custom waterfall labels identically in native XML", async () => {
    const theme = S.defineTheme({ colors: { ...COLORS } });
    const { zip } = await exportZip(theme, [
      S.chart({ id: "percent-donut", type: "doughnut", categories: ["一", "二", "三"], series: [{ name: "占比", values: [0.38, 0.42, 0.2] }], showDataLabels: true, yAxis: { numberFormat: "percent" }, box: [20, 20, 280, 220] }),
      S.chart({ id: "waterfall-%", type: "waterfall", categories: ["增长", "续增", "回落"], series: [{ name: "净变化", values: [0.25, 0.1, -0.05] }], showDataLabels: true, yAxis: { numberFormat: "percent" }, box: [320, 20, 360, 240] }),
      S.chart({ id: "waterfall-count", type: "waterfall", categories: ["起", "增"], series: [{ name: "人数", values: [1.6, -0.4] }], showDataLabels: true, yAxis: { numberFormat: "integer" }, box: [700, 20, 320, 240] }),
    ]);
    const donutXml = chartXml(zip, 1);
    expect(donutXml).toContain('<c:dLbls><c:numFmt formatCode="0%" sourceLinked="0"/>');
    expect(donutXml).toContain('<c:showVal val="1"/>');
    expect(donutXml).not.toContain("<c:valAx>");
    expect(donutXml).not.toContain("<c:catAx>");
    expect(piePointColors(donutXml)).toHaveLength(3);

    const waterfallXml = chartXml(zip, 2);
    expect(waterfallXml).toContain('<c:barChart><c:barDir val="col"/><c:grouping val="stacked"/><c:varyColors val="0"/>');
    expect(waterfallXml).not.toContain("waterfallChart");
    expect([...waterfallXml.matchAll(/<a:t>([^<]+)<\/a:t>/g)].map((m) => m[1])).toEqual(expect.arrayContaining(["+25%", "+10%", "-5%"]));
    const countXml = chartXml(zip, 3);
    expect([...countXml.matchAll(/<a:t>([^<]+)<\/a:t>/g)].map((m) => m[1])).toEqual(expect.arrayContaining(["+2", "0"]));
  });

  it("exports treemap and sunburst as native deterministic ChartEx parts with hierarchy workbooks", async () => {
    const theme = S.defineTheme({
      colors: { ...COLORS },
      chartStyles: { brand: { palette: ["#2563EB", "#F59E0B", "#10B981"], labelSize: 14 } },
    });
    const nodes = [{ name: "全公司", children: [
      { name: "华东", children: [{ name: "上海", value: 20 }, { name: "杭州", value: 25 }] },
      { name: "华北", value: 30 },
      { name: "华南", children: [{ name: "广州", value: 15 }] },
    ] }];
    const children: S.AuthorNode[] = [
      S.chart({ id: "tree", type: "treemap", nodes, name: "营收", title: "区域营收", style: theme.chartStyles.brand, box: [30, 30, 500, 300] }),
      S.chart({ id: "column", type: "column", categories: ["A", "B"], series: [{ name: "收入", values: [1, 2] }], box: [550, 30, 260, 180] }),
      S.chart({ id: "sun", type: "sunburst", nodes, name: "营收", title: "区域营收", style: theme.chartStyles.brand, box: [560, 240, 360, 300] }),
    ];
    const first = await exportZip(theme, children);
    const second = await exportZip(theme, children);
    const nodesOut = first.result.scene.pages[0]!.nodes as any[];
    const tree = nodesOut.find((node) => node.id === "tree");
    expect(tree.kind).toBe("chartex");
    expect(tree.chart.type).toBe("treemap");
    expect(tree.chart.depth).toBe(3);
    expect(tree.chart.rows.map((row: any) => [row.path, row.value, row.index])).toEqual([
      [["全公司", "华东", "上海"], 20, 2],
      [["全公司", "华东", "杭州"], 25, 3],
      [["全公司", "全公司", "华北"], 30, 4],
      [["全公司", "华南", "广州"], 15, 6],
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
    expect(paths).not.toContain("ppt/charts/chartEx2.xml");
    expect(paths).not.toContain("ppt/charts/style2.xml");
    const contentTypes = strFromU8(first.zip["[Content_Types].xml"]!);
    expect(contentTypes).toContain('/ppt/charts/chartEx1.xml');
    expect(contentTypes).toContain('application/vnd.ms-office.chartex+xml');
    expect(contentTypes).toContain('application/vnd.ms-office.chartstyle+xml');
    expect(contentTypes).toContain('application/vnd.ms-office.chartcolorstyle+xml');
    const treemapXml = strFromU8(first.zip["ppt/charts/chartEx1.xml"]!);
    const sunXml = strFromU8(first.zip["ppt/charts/chartEx3.xml"]!);
    expect(treemapXml).toContain('<cx:series layoutId="treemap"');
    expect(treemapXml).toContain('<cx:parentLabelLayout val="overlapping"/>');
    expect(treemapXml).toContain('<cx:numDim type="size">');
    expect(treemapXml).toContain('<cx:lvl ptCount="4"><cx:pt idx="0">上海</cx:pt>');
    expect(treemapXml).toContain('<cx:pt idx="2">华北</cx:pt>');
    expect(treemapXml).toContain('<cx:lvl ptCount="4"><cx:pt idx="0">全公司</cx:pt><cx:pt idx="1">全公司</cx:pt><cx:pt idx="2">全公司</cx:pt>');
    expect([...treemapXml.matchAll(/<cx:dataPt idx="(\d+)"/g)].map((m) => Number(m[1]))).toEqual([2, 3, 4, 6]);
    expect(treemapXml).toContain("区域营收");
    expect(treemapXml).toContain("营收");
    expect(sunXml).toContain('<cx:series layoutId="sunburst"');
    expect(sunXml).toContain('<cx:dataLabels pos="ctr">');
    expect(sunXml).not.toContain("parentLabelLayout");
    expect(treemapXml).toBe(strFromU8(second.zip["ppt/charts/chartEx1.xml"]!));

    const slideXml = strFromU8(first.zip["ppt/slides/slide1.xml"]!);
    expect(slideXml).toContain('xmlns:cx4="http://schemas.microsoft.com/office/drawing/2016/5/10/chartex"');
    expect((slideXml.match(/<mc:Choice Requires="cx4">/g) ?? []).length).toBe(2);
    expect((slideXml.match(/<mc:Fallback>/g) ?? []).length).toBe(2);
    expect(slideXml).toContain("http://schemas.microsoft.com/office/drawing/2014/chartex");
    expect(slideXml).not.toContain("svgBlip");
    const slideRels = strFromU8(first.zip["ppt/slides/_rels/slide1.xml.rels"]!);
    expect(slideRels).toContain("http://schemas.microsoft.com/office/2014/relationships/chartEx");
    expect(slideRels).toContain("../charts/chartEx1.xml");
    const nested = unzipSync(first.zip["ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx"]!);
    const shared = strFromU8(nested["xl/sharedStrings.xml"]!);
    for (const text of ["全公司", "华东", "上海", "杭州", "营收"]) expect(shared).toContain(text);
    expect(strFromU8(nested["xl/worksheets/sheet1.xml"]!)).toContain(">20<");
  });

  it("rolls up hierarchy levels, preserves root padding, and rejects malformed trees", async () => {
    const theme = S.defineTheme({ colors: { ...COLORS } });
    const nodes = [{ name: "全公司", children: [
      { name: "华东", children: [{ name: "上海", value: 20 }, { name: "杭州", value: 25 }] },
      { name: "华北", value: 30 },
      { name: "华南", children: [{ name: "广州", value: 15 }] },
    ] }];
    const r = await compile(theme, [
      S.chart({ id: "rolled", type: "treemap", nodes, name: "营收", levels: 2, showDataLabels: false, box: [20, 20, 400, 240] }),
    ]);
    const out = r.scene.pages[0]!.nodes[0] as any;
    expect(out.chart.depth).toBe(2);
    expect(out.chart.showDataLabels).toBe(false);
    expect(out.chart.rows.map((row: any) => [row.path, row.value])).toEqual([
      [["全公司", "华东"], 45],
      [["全公司", "华北"], 30],
      [["全公司", "华南"], 15],
    ]);
    expect(out.chart.roots[0].children?.every((child: any) => child.leaf)).toBe(true);

    const badDeck = deckOf(theme, [
      S.chart({ id: "bad", type: "sunburst", box: [20, 20, 400, 240], nodes: [
        { id: "dup", name: "A", value: -1, children: [{ id: "child", name: "B", value: 2 }] },
        { id: "dup", name: "C", value: 3 },
      ], levels: 0 }),
    ]);
    const invalid = await compileDeck(badDeck, { fonts, assets });
    expect(invalid.diagnostics.map((d) => d.code)).toContain("CHART_INVALID_DATA");
    const messages = invalid.diagnostics.map((d) => d.message).join("\n");
    expect(messages).toContain("重复");
    expect(messages).toContain("非叶节点");
    expect(messages).toContain("levels");
    expect(invalid.scene.pages[0]!.nodes).toEqual([]);

    const removed = await compileDeck(deckOf(theme, [
      S.chart({ id: "gone-heat", type: "heatmap", categories: ["A"], series: [{ name: "s", values: [1] }], box: [20, 20, 200, 120] } as any),
      S.chart({ id: "gone-sankey", type: "sankey", categories: ["A", "B"], series: [], flows: [{ from: "A", to: "B", value: 1 }], box: [240, 20, 200, 120] } as any),
    ]), { fonts, assets });
    expect(removed.diagnostics.map((d) => [d.code, d.details?.type, d.nodeId])).toEqual([
      ["CHART_UNSUPPORTED_TYPE", "heatmap", "gone-heat"],
      ["CHART_UNSUPPORTED_TYPE", "sankey", "gone-sankey"],
    ]);
    expect(removed.scene.pages[0]!.nodes).toEqual([]);
  });

  it("declares font embedding in deck.ts, supports none/subset/full, and embeds only used faces", async () => {
    const theme = S.defineTheme({
      name: "Embed policy",
      colors: { ...COLORS },
      fonts: { heading: "Oranienbaum", body: "MiSans" },
      textStyles: {
        title: { font: "heading", size: 40, lineHeight: 1.2, color: "text" },
        note: { font: "body", size: 20, lineHeight: 1.4, color: "text" },
      },
    });
    const child = S.text({ id: "title", box: [80, 80, 900, 100], text: "Font embedding 2026", style: theme.textStyles.title });
    const mk = (fontEmbedding?: "none" | "subset" | "full") => S.defineDeck({
      title: "Embed", theme, ...(fontEmbedding ? { fontEmbedding } : {}),
      sections: [S.section({ id: "s", slides: [S.slide({ id: "p", children: [child] })] })],
    });
    const make = async (mode?: "none" | "subset" | "full") => {
      const spec = mk(mode);
      const normalized = normalizeAuthorDeck(spec);
      const embedFonts = await loadThemeFonts(normalized.doc.theme, assets);
      const res = await compileDeck(spec, { fonts: embedFonts, assets });
      expect(res.diagnostics).toEqual([]);
      const bytes = await writePptx(res.scene, { fonts: embedFonts, images: assets }, { deterministic: true });
      return { scene: res.scene, zip: unzipSync(bytes) };
    };
    const implicit = await make();
    expect(implicit.scene.fontEmbedding).toBe("subset");
    expect(Object.keys(implicit.zip).filter((name) => name.startsWith("ppt/fonts/"))).toEqual(["ppt/fonts/font1.fntdata"]);
    const implicitHeader = implicit.zip["ppt/fonts/font1.fntdata"]!;
    expect(new DataView(implicitHeader.buffer, implicitHeader.byteOffset).getUint32(12, true)).toBe(0x5);
    const implicitPptx = strFromU8(implicit.zip["ppt/presentation.xml"]!);
    expect(implicitPptx).toContain('embedTrueTypeFonts="1"');
    expect(implicitPptx).toContain('saveSubsetFonts="1"');

    const normalizedImplicit = normalizeAuthorDeck(mk());
    expect(normalizedImplicit.diagnostics).toEqual([]);
    expect(normalizedImplicit.doc.fontEmbedding).toBe("subset");
    expect(normalizeAuthorDeck(mk("none")).doc.fontEmbedding).toBe("none");
    const { fontEmbedding: _omitted, ...legacyDoc } = normalizedImplicit.doc as any;
    const legacyFonts = await loadThemeFonts(normalizedImplicit.doc.theme, assets);
    const legacy = await compileNormalizedDeck(legacyDoc, { fonts: legacyFonts, assets });
    expect(legacy.diagnostics).toEqual([]);
    expect(legacy.scene.fontEmbedding).toBe("subset");
    const empty = await compileNormalizedDeck({ ...legacyDoc, schema: 0 }, { assets });
    expect(empty.scene.fontEmbedding).toBe("subset");

    const none = await make("none");
    expect(Object.keys(none.zip).filter((name) => name.startsWith("ppt/fonts/"))).toHaveLength(0);
    const nonePptx = strFromU8(none.zip["ppt/presentation.xml"]!);
    expect(nonePptx).not.toContain("embeddedFontLst");
    expect(nonePptx).not.toContain("embedTrueTypeFonts");

    const subset = await make("subset");
    const subsetFonts = Object.keys(subset.zip).filter((name) => name.startsWith("ppt/fonts/"));
    expect(subsetFonts).toHaveLength(1);
    const subsetHeader = subset.zip["ppt/fonts/font1.fntdata"]!;
    expect(new DataView(subsetHeader.buffer, subsetHeader.byteOffset).getUint32(12, true)).toBe(0x5);
    expect(subsetHeader[subsetHeader.length - new DataView(subsetHeader.buffer, subsetHeader.byteOffset).getUint32(4, true)]).toBe(3);
    const subsetPptx = strFromU8(subset.zip["ppt/presentation.xml"]!);
    expect(subsetPptx).toContain('embedTrueTypeFonts="1"');
    expect(subsetPptx).toContain('saveSubsetFonts="1"');

    // Omitting fontEmbedding produces the same package as explicitly selecting "subset".
    expect(Object.keys(implicit.zip)).toEqual(Object.keys(subset.zip));
    for (const name of Object.keys(subset.zip)) expect(implicit.zip[name]).toEqual(subset.zip[name]);

    const full = await make("full");
    expect(Object.keys(full.zip).filter((name) => name.startsWith("ppt/fonts/"))).toHaveLength(1);
    const fullHeader = full.zip["ppt/fonts/font1.fntdata"]!;
    expect(new DataView(fullHeader.buffer, fullHeader.byteOffset).getUint32(12, true)).toBe(0x4);
    expect(fullHeader.byteLength).toBeGreaterThan(subsetHeader.byteLength);

    const bad = await compileDeck(S.defineDeck({ title: "Bad", theme, fontEmbedding: "all" as any, sections: [] }), { assets });
    expect(bad.diagnostics.map((d) => d.code)).toContain("DOC_INVALID");
    expect(bad.diagnostics.map((d) => d.message).join("\n")).toContain("fontEmbedding");
  });
});

describe("theme table and surface regressions", () => {
  it("normalizes theme and local table style handles and applies table/cell text precedence with a readable neutral baseline", async () => {
    const theme = S.defineTheme({
      name: "Tables",
      colors: { ...COLORS },
      tableStyles: {
        index: {
          headerFill: S.solid("#102A43"), bodyFill: "#F0F4F8", stripeFill: S.solid("#D9E2EC"),
          headerStyle: "tableHeader", headerColor: "#FFFFFF", bodyStyle: "tableBody", bodyColor: "#102A43",
          borderColor: "#334E68", borderWidth: 2, paddingX: 24, paddingY: 12, stripeRows: true,
        },
      },
    });
    const local = S.defineTableStyle({
      headerFill: S.solid("#123456"), bodyFill: "#F8FAFC", stripeFill: "#E2E8F0",
      headerStyle: theme.textStyles.tableHeader, headerColor: theme.colors.onPrimary,
      bodyStyle: theme.textStyles.tableBody, bodyColor: theme.colors.text,
      paddingX: 30, paddingY: 18, borderWidth: 2, stripeRows: false,
    });
    const headerLook = S.defineTextStyle({ font: theme.fonts.heading, size: 18, lineHeight: 1.3, color: theme.colors.text });
    const rows = (optional = false) => [
      [S.cell({ text: "指标" }), S.cell({ text: "数值" })],
      [S.cell({ text: "一" }), S.cell({ text: optional ? "覆盖色" : "1", ...(optional ? { color: "#FFD166" as any } : {}) })],
      [S.cell({ text: "二" }), S.cell({ text: "2" })],
    ];
    const { result, zip } = await exportZip(theme, [
      S.table({ id: "plain", columns: [150, 150], rows: rows(), box: [20, 20, 300, 120] }),
      S.table({ id: "themed", style: theme.tableStyles.index, columns: [150, 150], rows: rows(), box: [20, 180, 300, 120] }),
      S.table({ id: "table-props", headerStyle: headerLook, headerColor: theme.colors.onPrimary, headerFill: "#223344", bodyColor: "#334E68", stripeRows: false, columns: [150, 150], rows: rows(), box: [20, 340, 300, 120] }),
      S.table({ id: "local", style: local, columns: [150, 150], rows: rows(true), box: [20, 500, 300, 120] }),
    ]);
    const nodes = result.scene.pages[0]!.nodes as any[];
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const cell = (id: string, row: number, col: number) => byId.get(id).cells.find((c: any) => c.row === row && c.col === col);
    const span = (id: string, row: number, col: number) => cell(id, row, col).text.paragraphs[0].lines[0].spans[0];

    expect(cell("plain", 0, 0).fill.color).toBe("#2456d6");
    expect(span("plain", 0, 0).color).toBe("#ffffff");
    expect(span("plain", 1, 0).color).toBe("#111827");

    expect(cell("themed", 0, 0).fill.color).toBe("#102a43");
    expect(cell("themed", 1, 0).fill.color).toBe("#f0f4f8");
    expect(cell("themed", 2, 0).fill.color).toBe("#d9e2ec");
    expect(cell("themed", 0, 0).padding).toMatchObject({ top: 12, right: 24, bottom: 12, left: 24 });
    expect(span("themed", 0, 0).color).toBe("#ffffff");
    expect(span("themed", 1, 0).color).toBe("#102a43");
    expect(span("themed", 1, 0).fontSize).toBe(15);

    expect(cell("table-props", 0, 0).fill.color).toBe("#223344");
    expect(span("table-props", 0, 0).color).toBe("#ffffff");
    expect(span("table-props", 0, 0).fontSize).toBe(18);
    expect(span("table-props", 1, 0).color).toBe("#334e68");
    expect(cell("table-props", 2, 0).fill.color).toBe("#ffffff");

    expect(cell("local", 0, 0).fill.color).toBe("#123456");
    expect(cell("local", 1, 0).fill.color).toBe("#f8fafc");
    expect(cell("local", 2, 0).fill.color).toBe("#f8fafc");
    expect(cell("local", 0, 0).padding).toMatchObject({ top: 18, right: 30, bottom: 18, left: 30 });
    expect(span("local", 0, 0).color).toBe("#ffffff");
    expect(span("local", 1, 0).color).toBe("#111827");
    expect(span("local", 1, 1).color).toBe("#ffd166");

    const slideXml = strFromU8(zip["ppt/slides/slide1.xml"]!);
    const themedHeaderRun = slideXml.match(/<a:r><a:rPr[^>]*>.*?<a:t>指标<\/a:t><\/a:r>/s)?.[0] ?? "";
    expect(themedHeaderRun).toContain('val="FFFFFF"');
    expect(slideXml).toContain('val="102A43"');
    expect(slideXml).toContain('val="334E68"');
  });

  it("accepts plain stroke/fill descriptors in theme and local surface styles", async () => {
    const theme = S.defineTheme({
      colors: { ...COLORS },
      surfaceStyles: {
        outlined: { fill: { color: "primary", opacity: 0.5 }, stroke: { color: "primary", width: 2, dash: "dash" } },
        bareStroke: { stroke: {} },
      },
    });
    const local = S.defineSurfaceStyle({
      fill: S.solid(theme.colors.accent),
      stroke: { color: theme.colors.primary, width: theme.strokeWidths.strong, dash: "dot" },
    });
    const { result, zip } = await exportZip(theme, [
      S.rect({ id: "theme-surface", box: [20, 20, 180, 100], appearance: theme.surfaceStyles.outlined }),
      S.rect({ id: "local-surface", box: [220, 20, 180, 100], appearance: local }),
      S.rect({ id: "bare-surface", box: [420, 20, 180, 100], appearance: theme.surfaceStyles.bareStroke }),
    ]);
    const nodes = result.scene.pages[0]!.nodes as any[];
    expect(nodes.find((n) => n.id === "theme-surface")).toMatchObject({
      fill: { kind: "solid", color: COLORS.primary.toLowerCase(), opacity: 0.5 },
      stroke: { color: COLORS.primary.toLowerCase(), width: 2, dash: "dash" },
    });
    expect(nodes.find((n) => n.id === "local-surface")).toMatchObject({
      fill: { kind: "solid", color: COLORS.accent.toLowerCase() },
      stroke: { color: COLORS.primary.toLowerCase(), width: 2, dash: "dot" },
    });
    expect(nodes.find((n) => n.id === "bare-surface").stroke).toMatchObject({ color: COLORS.border.toLowerCase(), width: 1, dash: "solid" });
    const slideXml = strFromU8(zip["ppt/slides/slide1.xml"]!);
    expect(slideXml).toContain('val="sysDot"');
    expect(slideXml).toContain('val="dash"');
  });
});
