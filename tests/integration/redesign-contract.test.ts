import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { metricCard, footer } from "@faslide/components";
import { compileDeck, compileProject } from "@faslide/compiler";
import type { FontRegistry } from "@faslide/fonts";
import type { AssetTable } from "@faslide/core";

const repoRoot = resolve(".");
const FIXTURE = join(repoRoot, "tests", "fixtures", "projects", "redesign-multifile");
let fonts: FontRegistry;
let assets: AssetTable;

beforeAll(async () => {
  const compiled = await compileProject(FIXTURE);
  expect(compiled.result.diagnostics, compiled.result.diagnostics.map((d) => d.message).join("\n")).toEqual([]);
  fonts = compiled.fonts;
  assets = compiled.assets;
});

const baseTheme = SDK.defineTheme({
  name: "Test theme",
  colors: {
    background: "#F6F7FB", surface: "#FFFFFF", text: "#111827", muted: "#52606D",
    primary: "#2456D6", onPrimary: "#FFFFFF", border: "#D7DDE8",
    accent: "#B4532A", highlight: "#8A4B0F",
  },
  textStyles: {
    heading: { font: "heading", size: 54, lineHeight: 1.1, color: "text" },
    note: { font: "body", size: 16, lineHeight: 1.4, color: "muted" },
  },
  spacing: { gutter: 32 },
  radii: { card: 18 },
  surfaceStyles: { card: { fill: "surface", stroke: "border", shadow: "soft", radius: "card" } },
  chartStyles: {
    editorial: { palette: ["#AA3300", "#006699"], titleSize: 24, titleColor: "primary", labelColor: "muted", gridColor: "border" },
  },
});

const BODY = { background: "#F6F7FB", surface: "#FFFFFF", text: "#111827", muted: "#52606D", primary: "#2456D6", onPrimary: "#FFFFFF", border: "#D7DDE8" };

function deckOf(theme: SDK.Theme, children: SDK.AuthorNode[], title = "Contract") {
  return SDK.defineDeck({ title, theme, sections: [SDK.section({ id: "main", slides: [SDK.slide({ id: "page", children })] })] });
}

