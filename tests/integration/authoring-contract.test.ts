import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { libraryIcon } from "@faslide/sdk/icons";
import { compileDeck, compileProject } from "@faslide/compiler";
import type { LoadedAsset } from "@faslide/ir";

import type { FontRegistry } from "@faslide/fonts";
import { COLORS, createTestFonts, deckOf, FIXTURE, FUNCTION_FIXTURE } from "../support/compiler";
import { useTinyFontCache } from "../support/font-cache";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = SDK.Theme({
  id: "contract",
  colors: { ...COLORS, text: "#223344", primary: "#1F3A93", accent: "#AA2200", ink: "#142B2C" },
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
  textStyles: {
    title: { fontFamily: "heading", fontSize: 54, lineHeight: 1.1, color: "text", fontStyle: "italic" },
    body: { fontFamily: "body", fontSize: 20, lineHeight: 1.5, color: "text" },
    partial: { fontSize: 21 },
  },
  spacing: { gutter: 13 },
  radii: { card: 18 },
  strokeWidths: { strong: 2.5 },
  shadows: { soft: { color: "#000000", blur: 16, offsetY: 4, opacity: 0.1 } },
  shapeStyles: {
    card: { fill: "surface", stroke: { color: "border", width: "hairline" }, boxShadow: "soft", borderRadius: "card", padding: "md" },
    accent: { fill: { color: "primary", opacity: 0.15 }, stroke: { color: "border", width: "strong", dasharray: "2 2", opacity: 0.5 }, boxShadow: "soft", borderRadius: "card" },
    inkCard: { fill: "ink" },
  },
  tableStyles: {
    report: {
      header: { fill: { color: "#102A43" }, text: { fontFamily: "heading", fontSize: 16, lineHeight: 1.3, color: "#FFFFFF" } },
      body: { fill: "surface", text: { fontFamily: "body", fontSize: 15, lineHeight: 1.4, color: "text" }, stripeFill: "#F0F4F8", stripeRows: true },
      border: { color: "border", width: 1 },
      padding: { top: 10, right: 16, bottom: 10, left: 16 },
    },
  },
  chartStyles: {
    editorial: {
      palette: ["#AA3300", "#006699"],
      fontFamily: "heading",
      title: { fontSize: 28, color: "primary" },
      label: { fontStyle: "italic", color: "text" },
      grid: { color: "border" },
    },
  },
  chartPalettes: { categorical: ["#ABCDEF", "#123456"] },
});

async function run(children: SDK.AuthorChildren, selectedTheme = theme, assets?: Map<string, LoadedAsset>) {
  return compileDeck(deckOf(selectedTheme, children), { fonts, ...(assets ? { assets } : {}) });
}

async function ok(children: SDK.AuthorChildren, selectedTheme = theme) {
  const result = await run(children, selectedTheme);
  expect(result.diagnostics).toEqual([]);
  return result;
}

