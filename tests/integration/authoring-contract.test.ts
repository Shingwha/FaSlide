import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { metricCard, footer } from "@faslide/components";
import { compileDeck, compileProject } from "@faslide/compiler";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import type { FontRegistry } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts, deckOf, FIXTURE } from "../support/compiler";
import { useTinyFontCache } from "../support/font-cache";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = SDK.defineTheme({
  name: "Contract theme",
  colors: {
    ...COLORS,
    background: "#F6F7FB",
    primary: "#2456D6",
    accent: "#B4532A",
    highlight: "#8A4B0F",
  },
  textStyles: {
    heading: { font: "heading", size: 54, lineHeight: 1.1, color: "text" },
    note: { font: "body", size: 16, lineHeight: 1.4, color: "muted" },
  },
  spacing: { gutter: 32 },
  radii: { card: 18 },
  surfaceStyles: { card: { fill: "surface", stroke: "border", shadow: "soft", radius: "card" } },
  chartStyles: {
    editorial: {
      palette: ["#AA3300", "#006699"],
      titleSize: 24,
      titleColor: "primary",
      labelColor: "muted",
      gridColor: "border",
    },
  },
});

describe("authoring and compilation contracts", () => {
  it("resolves referenced theme values and leaves unused theme definitions inert", async () => {
    const plainTheme = SDK.defineTheme({
      colors: { ...COLORS },
      surfaceStyles: { unused: { fill: "#123456", stroke: "#654321", radius: 50 } },
    });
    const plain = await compileOk(plainTheme, [SDK.text({ id: "plain", box: [60, 50, 900, 100], text: "Plain" })], { fonts });
    expect((plain.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].lines[0].spans[0].color).toBe("#111827");
    expect(JSON.stringify(plain.scene)).not.toMatch(/#123456|#654321/i);

    const result = await compileOk(theme, [
      SDK.text({ id: "title", box: [60, 50, 900, 100], text: "Hello", style: theme.textStyles.heading }),
      SDK.roundRect({ id: "card", box: [60, 180, 260, 120], appearance: theme.surfaceStyles.card }),
    ], { fonts });
    const nodes = result.scene.pages[0]!.nodes as any[];
    expect(nodes.find((node) => node.id === "title").text.paragraphs[0].lines[0].spans[0]).toMatchObject({
      color: "#111827",
      fontSize: 54,
    });
    expect(nodes.find((node) => node.id === "card")).toMatchObject({
      fill: { kind: "solid", color: "#ffffff" },
      geometry: { kind: "roundRect", radius: 18 },
    });
    expect(nodes.find((node) => node.id === "card").shadow).toBeTruthy();
  });

  it("applies inline > paragraph > node style precedence and supports one-off styles", async () => {
    const parsed = (result: Awaited<ReturnType<typeof compileDeck>>) =>
      (result.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].lines[0].spans;
    const paragraphs: SDK.Paragraph[] = [SDK.paragraph({
      parts: ["plain ", SDK.span("hot", { color: theme.colors.highlight, italic: true }), " tail"],
      color: theme.colors.muted,
    })];
    const result = await compileOk(theme, [
      SDK.text({ id: "text", box: [60, 50, 900, 160], style: theme.textStyles.heading, text: paragraphs }),
    ], { fonts });
    expect(parsed(result).map((span: any) => [span.text, span.color, span.italic])).toEqual([
      ["plain ", "#52606d", false],
      ["hot", "#8a4b0f", true],
      [" tail", "#52606d", false],
    ]);

    const local = SDK.defineTextStyle({ font: theme.fonts.body, size: 19, lineHeight: 1.5, color: "#006699" });
    const oneOff = await compileOk(theme, [
      SDK.text({ id: "local", box: [60, 50, 900, 100], text: "Only here", style: local }),
    ], { fonts });
    expect(parsed(oneOff)[0]).toMatchObject({ fontSize: 19, color: "#006699" });
  });

  it("builds optional components from explicit props without reading deck theme defaults", async () => {
    const palette = SDK.defineTheme({ colors: { ...COLORS, primary: "#AA0000" } });
    const result = await compileOk(palette, [
      metricCard({
        id: "kpi",
        box: [60, 60, 300, 150],
        label: "Margin",
        value: "42.6%",
        appearance: palette.surfaceStyles.card,
        labelStyle: palette.textStyles.caption,
        valueStyle: palette.textStyles.h1,
      }),
      metricCard({ id: "neutral", box: [60, 240, 300, 150], label: "Plain", value: "1" }),
      ...footer({ box: [60, 620, 1000, 32], text: "Source", page: 2, total: 8 }),
    ], { fonts });
    const nodes = result.scene.pages[0]!.nodes as any[];
    const kpi = nodes.find((node) => node.id === "kpi");
    const neutral = nodes.find((node) => node.id === "neutral");
    expect(kpi.fill.color).toBe("#ffffff");
    expect(kpi.text.paragraphs[0].lines[0].spans[0].color).toBe("#52606d");
    expect(neutral.fill.color).not.toBe("#aa0000");
    expect(JSON.stringify(neutral.text)).not.toContain("#aa0000");
  });

  it("drops non-representable optional modifiers before Scene without blocking output", async () => {
    const result = await compileOk(theme, [
      SDK.chart({ id: "chart", box: [40, 40, 360, 220], type: "column", categories: ["A", "B"], series: [{ name: "s", values: [1, 2] }], opacity: 0.25 }),
      SDK.table({ id: "table", box: [430, 40, 360, 120], columns: [150, 150], rows: [[SDK.cell({ text: "A" }), SDK.cell({ text: "B" })], [SDK.cell({ text: "1" }), SDK.cell({ text: "2" })]], opacity: 0.2 }),
      SDK.formula({ id: "formula", latex: "a^2+b^2=c^2", box: [40, 300, 300, 80], motion: { effect: "fadeIn" } }),
      SDK.group({ id: "mixed-group", opacity: 0.5, children: [SDK.rect({ box: [40, 400, 100, 80], fill: theme.colors.primary }), SDK.formula({ box: [180, 400, 220, 60], latex: "x^2" })] }),
      SDK.group({ id: "shape-group", opacity: 0.5, children: [SDK.rect({ box: [40, 520, 120, 60], fill: theme.colors.primary })] }),
      SDK.stack({ id: "layout", box: [400, 300, 300, 120], motion: { effect: "fadeIn" }, children: [SDK.text({ box: [0, 0, 280, 40], text: "In layout", style: theme.textStyles.note })] }),
      SDK.path({ id: "ring", box: [760, 300, 120, 120], viewBox: { width: 100, height: 100 }, commands: [{ type: "M", x: 0, y: 0 }, { type: "L", x: 10, y: 0 }, { type: "L", x: 10, y: 10 }, { type: "Z" }], fillRule: "evenodd", fill: theme.colors.primary }),
    ], { fonts });
    const page = result.scene.pages[0]!;
    const byId = new Map(page.nodes.map((node) => [node.id, node]));
    expect(byId.get("chart")).toMatchObject({ opacity: 1 });
    expect(byId.get("table")).toMatchObject({ opacity: 1 });
    expect(byId.get("mixed-group")).toMatchObject({ opacity: 1 });
    expect(byId.get("shape-group")).toMatchObject({ opacity: 0.5 });
    expect(byId.has("layout")).toBe(false);
    expect(JSON.stringify(page)).toContain("In layout");
    expect(page.motion).toBeUndefined();
    expect(byId.get("ring")).not.toHaveProperty("fillRule");
  });

  it("reports content diagnostics instead of silently coercing invalid input", async () => {
    const invalidTheme = SDK.defineTheme({ colors: { ...COLORS, text: "#111" } as any });
    const result = await compileDeck(deckOf(invalidTheme, [
      SDK.image({ id: "missing", src: "assets/missing.png", box: [0, 0, 50, 50] }),
      SDK.formula({ id: "bad-formula", latex: "\\frac{1}{", box: [60, 0, 100, 50] }),
      SDK.chart({ id: "bad-chart", box: [0, 100, 300, 200], type: "column", categories: ["A"], series: [{ name: "s", values: [1, 2] }] }),
      SDK.rect({ id: "bad-color", box: [0, 300, 100, 10], fill: "#GGGGGG" as any }),
    ]), { fonts });
    const codes = new Set(result.diagnostics.map((item) => item.code));
    for (const code of ["THEME_INVALID_COLOR", "ASSET_MISSING", "FORMULA_INVALID", "CHART_INVALID_DATA"]) {
      expect(codes, code).toContain(code);
    }
    expect(result.scene.pages[0]!.nodes.map((node) => node.id)).not.toContain("bad-formula");
    expect(result.scene.pages[0]!.nodes.map((node) => node.id)).not.toContain("bad-chart");
  });

  it("compiles every classic chart family plus formulas, rich tables and grouped layouts", async () => {
    const series = [{ name: "Revenue", values: [12, 18, 22] }];
    const charts: SDK.AuthorNode[] = [
      SDK.chart({ id: "column", box: [20, 20, 210, 140], type: "column", categories: ["Q1", "Q2", "Q3"], series, style: theme.chartStyles.editorial }),
      SDK.chart({ id: "bar", box: [240, 20, 210, 140], type: "bar", categories: ["A", "B", "C"], series }),
      SDK.chart({ id: "line", box: [460, 20, 210, 140], type: "line", categories: ["A", "B", "C"], series }),
      SDK.chart({ id: "area", box: [680, 20, 210, 140], type: "area", categories: ["A", "B", "C"], series }),
      SDK.chart({ id: "pie", box: [900, 20, 210, 140], type: "pie", categories: ["A", "B", "C"], series: [{ name: "Share", values: [3, 5, 2] }] }),
      SDK.chart({ id: "doughnut", box: [20, 180, 210, 140], type: "doughnut", categories: ["A", "B", "C"], series: [{ name: "Share", values: [3, 5, 2] }] }),
      SDK.chart({ id: "scatter", box: [240, 180, 210, 140], type: "scatter", categories: ["P1", "P2", "P3"], series: [{ name: "XY", values: [3, 5, 4], xValues: [1, 3, 4] }] }),
      SDK.chart({ id: "bubble", box: [460, 180, 210, 140], type: "bubble", categories: ["P1", "P2", "P3"], series: [{ name: "Bubble", values: [3, 5, 4], xValues: [1, 3, 4], sizeValues: [10, 30, 20] }] }),
      SDK.chart({ id: "radar", box: [680, 180, 210, 140], type: "radar", categories: ["A", "B", "C", "D"], series: [{ name: "Score", values: [3, 4, 2, 5] }], radarStyle: "filled" }),
      SDK.chart({ id: "candlestick", box: [900, 180, 210, 140], type: "candlestick", categories: ["D1", "D2", "D3"], series: [{ name: "OHLC", values: [101, 104, 103], openValues: [100, 101, 105], highValues: [103, 106, 106], lowValues: [98, 100, 101] }] }),
      SDK.chart({ id: "waterfall", box: [20, 340, 210, 140], type: "waterfall", categories: ["Open", "Growth", "Cost"], series: [{ name: "Delta", values: [10, 5, -3] }] }),
      SDK.chart({ id: "combo", box: [240, 340, 210, 140], type: "combo", categories: ["A", "B", "C"], series: [{ name: "Revenue", values: [12, 18, 22], type: "column" }, { name: "Margin", values: [3, 5, 7], type: "line", axis: "secondary" }] }),
    ];
    const result = await compileOk(theme, [
      ...charts,
      SDK.formula({ id: "block-formula", latex: "\\frac{a}{b}", box: [250, 500, 200, 80], color: theme.colors.primary }),
      SDK.table({
        id: "rich-table",
        box: [470, 500, 300, 120],
        columns: [150, 150],
        rows: [
          [SDK.cell({ text: "Metric" }), SDK.cell({ text: "Value" })],
          [SDK.cell({ text: "Formula" }), SDK.cell({ text: [SDK.paragraph({ parts: ["E = ", SDK.inlineMath("mc^2")] })] })],
        ],
      }),
      SDK.group({
        id: "auto-group",
        children: [
          SDK.rect({ id: "group-bg", box: [800, 500, 300, 120], fill: theme.colors.surface, stroke: SDK.stroke(theme.colors.border, 1), radius: theme.radii.card }),
          SDK.stack({ box: [820, 520, 260, 80], gap: theme.spacing.sm, children: [
            SDK.text({ box: [0, 0, 260, 30], text: "Grouped layout", style: theme.textStyles.note }),
            SDK.rect({ box: [0, 0, 80, 8], fill: theme.colors.accent }),
          ] }),
        ],
      }),
    ], { fonts });
    const nodes = result.scene.pages[0]!.nodes as any[];
    const ids = nodes.map((node) => node.id);
    expect(ids).toEqual(expect.arrayContaining([...charts.map((chart) => chart.id), "block-formula", "rich-table", "auto-group"]));
    expect(nodes.find((node) => node.id === "column").chart.series[0].color).toBe("#aa3300");
    expect(nodes.find((node) => node.id === "block-formula").kind).toBe("formula");
    expect(nodes.find((node) => node.id === "rich-table").cells.length).toBeGreaterThan(0);
    expect(nodes.find((node) => node.id === "auto-group")).toMatchObject({ kind: "group", frame: { x: 800, y: 500, width: 300, height: 120 } });
    expect(nodes.find((node) => node.id === "auto-group").children.map((child: any) => child.id)).toContain("group-bg");
  });

  it("resolves theme, local and instance table styles over a readable neutral baseline", async () => {
    const tableTheme = SDK.defineTheme({
      colors: { ...COLORS },
      tableStyles: {
        index: {
          headerFill: SDK.solid("#102A43"),
          bodyFill: "#F0F4F8",
          stripeFill: SDK.solid("#D9E2EC"),
          headerStyle: "tableHeader",
          headerColor: "#FFFFFF",
          bodyStyle: "tableBody",
          bodyColor: "#102A43",
          borderColor: "#334E68",
          borderWidth: 2,
          paddingX: 24,
          paddingY: 12,
          stripeRows: true,
        },
      },
    });
    const local = SDK.defineTableStyle({
      headerFill: SDK.solid("#123456"),
      bodyFill: "#F8FAFC",
      stripeFill: "#E2E8F0",
      headerStyle: tableTheme.textStyles.tableHeader,
      headerColor: tableTheme.colors.onPrimary,
      bodyStyle: tableTheme.textStyles.tableBody,
      bodyColor: tableTheme.colors.text,
      paddingX: 30,
      paddingY: 18,
      borderWidth: 2,
      stripeRows: false,
    });
    const headerLook = SDK.defineTextStyle({ font: tableTheme.fonts.heading, size: 18, lineHeight: 1.3, color: tableTheme.colors.text });
    const rows = () => [
      [SDK.cell({ text: "Metric" }), SDK.cell({ text: "Value" })],
      [SDK.cell({ text: "One" }), SDK.cell({ text: "1" })],
      [SDK.cell({ text: "Two" }), SDK.cell({ text: "2" })],
    ];
    const result = await compileOk(tableTheme, [
      SDK.table({ id: "plain", columns: [150, 150], rows: rows(), box: [20, 20, 300, 120] }),
      SDK.table({ id: "themed", style: tableTheme.tableStyles.index, columns: [150, 150], rows: rows(), box: [20, 180, 300, 120] }),
      SDK.table({ id: "table-props", headerStyle: headerLook, headerColor: tableTheme.colors.onPrimary, headerFill: "#223344", bodyColor: "#334E68", stripeRows: false, columns: [150, 150], rows: rows(), box: [20, 340, 300, 120] }),
      SDK.table({ id: "local", style: local, columns: [150, 150], rows: rows(), box: [20, 500, 300, 120] }),
    ], { fonts });
    const byId = new Map((result.scene.pages[0]!.nodes as any[]).map((node) => [node.id, node]));
    const cell = (id: string, row: number, col: number) => byId.get(id).cells.find((item: any) => item.row === row && item.col === col);
    const span = (id: string, row: number, col: number) => cell(id, row, col).text.paragraphs[0].lines[0].spans[0];

    expect(cell("plain", 0, 0).fill.color).toBe("#2456d6");
    expect(span("plain", 0, 0).color).toBe("#ffffff");
    expect(span("plain", 1, 0).color).toBe("#111827");

    expect(cell("themed", 0, 0).fill.color).toBe("#102a43");
    expect(cell("themed", 1, 0).fill.color).toBe("#f0f4f8");
    expect(cell("themed", 2, 0).fill.color).toBe("#d9e2ec");
    expect(cell("themed", 0, 0).padding).toMatchObject({ top: 12, right: 24, bottom: 12, left: 24 });
    expect(span("themed", 0, 0)).toMatchObject({ color: "#ffffff" });
    expect(span("themed", 1, 0)).toMatchObject({ color: "#102a43", fontSize: 15 });

    expect(cell("table-props", 0, 0).fill.color).toBe("#223344");
    expect(span("table-props", 0, 0)).toMatchObject({ color: "#ffffff", fontSize: 18 });
    expect(span("table-props", 1, 0).color).toBe("#334e68");
    expect(cell("table-props", 2, 0).fill.color).toBe("#ffffff");

    expect(cell("local", 0, 0).fill.color).toBe("#123456");
    expect(cell("local", 1, 0).fill.color).toBe("#f8fafc");
    expect(cell("local", 2, 0).fill.color).toBe("#f8fafc");
    expect(cell("local", 0, 0).padding).toMatchObject({ top: 18, right: 30, bottom: 18, left: 30 });
    expect(span("local", 0, 0).color).toBe("#ffffff");
    expect(span("local", 1, 0).color).toBe("#111827");

    const bytes = await writePptx(result.scene, { fonts, images: new Map() }, { deterministic: true });
    const slideXml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(slideXml).toContain("102A43");
    expect(slideXml).toContain("334E68");
  });
});

describe("project compilation", () => {
  it("re-evaluates imported page modules on every compile", async () => {
    const dir = join(resolve("."), "tmp", `multifile-hot-${process.pid}`);
    rmSync(dir, { recursive: true, force: true });
    const restoreFontCache = useTinyFontCache();
    try {
      cpSync(FIXTURE, dir, { recursive: true });
      const first = await compileProject(dir);
      expect(first.result.diagnostics).toEqual([]);
      expect(JSON.stringify(first.result.scene)).toContain("Make the complex");

      const page = join(dir, "pages", "cover.ts");
      writeFileSync(page, readFileSync(page, "utf8").replace("Make the complex", "Freshly imported page"), "utf8");
      const second = await compileProject(dir);
      expect(second.result.diagnostics).toEqual([]);
      expect(JSON.stringify(second.result.scene)).toContain("Freshly imported page");
      expect(second.result.scene.pages[0]!.notes).toBe("Opening page");
      expect(second.entryPath).toBe(join(dir, "deck.ts"));
    } finally {
      restoreFontCache();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