describe("public authoring contract", () => {
  it("exposes the new SDK surface without legacy aliases or compiler internals", async () => {
    for (const name of ["defineTheme", "defineDeck", "section", "slide", "text", "paragraph", "span", "inlineMath", "shape", "roundRect", "chart", "diagram", "group", "formula", "table", "stack", "row", "grid", "defineTextStyle", "defineSurfaceStyle", "defineChartStyle"]) {
      expect(SDK, `missing ${name}`).toHaveProperty(name);
    }
    for (const old of ["defineSlide", "tone", "normalizeNodes", "createStarterDeck", "metricCard", "footer", "artifact", "tone", "p", "connector", "motion", "animate", "formulaRun", "inlineFormula"]) {
      expect(SDK, `unexpected legacy export ${old}`).not.toHaveProperty(old);
    }
    const icons = await import("@faslide/sdk/icons");
    expect(Object.keys(icons).sort()).toEqual(["LIBRARY_ICON_NAMES", "libraryIcon"]);
    const shape = icons.libraryIcon({ name: "lightbulb", color: "#AA3300" });
    expect(shape.stroke).toMatchObject({ color: "#AA3300", width: 2 });
  });

  it("resolves theme values/styles explicitly and keeps unused definitions inert", async () => {
    const inline = deckOf(baseTheme, [SDK.text({ id: "title", box: [60, 50, 900, 100], text: "Hello", style: baseTheme.textStyles.heading })]);
    const styled = deckOf(baseTheme, [
      SDK.text({ id: "title", box: [60, 50, 900, 100], text: "Hello", style: baseTheme.textStyles.heading }),
      SDK.roundRect({ id: "card", box: [60, 180, 260, 120], appearance: baseTheme.surfaceStyles.card }),
    ]);
    const a = await compileDeck(deckOf(baseTheme, [SDK.text({ id: "plain", box: [60, 50, 900, 100], text: "Plain" })]), { fonts });
    const b = await compileDeck(deckOf(SDK.defineTheme({ colors: { ...BODY }, surfaceStyles: { unused: { fill: "#FF0000", radius: 50 } } }), [SDK.text({ id: "plain", box: [60, 50, 900, 100], text: "Plain" })]), { fonts });
    expect(a.diagnostics).toEqual([]);
    expect(a.scene.pages[0]!.nodes[0]).toMatchObject({ kind: "shape" });
    expect(JSON.stringify(a.scene)).not.toContain("#FF0000");
    expect(JSON.stringify(a.scene.pages[0]!.nodes)).toEqual(JSON.stringify(b.scene.pages[0]!.nodes));
    expect((a.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].lines[0].spans[0]).toMatchObject({ color: "#111827" });

    const r = await compileDeck(styled, { fonts });
    expect(r.diagnostics).toEqual([]);
    const card = r.scene.pages[0]!.nodes.find((n) => n.id === "card") as any;
    expect(card.fill).toEqual({ kind: "solid", color: "#ffffff" });
    expect(card.geometry).toEqual({ kind: "roundRect", radius: 18 });
    expect(card.shadow).toBeTruthy();
  });

  it("uses one precedence chain: inline span > paragraph > node style > baseline", async () => {
    const content: SDK.Paragraph[] = [SDK.paragraph({
      parts: ["plain ", SDK.span("hot", { color: baseTheme.colors.highlight, italic: true }), " tail"],
      color: baseTheme.colors.muted,
    })];
    const text = SDK.text({ id: "t", box: [60, 50, 900, 160], style: baseTheme.textStyles.heading, text: content });
    const result = await compileDeck(deckOf(baseTheme, [text]), { fonts });
    expect(result.diagnostics).toEqual([]);
    const spans = (result.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].lines[0].spans;
    expect(spans.map((s: any) => [s.text, s.color, s.italic])).toEqual([
      ["plain ", "#52606d", false],
      ["hot", "#8a4b0f", true],
      [" tail", "#52606d", false],
    ]);
    const local = SDK.defineTextStyle({ font: baseTheme.fonts.body, size: 19, lineHeight: 1.5, color: "#006699" });
    const oneOff = await compileDeck(deckOf(baseTheme, [SDK.text({ id: "local", box: [60, 50, 900, 100], text: "Only here", style: local })]), { fonts });
    expect((oneOff.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].lines[0].spans[0]).toMatchObject({ fontSize: 19, color: "#006699" });
  });

  it("builds reusable components only from explicit props and keeps them outside the SDK", async () => {
    const palette = SDK.defineTheme({ colors: { ...BODY, primary: "#AA0000", onPrimary: "#FFFFFF" } });
    const themed = metricCard({
      id: "kpi", box: [60, 60, 300, 150], label: "Margin", value: "42.6%",
      appearance: palette.surfaceStyles.card, labelStyle: palette.textStyles.caption, valueStyle: palette.textStyles.h1,
    });
    const neutral = metricCard({ id: "neutral", box: [60, 240, 300, 150], label: "Plain", value: "1" });
    const result = await compileDeck(deckOf(palette, [themed, neutral, ...footer({ box: [60, 620, 1000, 32], text: "Source", page: 2, total: 8 })]), { fonts });
    expect(result.diagnostics).toEqual([]);
    const kpi = result.scene.pages[0]!.nodes.find((n) => n.id === "kpi") as any;
    expect(kpi.fill.color).toBe("#ffffff");
    const neutralNode = result.scene.pages[0]!.nodes.find((n) => n.id === "neutral") as any;
    expect(neutralNode.fill.color).not.toBe("#AA0000");
    expect(kpi.text.paragraphs[0].lines[0].spans[0].color).toBe("#52606d");
    expect(JSON.stringify(neutralNode.text)).not.toContain("#AA0000");
  });

  it("ignores non-representable optional modifiers before Scene without blocking output", async () => {
    const theme = baseTheme;
    const source = deckOf(theme, [
      SDK.chart({ id: "chart", box: [40, 40, 360, 220], type: "column", categories: ["A", "B"], series: [{ name: "s", values: [1, 2] }], opacity: 0.25 }),
      SDK.table({ id: "table", box: [430, 40, 360, 120], columns: [150, 150], rows: [[SDK.cell({ text: "A" }), SDK.cell({ text: "B" })], [SDK.cell({ text: "1" }), SDK.cell({ text: "2" })]], opacity: 0.2 }),
      SDK.formula({ id: "formula", latex: "a^2+b^2=c^2", box: [40, 300, 300, 80], motion: { effect: "fadeIn" } }),
      SDK.group({ id: "mixed-group", opacity: 0.5, children: [SDK.rect({ box: [40, 400, 100, 80], fill: theme.colors.primary }), SDK.formula({ box: [180, 400, 220, 60], latex: "x^2" })] }),
      SDK.group({ id: "shape-group", opacity: 0.5, children: [SDK.rect({ box: [40, 520, 120, 60], fill: theme.colors.primary })] }),
      SDK.stack({ id: "layout", box: [400, 300, 300, 120], motion: { effect: "fadeIn" }, children: [SDK.text({ box: [0, 0, 280, 40], text: "In layout", style: theme.textStyles.note })] }),
      SDK.path({ id: "ring", box: [760, 300, 120, 120], viewBox: { width: 100, height: 100 }, commands: [{ type: "M", x: 0, y: 0 }, { type: "L", x: 10, y: 0 }, { type: "L", x: 10, y: 10 }, { type: "Z" }], fillRule: "evenodd", fill: theme.colors.primary }),
    ]);
    const result = await compileDeck(source, { fonts });
    expect(result.diagnostics).toEqual([]);
    const nodes = result.scene.pages[0]!.nodes;
    expect((nodes.find((n) => n.id === "chart") as any).opacity).toBe(1);
    expect((nodes.find((n) => n.id === "table") as any).opacity).toBe(1);
    expect((nodes.find((n) => n.id === "mixed-group") as any).opacity).toBe(1);
    expect((nodes.find((n) => n.id === "shape-group") as any).opacity).toBe(0.5);
    expect(result.scene.pages[0]!.motion).toBeUndefined();
    expect(JSON.stringify(result.scene)).not.toContain("fillRule");
    expect(JSON.stringify(result.scene)).toContain("In layout");
  });

  it("reports content errors consistently instead of silently coercing them", async () => {
    const invalidTheme = SDK.defineTheme({ colors: { ...BODY, text: "#111" } as any });
    const source = deckOf(invalidTheme, [
      SDK.image({ id: "missing", src: "assets/missing.png", box: [0, 0, 50, 50] }),
      SDK.formula({ id: "bad-formula", latex: "\\frac{1}{", box: [60, 0, 100, 50] }),
      SDK.chart({ id: "bad-chart", box: [0, 100, 300, 200], type: "column", categories: ["A"], series: [{ name: "s", values: [1, 2] }] }),
      SDK.rect({ box: [0, 300, 100, 10], fill: "#GGGGGG" as any }),
    ]);
    const result = await compileDeck(source, { fonts });
    const codes = result.diagnostics.map((d) => d.code);
    expect(codes).toContain("THEME_INVALID_COLOR");
    expect(codes).toContain("FORMULA_INVALID");
    expect(codes).toContain("CHART_INVALID_DATA");
    expect(codes).toContain("THEME_INVALID_COLOR");
  });

  it("compiles every data chart and diagram family, formulas, tables, rich text and grouped layouts", async () => {
    const theme = baseTheme;
    const series = [{ name: "Revenue", values: [12, 18, 22] }];
    const children: SDK.AuthorNode[] = [
      SDK.chart({ id: "c-column", box: [20, 20, 210, 140], type: "column", categories: ["Q1", "Q2", "Q3"], series, style: theme.chartStyles.editorial }),
      SDK.chart({ id: "c-bar", box: [240, 20, 210, 140], type: "bar", categories: ["A", "B", "C"], series }),
      SDK.chart({ id: "c-line", box: [460, 20, 210, 140], type: "line", categories: ["A", "B", "C"], series }),
      SDK.chart({ id: "c-area", box: [680, 20, 210, 140], type: "area", categories: ["A", "B", "C"], series }),
      SDK.chart({ id: "c-pie", box: [900, 20, 210, 140], type: "pie", categories: ["A", "B", "C"], series: [{ name: "Share", values: [3, 5, 2] }] }),
      SDK.chart({ id: "c-doughnut", box: [20, 180, 210, 140], type: "doughnut", categories: ["A", "B", "C"], series: [{ name: "Share", values: [3, 5, 2] }] }),
      SDK.chart({ id: "c-scatter", box: [240, 180, 210, 140], type: "scatter", categories: ["P1", "P2", "P3"], series: [{ name: "XY", values: [3, 5, 4], xValues: [1, 3, 4] }] }),
      SDK.chart({ id: "c-bubble", box: [460, 180, 210, 140], type: "bubble", categories: ["P1", "P2", "P3"], series: [{ name: "Bubble", values: [3, 5, 4], xValues: [1, 3, 4], sizeValues: [10, 30, 20] }] }),
      SDK.chart({ id: "c-radar", box: [680, 180, 210, 140], type: "radar", categories: ["A", "B", "C", "D"], series: [{ name: "Score", values: [3, 4, 2, 5] }], radarStyle: "filled" }),
      SDK.chart({ id: "c-candle", box: [900, 180, 210, 140], type: "candlestick", categories: ["D1", "D2", "D3"], series: [{ name: "OHLC", values: [101, 104, 103], openValues: [100, 101, 105], highValues: [103, 106, 106], lowValues: [98, 100, 101] }] }),
      SDK.chart({ id: "c-waterfall", box: [20, 340, 210, 140], type: "waterfall", categories: ["Open", "Growth", "Cost"], series: [{ name: "Delta", values: [10, 5, -3] }] }),
      SDK.chart({ id: "c-combo", box: [240, 340, 210, 140], type: "combo", categories: ["A", "B", "C"], series: [{ name: "Revenue", values: [12, 18, 22], type: "column" }, { name: "Margin", values: [3, 5, 7], type: "line", axis: "secondary" }] }),
      SDK.diagram({ id: "d-heatmap", box: [460, 340, 210, 140], type: "heatmap", categories: ["A", "B", "C"], series: [{ name: "Row", values: [1, 2, 3] }] }),
      SDK.diagram({ id: "d-treemap", box: [680, 340, 210, 140], type: "treemap", categories: ["A", "B", "C"], series: [{ name: "Weight", values: [5, 3, 2] }] }),
      SDK.diagram({ id: "d-sunburst", box: [900, 340, 210, 140], type: "sunburst", categories: ["A", "B"], series: [{ name: "Parent", values: [3, 2] }] }),
      SDK.diagram({ id: "d-sankey", box: [20, 500, 210, 140], type: "sankey", categories: ["A", "B", "C"], flows: [{ from: "A", to: "B", value: 5 }, { from: "B", to: "C", value: 3 }] }),
      SDK.formula({ id: "block-formula", latex: "\\frac{a}{b}", box: [250, 500, 200, 80], color: theme.colors.primary }),
      SDK.table({ id: "rich-table", box: [470, 500, 300, 120], columns: [150, 150], rows: [[SDK.cell({ text: "Metric" }), SDK.cell({ text: "Value" })], [SDK.cell({ text: "Formula" }), SDK.cell({ text: [SDK.paragraph({ parts: ["E = ", SDK.inlineMath("mc^2")] })] })]] }),
      SDK.group({ id: "auto-group", children: [
        SDK.rect({ id: "g-bg", box: [800, 500, 300, 120], fill: theme.colors.surface, stroke: SDK.stroke(theme.colors.border, 1), radius: theme.radii.card }),
        SDK.stack({ box: [820, 520, 260, 80], gap: theme.spacing.sm, children: [SDK.text({ box: [0, 0, 260, 30], text: "Grouped layout", style: theme.textStyles.note }), SDK.rect({ box: [0, 0, 80, 8], fill: theme.colors.accent })] }),
      ] }),
    ];
    const result = await compileDeck(deckOf(theme, children), { fonts, assets });
    expect(result.diagnostics.map((d) => `${d.code}:${d.message}`)).toEqual([]);
    const ids = result.scene.pages[0]!.nodes.map((n) => n.id);
    expect(ids).toEqual(expect.arrayContaining(["c-column", "c-bar", "c-line", "c-area", "c-pie", "c-doughnut", "c-scatter", "c-bubble", "c-radar", "c-candle", "c-waterfall", "c-combo", "block-formula", "rich-table", "auto-group"]));
    expect(result.scene.pages[0]!.nodes.filter((n) => n.kind === "group").length).toBeGreaterThanOrEqual(4);
    const column = result.scene.pages[0]!.nodes.find((n) => n.id === "c-column") as any;
    expect(column.chart.series[0].color).toBe("#aa3300");
    const autoGroup = result.scene.pages[0]!.nodes.find((n) => n.id === "auto-group") as any;
    expect(autoGroup.frame).toEqual({ x: 800, y: 500, width: 300, height: 120 });
    expect(autoGroup.children.map((c: any) => c.id)).toEqual(expect.arrayContaining(["g-bg"]));
  });
});

describe("multi-file projects", () => {
  it("re-evaluates imported page modules on every compile", async () => {
    const dir = join(repoRoot, "tests", `.tmp-redesign-hot-${process.pid}`);
    try {
      cpSync(FIXTURE, dir, { recursive: true });
      const first = await compileProject(dir);
      expect(JSON.stringify(first.result.scene)).toContain("Make the complex");
      const page = join(dir, "pages", "cover.ts");
      writeFileSync(page, readFileSync(page, "utf8").replace("Make the complex", "Freshly imported page"), "utf8");
      const second = await compileProject(dir);
      expect(second.result.diagnostics).toEqual([]);
      expect(JSON.stringify(second.result.scene)).toContain("Freshly imported page");
      expect(second.result.scene.pages[0]!.notes).toBe("Opening page");
      expect(second.entryPath).toBe(join(dir, "deck.ts"));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