describe("v3 authoring schema and compilation", () => {
  it("round-trips the public schema and resolves theme, local, and direct style patches through one model", async () => {
    const assetId = "assets/pixel.png";
    const image: LoadedAsset = { id: assetId, kind: "image", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), mime: "image/png", width: 100, height: 50, hash: "pixel" };
    const deck = deckOf(theme, [
      SDK.roundRect({ id: "themed", frame: [20, 20, 240, 100], style: theme.shapeStyles.card, textFrame: { text: "Card" } }),
      SDK.roundRect({ id: "local", frame: [20, 140, 240, 100], style: { fill: theme.colors.surface, stroke: { color: theme.colors.border, width: theme.strokeWidths.hairline }, boxShadow: theme.shadows.soft, borderRadius: theme.radii.card, padding: theme.spacing.md }, textFrame: { text: "Card" } }),
      SDK.roundRect({ id: "direct", frame: [20, 260, 240, 100], style: { base: theme.shapeStyles.card, fill: theme.colors.surface }, textFrame: { text: "Card" } }),
      SDK.roundRect({ id: "clear", frame: [300, 20, 240, 100], style: { base: theme.shapeStyles.card, fill: "none", boxShadow: "none", stroke: { color: theme.colors.primary, width: 2, dasharray: "2 2" } }, textFrame: { text: "Card" } }),
      SDK.roundRect({ id: "custom-color", frame: [300, 260, 240, 100], style: theme.shapeStyles.inkCard }),
      SDK.ellipse({ id: "gradient", frame: [300, 140, 120, 100], style: { fill: { kind: "linearGradient", angle: 45, stops: [{ position: 0, color: "#000000", opacity: 0.5 }, { position: 1, color: theme.colors.primary }] }, stroke: theme.colors.accent, boxShadow: theme.shadows.soft } }),
      SDK.line({ id: "line", from: [10, 420], to: [100, 420], endArrow: "triangle" }),
      libraryIcon({ id: "icon", icon: "house", frame: [300, 260, 32, 32], style: { stroke: { color: theme.colors.primary, width: 3 } } }),
      SDK.picture({ id: "picture", src: assetId, frame: [450, 20, 100, 50], style: { stroke: { color: theme.colors.accent, width: 2, opacity: 0.5 }, boxShadow: { color: "#000000", blur: 4, offsetX: 1, offsetY: 2, opacity: 0.3 }, clip: { kind: "roundRect", radius: 8 } } }),
    ]);
    const restored = JSON.parse(JSON.stringify(deck));
    expect(restored.kind).toBe("presentation");
    expect(restored.sections[0].slides[0].children[0].style.$path).toBe("shapeStyles.card");

    const result = await compileDeck(restored, { fonts, assets: new Map([[assetId, image]]) });
    expect(result.diagnostics).toEqual([]);
    const byId = new Map((result.scene.pages[0]!.nodes as any[]).map((node) => [node.id, node]));
    const styleFields = (node: any) => ({ fill: node.fill, stroke: node.stroke, shadow: node.shadow, geometry: node.geometry });
    expect(styleFields(byId.get("local"))).toEqual(styleFields(byId.get("themed")));
    expect(styleFields(byId.get("direct"))).toEqual(styleFields(byId.get("themed")));
    expect(byId.get("themed")).toMatchObject({ fill: { kind: "solid", color: "#ffffff" }, stroke: { color: "#d7dde8", width: 1, dash: "solid" }, geometry: { kind: "roundRect", radius: 18 } });
    expect(byId.get("themed").text.inset).toEqual({ top: 16, right: 16, bottom: 16, left: 16 });
    expect(byId.get("custom-color").fill).toEqual({ kind: "solid", color: "#142b2c" });
    expect(byId.get("clear").fill).toBeUndefined();
    expect(byId.get("clear").shadow).toBeUndefined();
    expect(byId.get("line").stroke).toEqual({ color: "#111827", width: 1, dash: "solid", endArrow: "triangle" });
    expect(byId.get("picture")).toMatchObject({ kind: "picture", border: { color: "#aa2200", width: 2, opacity: 0.5 }, mask: { kind: "roundRect", radius: 8 } });
  });

  it("applies base and patch styles property by property across nodes, paragraphs, spans, and cells", async () => {
    const result = await ok([
      SDK.text({ id: "override", frame: [10, 10, 900, 100], text: "Direct override", style: { base: theme.textStyles.title, fontSize: 40, fontStyle: "normal" } }),
      SDK.text({ id: "partial", frame: [10, 110, 900, 100], text: "Partial", style: { fontStyle: "italic" } }),
      SDK.text({ id: "paragraphs", frame: [10, 210, 1000, 380], style: theme.textStyles.title, text: [
        SDK.paragraph({ parts: ["inherit"] }),
        SDK.paragraph({ parts: ["plain patch"], style: { textDecoration: "underline" } }),
        SDK.paragraph({ parts: ["complete replacement"], style: theme.textStyles.body }),
        SDK.paragraph({ parts: [SDK.span("span overrides", { fontStyle: "normal", textDecoration: "none", color: theme.colors.accent }), " tail"], style: theme.textStyles.title }),
      ] }),
      SDK.table({
        id: "cells", frame: [480, 20, 500, 120], columns: [250, 250], style: theme.tableStyles.report, border: "none",
        rows: [
          [SDK.cell({ text: "H", style: { fontStyle: "italic" }, fill: { color: "#102A43" } }), SDK.cell({ text: "H2", style: theme.textStyles.title })],
          [SDK.cell({ text: "B", style: { fontStyle: "italic" }, borders: { top: "none" }, padding: { left: 3 } }), SDK.cell({ text: "plain", borders: "none" })],
        ],
      }),
    ]);
    const byId = new Map((result.scene.pages[0]!.nodes as any[]).map((node) => [node.id, node]));
    const firstSpan = (id: string, index = 0) => byId.get(id).text.paragraphs[index].lines[0].spans[0];
    expect(firstSpan("override")).toMatchObject({ fontFaceId: "lib.SourceHanSerifCN", fontSize: 40, italic: false, color: "#223344" });
    expect(firstSpan("partial")).toMatchObject({ fontFaceId: "lib.MiSans-Regular", fontSize: 18, italic: true, underline: false, color: "#111827" });
    const paragraphs = byId.get("paragraphs").text.paragraphs;
    expect(paragraphs[1].lines[0].spans[0]).toMatchObject({ fontSize: 54, italic: true, underline: true, color: "#223344" });
    expect(paragraphs[2].lines[0].spans[0]).toMatchObject({ fontSize: 20, italic: false, underline: false, color: "#223344" });
    expect(paragraphs[3].lines[0].spans[0]).toMatchObject({ italic: false, underline: false, color: "#aa2200" });
    const cell = (row: number, col: number) => byId.get("cells").cells.find((item: any) => item.row === row && item.col === col);
    expect(cell(0, 0).text.paragraphs[0].lines[0].spans[0]).toMatchObject({ fontSize: 16, italic: true, color: "#ffffff" });
    expect(cell(1, 0).text.paragraphs[0].lines[0].spans[0]).toMatchObject({ fontSize: 15, italic: true, color: "#223344" });
    expect(cell(1, 0).borders.top).toBeNull();
  });

  it("flattens authoring functions deterministically and supports one flex/grid Container plus animation", async () => {
    function StatCard({ label, id }: { label: string; id?: string }): SDK.AuthorNode {
      return SDK.roundRect({ id, frame: [50, 200, 160, 60], style: { fill: theme.colors.surface, stroke: theme.colors.border, borderRadius: theme.radii.card }, textFrame: { text: label } });
    }
    const slide = SDK.Slide({
      id: "p",
      children: [
        StatCard({ label: "A" }),
        StatCard({ label: "B" }),
        SDK.group({ id: "g", frame: [300, 200, 100, 80], animation: { effect: "fadeIn" }, children: [SDK.rect({ frame: [0, 0, 20, 20], style: { fill: theme.colors.primary } })] }),
        SDK.container({ id: "row", frame: [50, 320, 300, 80], display: "flex", flexDirection: "row", gap: 16, children: [SDK.rect({ size: { width: 40, height: 40 }, style: { fill: theme.colors.accent } }), SDK.rect({ size: { width: 40, height: 40 }, style: { fill: theme.colors.primary } })] }),
        SDK.container({ id: "grid", frame: [50, 420, 300, 100], display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, children: [SDK.rect({ size: { width: 40, height: 40 }, style: { fill: theme.colors.accent } }), SDK.rect({ size: { width: 40, height: 40 }, style: { fill: theme.colors.primary } })] }),
      ],
    });
    const deck = SDK.Presentation({ title: "Authoring functions", theme, sections: [SDK.Section({ slides: [slide] })] });
    const first = await compileDeck(deck, { fonts });
    const second = await compileDeck(JSON.parse(JSON.stringify(deck)), { fonts });
    expect(first.diagnostics).toEqual([]);
    expect(JSON.stringify(first.scene)).toBe(JSON.stringify(second.scene));
    expect(first.scene.pages[0]!.nodes.map((node) => node.id)).toEqual(["p:n0", "p:n1", "g", "p:n3", "p:n4", "p:n5", "p:n6"]);
    expect(first.scene.pages[0]!.motion?.animations.map((item) => [item.target, item.effect])).toEqual([["g", "fadeIn"]]);

    const duplicate = await compileDeck(SDK.Presentation({ title: "Duplicate", theme, sections: [SDK.Section({ slides: [SDK.Slide({ id: "p", children: [StatCard({ id: "same", label: "A" }), StatCard({ id: "same", label: "B" })] })] })] }), { fonts });
    expect(duplicate.diagnostics.map((item) => item.code)).toContain("DOC_DUPLICATE_ID");
  });

  it("builds data-driven function projects with conditional pages and stable IDs", async () => {
    const restoreFontCache = useTinyFontCache();
    const dir = join(resolve("."), "tmp", `function-conditional-${process.pid}`);
    rmSync(dir, { recursive: true, force: true });
    try {
      const first = await compileProject(FUNCTION_FIXTURE);
      expect(first.diagnostics).toEqual([]);
      expect(first.scene.pages.map((page) => page.id)).toEqual(["summary", "appendix"]);
      expect(first.scene.pages[0]!.nodes.map((node) => node.id)).toEqual([
        "summary-title",
        "summary-total",
        "metric-revenue",
        "metric-growth",
        "rows",
      ]);
      expect(JSON.stringify(first.scene)).toContain("Total: 52");

      const second = await compileProject(FUNCTION_FIXTURE);
      expect(JSON.stringify(second.scene)).toBe(JSON.stringify(first.scene));

      cpSync(FUNCTION_FIXTURE, dir, { recursive: true });
      const dataPath = join(dir, "data", "report.json");
      const data = JSON.parse(readFileSync(dataPath, "utf8")) as { showAppendix: boolean };
      data.showAppendix = false;
      writeFileSync(dataPath, JSON.stringify(data), "utf8");
      const withoutAppendix = await compileProject(dir);
      expect(withoutAppendix.diagnostics).toEqual([]);
      expect(withoutAppendix.scene.pages.map((page) => page.id)).toEqual(["summary"]);
    } finally {
      restoreFontCache();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("fails project loading when an authoring function throws", async () => {
    const dir = join(resolve("."), "tmp", `function-error-${process.pid}`);
    rmSync(dir, { recursive: true, force: true });
    try {
      cpSync(FUNCTION_FIXTURE, dir, { recursive: true });
      writeFileSync(join(dir, "deck.ts"), [
        'import theme from "./theme";',
        "function brokenDeck() { throw new Error(\"broken authoring function\"); }",
        "export default brokenDeck();",
      ].join("\n"), "utf8");
      await expect(compileProject(dir)).rejects.toThrow(/Entry execution failed/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects unknown options, foreign references, invalid ranges, and unsupported modifiers with structured diagnostics", async () => {
    const foreign = SDK.Theme({ id: "foreign", colors: { ...COLORS } });
    const cases: Array<[string, () => SDK.AuthorChildren, string]> = [
      ["bare fill token", () => [SDK.rect({ frame: [0, 0, 10, 10], style: { fill: "primary" as any } })], "VALUE_INVALID"],
      ["foreign handle", () => [SDK.rect({ frame: [0, 0, 10, 10], style: { fill: foreign.colors.primary } })], "THEME_REFERENCE_FOREIGN"],
      ["unknown fill key", () => [SDK.rect({ frame: [0, 0, 10, 10], style: { fill: { color: "#000000", border: 1 } as any } })], "UNKNOWN_OPTION"],
      ["bad opacity", () => [SDK.rect({ frame: [0, 0, 10, 10], opacity: 1.2, style: { fill: "#000000" } })], "VALUE_INVALID"],
      ["negative radius", () => [SDK.roundRect({ frame: [0, 0, 100, 60], style: { borderRadius: -1 } })], "VALUE_INVALID"],
      ["table opacity", () => [SDK.table({ frame: [0, 0, 100, 80], columns: [100], rows: [[SDK.cell({ text: "x" })]], opacity: 0.5 } as any)], "OPACITY_UNSUPPORTED"],
      ["chart opacity", () => [SDK.chart({ frame: [0, 0, 200, 120], type: "column", categories: ["A"], series: [{ name: "s", values: [1] }], opacity: 0.5 } as any)], "OPACITY_UNSUPPORTED"],
      ["equation animation", () => [SDK.equation({ frame: [0, 0, 160, 60], latex: "x^2", animation: { effect: "fadeIn" } } as any)], "MOTION_TARGET_UNSUPPORTED"],
      ["container animation", () => [SDK.container({ frame: [0, 0, 100, 80], display: "flex", animation: { effect: "fadeIn" }, children: [] } as any)], "MOTION_TARGET_UNSUPPORTED"],
      ["group opacity with equation", () => [SDK.group({ opacity: 0.5, children: [SDK.rect({ frame: [0, 0, 10, 10], style: { fill: "#000000" } }), SDK.equation({ frame: [20, 0, 50, 30], latex: "x" })] })], "OPACITY_UNSUPPORTED"],
    ];
    for (const [name, children, code] of cases) {
      const result = await run(children());
      expect(result.diagnostics.map((item) => item.code), name).toContain(code);
      for (const item of result.diagnostics) expect(item.message, `${name}: ${item.code}`).not.toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it("re-evaluates imported project modules on every compile", async () => {
    const dir = join(resolve("."), "tmp", `multifile-hot-v3-${process.pid}`);
    rmSync(dir, { recursive: true, force: true });
    const restoreFontCache = useTinyFontCache();
    try {
      cpSync(FIXTURE, dir, { recursive: true });
      const first = await compileProject(dir);
      expect(first.diagnostics).toEqual([]);
      expect(JSON.stringify(first.scene)).toContain("Make the complex");
      const page = join(dir, "pages", "cover.ts");
      writeFileSync(page, readFileSync(page, "utf8").replace("Make the complex", "Freshly imported page"), "utf8");
      const second = await compileProject(dir);
      expect(second.diagnostics).toEqual([]);
      expect(JSON.stringify(second.scene)).toContain("Freshly imported page");
      expect(second.scene.pages[0]!.notes).toBe("Opening page");
      expect(second.source?.entryPath).toBe(join(dir, "deck.ts"));
    } finally {
      restoreFontCache();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
