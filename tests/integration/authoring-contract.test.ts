import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { libraryIcon } from "@faslide/sdk/icons";
import type { LibraryIconName } from "@faslide/sdk/icons";
import { compileDeck, compileProject } from "@faslide/compiler";
import type { LoadedAsset } from "@faslide/core";
import type { FontRegistry } from "@faslide/fonts";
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
    text: "#223344",
    primary: "#1F3A93",
    accent: "#AA2200",
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
  textStyles: {
    title: { font: "heading", size: 54, lineHeight: 1.1, color: "text", italic: true },
    body: { font: "body", size: 20, lineHeight: 1.5, color: "text" },
    partial: { size: 21 },
  },
  spacing: { gutter: 13 },
  radii: { card: 18 },
  strokeWidths: { strong: 2.5 },
  shadows: { soft: { color: "#000000", blur: 16, offsetY: 4, opacity: 0.1 } },
  surfaceStyles: {
    card: { fill: "surface", stroke: { color: "border", width: "hairline" }, shadow: "soft", radius: "card", padding: "md" },
    accent: { fill: { color: "primary", opacity: 0.15 }, stroke: { color: "border", width: "strong", dash: "dot", opacity: 0.5 }, shadow: "soft", radius: "card" },
    unused: { fill: "#123456", stroke: "#654321", radius: 50 },
  },
  tableStyles: {
    report: {
      header: { fill: { color: "#102A43" }, text: { font: "heading", size: 16, lineHeight: 1.3, color: "#FFFFFF" } },
      body: { fill: "surface", text: { font: "body", size: 15, lineHeight: 1.4, color: "text" }, stripeFill: "#F0F4F8", stripeRows: true },
      border: { color: "border", width: 1 },
      cellPadding: { horizontal: 16, vertical: 10 },
    },
  },
  chartStyles: {
    editorial: {
      palette: ["#AA3300", "#006699"],
      font: "heading",
      title: { size: 28, color: "primary" },
      titleSize: 30,
      titleColor: "#123456",
      label: { italic: true, color: "text" },
      legendColor: "accent",
    },
  },
  chartPalettes: { categorical: ["#ABCDEF", "#123456"] },
});

const CJK = /[\u4e00-\u9fff]/;

async function run(children: SDK.AuthorChildren, selectedTheme = theme, assets?: Map<string, LoadedAsset>) {
  return compileDeck(deckOf(selectedTheme, children), { fonts, ...(assets ? { assets } : {}) });
}

async function ok(children: SDK.AuthorChildren, selectedTheme = theme) {
  const result = await run(children, selectedTheme);
  expect(result.diagnostics).toEqual([]);
  return result;
}

describe("authoring and compilation contracts", () => {
  it("resolves theme, local, and direct plain drawing values through one representation", async () => {
    const local = {
      fill: theme.colors.surface,
      stroke: { color: theme.colors.border, width: theme.strokeWidths.hairline },
      shadow: theme.shadows.soft,
      radius: theme.radii.card,
      padding: theme.spacing.md,
    };
    const assetId = "assets/pixel.png";
    const image: LoadedAsset = { id: assetId, kind: "image", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), mime: "image/png", width: 100, height: 50, hash: "pixel" };
    const rawLine = SDK.line({ from: [10, 100], to: [100, 100], endArrow: "triangle" });
    expect(Object.keys(rawLine.stroke as object)).not.toContain("endArrow");
    expect(Object.keys(rawLine)).not.toContain("startArrow");
    const result = await compileOk(theme, [
      SDK.roundRect({ id: "themed", box: [20, 20, 240, 100], style: theme.surfaceStyles.card, text: "Card" }),
      SDK.roundRect({ id: "local", box: [20, 140, 240, 100], style: local, text: "Card" }),
      SDK.roundRect({ id: "direct", box: [20, 260, 240, 100], fill: theme.colors.surface, stroke: theme.colors.border, shadow: { color: "#000000", blur: 16, offsetY: 4, opacity: 0.1 }, radius: theme.radii.card, inset: theme.spacing.md, text: "Card" }),
      SDK.roundRect({ id: "clear", box: [300, 20, 240, 100], style: theme.surfaceStyles.card, fill: null, stroke: { color: theme.colors.primary, width: 2, dash: "dash" }, shadow: null }),
      SDK.ellipse({ id: "gradient", box: [300, 140, 120, 100], fill: { kind: "linearGradient", angle: 45, stops: [{ position: 0, color: "#000000", opacity: 0.5 }, { position: 1, color: theme.colors.primary }] }, stroke: theme.colors.accent, shadow: theme.shadows.soft }),
      SDK.line({ id: "line", from: [10, 420], to: [100, 420], endArrow: "triangle" }),
      libraryIcon({ id: "icon", name: "house", box: [300, 260, 32, 32], stroke: { color: theme.colors.primary, width: 3 } }),
      libraryIcon({ id: "icon-default", name: "house", box: [350, 260, 32, 32] }),
      SDK.image({ id: "picture", src: assetId, box: [450, 20, 100, 50], stroke: { color: theme.colors.accent, width: 2, opacity: 0.5 }, shadow: { color: "#000000", blur: 4, offsetX: 1, offsetY: 2, opacity: 0.3 }, radius: 8 }),
    ], { fonts, assets: new Map([[assetId, image]]) });
    const nodes = result.scene.pages[0]!.nodes as any[];
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const styleFields = (node: any) => ({ fill: node.fill, stroke: node.stroke, shadow: node.shadow, geometry: node.geometry });
    expect(styleFields(byId.get("local"))).toEqual(styleFields(byId.get("themed")));
    expect(styleFields(byId.get("direct"))).toEqual(styleFields(byId.get("themed")));
    for (const id of ["themed", "local", "direct"]) {
      expect(byId.get(id)).toMatchObject({
        fill: { kind: "solid", color: "#ffffff" },
        stroke: { color: "#d7dde8", width: 1, dash: "solid" },
        shadow: { color: "#000000", blur: 16, offsetX: 0, offsetY: 4, opacity: 0.1 },
        geometry: { kind: "roundRect", radius: 18 },
      });
      expect(byId.get(id).text.inset).toEqual({ top: 16, right: 16, bottom: 16, left: 16 });
    }
    expect(JSON.stringify(result.scene)).not.toMatch(/#123456|#654321/i);
    expect(byId.get("clear").fill).toBeUndefined();
    expect(byId.get("clear").shadow).toBeUndefined();
    expect(byId.get("clear").stroke).toMatchObject({ color: "#1f3a93", width: 2, dash: "dash" });
    expect(byId.get("clear").geometry.radius).toBe(18);
    expect(byId.get("gradient").fill).toEqual({ kind: "linearGradient", angle: 45, stops: [{ position: 0, color: "#000000", opacity: 0.5 }, { position: 1, color: "#1f3a93" }] });
    expect(byId.get("gradient").stroke).toMatchObject({ color: "#aa2200", width: 1, dash: "solid" });
    expect(byId.get("line").stroke).toEqual({ color: "#111827", width: 1, dash: "solid", endArrow: "triangle" });
    expect(byId.get("line").fill).toBeUndefined();
    expect(byId.get("icon")).toMatchObject({ kind: "shape", geometry: { kind: "path" }, stroke: { color: "#1f3a93", width: 3, dash: "solid" } });
    expect(byId.get("icon").fill).toBeUndefined();
    expect(byId.get("icon").geometry.commands.length).toBeGreaterThan(4);
    expect(byId.get("icon-default").stroke).toMatchObject({ color: "#111827", width: 2, dash: "solid" });
    expect(byId.get("picture")).toMatchObject({ kind: "image", border: { color: "#aa2200", width: 2, opacity: 0.5 }, shadow: { color: "#000000", blur: 4, offsetX: 1, offsetY: 2, opacity: 0.3 }, mask: { kind: "roundRect", radius: 8 } });
    for (const removed of ["solid", "linearGradient", "stroke", "shadow", "defineTextStyle", "defineSurfaceStyle", "defineTableStyle", "defineChartStyle", "defineComponent"]) {
      expect((SDK as any)[removed], removed).toBeUndefined();
    }
    const iconRaw = libraryIcon({ name: "house" as LibraryIconName });
    expect(Object.keys(iconRaw)).not.toContain("__author");
    expect(Object.keys(iconRaw).sort()).toEqual(["box", "fill", "geometry", "stroke"]);
  });

  it("cascades complete roles and explicit patches one property at a time", async () => {
    const result = await ok([
      SDK.text({ id: "override", box: [10, 10, 900, 100], text: "Direct override", style: theme.textStyles.title, italic: false, size: 40 }),
      SDK.text({ id: "partial", box: [10, 110, 900, 100], text: "Partial", style: { italic: true } }),
      SDK.text({ id: "partial-theme", box: [10, 210, 900, 100], text: "Partial theme", style: theme.textStyles.partial }),
      SDK.text({ id: "node-only", box: [10, 310, 900, 100], text: "Node only", size: 30, color: theme.colors.accent }),
      SDK.text({ id: "paragraphs", box: [10, 410, 1000, 380], style: theme.textStyles.title, text: [
        SDK.paragraph({ parts: ["inherit"] }),
        SDK.paragraph({ parts: ["plain patch"], style: { underline: true } }),
        SDK.paragraph({ parts: ["direct color"], color: theme.colors.accent }),
        SDK.paragraph({ parts: ["complete replacement"], style: theme.textStyles.body }),
        SDK.paragraph({ parts: [SDK.span("span overrides", { italic: false, underline: false, color: theme.colors.accent }), " tail"], style: theme.textStyles.title }),
        SDK.paragraph({ parts: [SDK.span("marked", { underline: true })], style: { italic: false } }),
      ] }),
    ]);
    const nodes = result.scene.pages[0]!.nodes as any[];
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const firstSpan = (id: string, index = 0) => byId.get(id).text.paragraphs[index].lines[0].spans[0];
    expect(firstSpan("override")).toMatchObject({ fontFaceId: "lib.SourceHanSerifCN", fontSize: 40, italic: false, color: "#223344" });
    expect(firstSpan("partial")).toMatchObject({ fontFaceId: "lib.MiSans-Regular", fontSize: 18, italic: true, underline: false, color: "#111827" });
    expect(firstSpan("partial-theme")).toMatchObject({ fontFaceId: "lib.MiSans-Regular", fontSize: 21, italic: false, color: "#223344" });
    expect(firstSpan("node-only")).toMatchObject({ fontFaceId: "lib.MiSans-Regular", fontSize: 30, color: "#aa2200" });
    const paragraphs = byId.get("paragraphs").text.paragraphs;
    expect(paragraphs[0].lines[0].spans[0]).toMatchObject({ fontFaceId: "lib.SourceHanSerifCN", fontSize: 54, italic: true, underline: false, color: "#223344" });
    expect(paragraphs[1].lines[0].spans[0]).toMatchObject({ fontFaceId: "lib.SourceHanSerifCN", fontSize: 54, italic: true, underline: true, color: "#223344" });
    expect(paragraphs[2].lines[0].spans[0]).toMatchObject({ fontFaceId: "lib.SourceHanSerifCN", fontSize: 54, italic: true, color: "#aa2200" });
    expect(paragraphs[3].lines[0].spans[0]).toMatchObject({ fontFaceId: "lib.MiSans-Regular", fontSize: 20, italic: false, underline: false, color: "#223344" });
    expect(paragraphs[4].lines[0].spans[0]).toMatchObject({ fontFaceId: "lib.SourceHanSerifCN", fontSize: 54, italic: false, underline: false, color: "#aa2200" });
    expect(paragraphs[4].lines[0].spans[1]).toMatchObject({ italic: true, underline: false, color: "#223344" });
    expect(paragraphs[5].lines[0].spans[0]).toMatchObject({ fontFaceId: "lib.SourceHanSerifCN", fontSize: 54, italic: false, underline: true, color: "#223344" });
    const spanError = await run([SDK.text({ box: [0, 0, 400, 60], text: [SDK.paragraph({ parts: [SDK.span("bad", { size: 30 } as any)] })] })]);
    expect(spanError.diagnostics.map((item) => item.code)).toContain("UNKNOWN_OPTION");
  });

  it("resolves grouped table styles and cell patches over readable baselines", async () => {
    const rows = () => [
      [SDK.cell({ text: "Metric" }), SDK.cell({ text: "Value" })],
      [SDK.cell({ text: "One" }), SDK.cell({ text: "1" })],
      [SDK.cell({ text: "Two" }), SDK.cell({ text: "2" })],
    ];
    const local: SDK.TableStyleInput = {
      header: { fill: { color: "#102A43" }, text: { color: "#FFFFFF", size: 19 } },
      body: { fill: "#F0F4F8", stripeFill: "#D9E2EC", stripeRows: true },
      border: { color: "#334E68", width: 2 },
      cellPadding: { horizontal: 22 },
    };
    const result = await ok([
      SDK.table({ id: "plain", box: [20, 20, 400, 120], columns: [150, 150], rows: rows() }),
      SDK.table({ id: "default", box: [20, 150, 400, 120], columns: [150, 150], rows: rows(), style: theme.tableStyles.default }),
      SDK.table({ id: "report", box: [20, 280, 400, 120], columns: [150, 150], rows: rows(), style: theme.tableStyles.report }),
      SDK.table({ id: "local", box: [20, 410, 400, 120], columns: [150, 150], rows: rows(), style: local }),
      SDK.table({
        id: "cells", box: [480, 20, 500, 120], columns: [250, 250], style: theme.tableStyles.report, border: null,
        rows: [
          [SDK.cell({ text: "H", style: { italic: true }, fill: { color: "#102A43" } }), SDK.cell({ text: "H2", style: theme.textStyles.title })],
          [SDK.cell({ text: "B", style: { italic: true }, borders: { top: null }, padding: { left: 3 } }), SDK.cell({ text: "plain", borders: null })],
        ],
      }),
    ]);
    const nodes = result.scene.pages[0]!.nodes as any[];
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const cell = (id: string, row: number, col: number) => byId.get(id).cells.find((item: any) => item.row === row && item.col === col);
    const span = (id: string, row: number, col: number) => cell(id, row, col).text.paragraphs[0].lines[0].spans[0];

    // An unstyled table stays on the neutral baseline, independent of the authored theme text roles.
    expect(cell("plain", 0, 0).fill.color).toBe("#2456d6");
    expect(span("plain", 0, 0)).toMatchObject({ color: "#ffffff", fontFaceId: "lib.MiSans-Regular" });
    expect(span("plain", 1, 0).color).toBe("#111827");
    expect(cell("plain", 2, 0).fill.color).toBe("#ffffff");

    // theme.tableStyles.default uses theme tokens; stripes remain declared but disabled by default.
    expect(cell("default", 0, 0).fill.color).toBe("#1f3a93");
    expect(span("default", 0, 0).color).toBe("#ffffff");
    expect(span("default", 1, 0).color).toBe("#223344");
    expect(cell("default", 1, 0).fill.color).toBe("#ffffff");
    expect(cell("default", 2, 0).fill.color).toBe("#ffffff");

    // A grouped custom style enables stripes only on explicit true and overrides roles/fills/borders/padding.
    expect(cell("report", 0, 0).fill.color).toBe("#102a43");
    expect(span("report", 0, 0)).toMatchObject({ fontFaceId: "lib.SourceHanSerifCN", fontSize: 16, color: "#ffffff" });
    expect(cell("report", 1, 0).fill.color).toBe("#ffffff");
    expect(cell("report", 2, 0).fill.color).toBe("#f0f4f8");
    expect(cell("report", 0, 0).padding).toEqual({ top: 10, right: 16, bottom: 10, left: 16 });
    expect(cell("report", 1, 0).borders.top).toMatchObject({ color: "#d7dde8", width: 1, dash: "solid" });

    // A local grouped style falls back to the neutral baseline for unspecified fields.
    expect(cell("local", 2, 0).fill.color).toBe("#d9e2ec");
    expect(cell("local", 0, 0).padding).toEqual({ top: 10, right: 22, bottom: 10, left: 22 });
    expect(span("local", 0, 0)).toMatchObject({ color: "#ffffff", fontSize: 19, fontFaceId: "lib.MiSans-Regular" });
    expect(span("local", 1, 0).color).toBe("#111827");

    // A cell plain style is a patch; a theme handle is a complete role replacement.
    expect(cell("cells", 0, 0).fill.color).toBe("#102a43");
    expect(span("cells", 0, 0)).toMatchObject({ color: "#ffffff", fontFaceId: "lib.SourceHanSerifCN", fontSize: 16, italic: true });
    expect(span("cells", 0, 1)).toMatchObject({ color: "#223344", fontFaceId: "lib.SourceHanSerifCN", fontSize: 54, italic: true });
    expect(span("cells", 1, 0)).toMatchObject({ fontSize: 15, italic: true, color: "#223344" });
    expect(cell("cells", 1, 0).borders.top).toBeNull();
    expect(cell("cells", 1, 0).padding).toEqual({ top: 0, right: 0, bottom: 0, left: 3 });
    expect(cell("cells", 1, 1).borders).toEqual({ top: null, right: null, bottom: null, left: null });
  });

  it("flattens ordinary function components deterministically and validates identity and motion targets", async () => {
    function StatCard({ label, id }: { label: string; id?: string }): SDK.AuthorNode {
      return SDK.roundRect({ id, box: [50, 200, 160, 60], text: label, style: { fill: theme.colors.surface, stroke: theme.colors.border, radius: theme.radii.card } });
    }
    function Frame({ children }: { children: SDK.AuthorChildren }): SDK.AuthorChildren {
      return [SDK.text({ box: [50, 50, 500, 60], text: "Header", style: theme.textStyles.body }), children, false, [null, undefined, []]];
    }
    const slide = SDK.slide({
      id: "p",
      children: Frame({
        children: [
          StatCard({ label: "A" }),
          StatCard({ label: "B" }),
          [StatCard({ label: "C" })],
          SDK.group({
            id: "g", box: [300, 200, 100, 80], motion: { effect: "fadeIn" },
            children: [
              SDK.rect({ box: [300, 200, 20, 20], fill: theme.colors.primary }),
              SDK.stack({ box: [330, 200, 50, 60], children: [SDK.rect({ box: [0, 0, 10, 10], fill: theme.colors.accent })] }),
            ],
          }),
          SDK.rect({ box: [500, 400, 30, 30], fill: theme.colors.primary, motion: { effect: "fadeIn" } }),
        ],
      }),
    });
    const deck = SDK.defineDeck({ title: "Components", theme, sections: [SDK.section({ slides: [slide] })] });
    const first = await compileDeck(deck, { fonts });
    const second = await compileDeck(deck, { fonts });
    expect(first.diagnostics).toEqual([]);
    expect(first.scene.pages[0]!.nodes.map((node) => node.id)).toEqual(["p:n0", "p:n1", "p:n2", "p:n3", "g", "p:n7"]);
    expect(first.scene.pages[0]!.motion?.animations.map((item) => [item.target, item.effect])).toEqual([["g", "fadeIn"], ["p:n7", "fadeIn"]]);
    expect(JSON.stringify(first.scene)).toBe(JSON.stringify(second.scene));

    const duplicate = SDK.defineDeck({
      title: "Duplicate", theme,
      sections: [SDK.section({ slides: [SDK.slide({ id: "p", children: [StatCard({ id: "same", label: "A" }), StatCard({ id: "same", label: "B" })] })] })],
    });
    const dupResult = await compileDeck(duplicate, { fonts });
    expect(dupResult.diagnostics.some((item) => item.code === "DOC_DUPLICATE_ID")).toBe(true);
    for (const item of dupResult.diagnostics) expect(item.message).not.toMatch(CJK);

    const invalidChild = await run([SDK.stack({ box: [0, 0, 300, 100], children: [{ not: "a node" }] as any })]);
    expect(invalidChild.diagnostics).toEqual([expect.objectContaining({ code: "DOC_INVALID", pageId: "page" })]);
    expect(invalidChild.diagnostics[0]!.message).toContain("slides[page].children[0].children[0]");
    const invalidPrimitive = await run([true as any]);
    expect(invalidPrimitive.diagnostics[0]).toMatchObject({ code: "DOC_INVALID" });
  });

  it("rejects unsupported options, raw tokens, bad ranges, and removed modifiers with structured diagnostics", async () => {
    const foreign = SDK.defineTheme({ colors: { ...COLORS } });
    const cases: Array<[string, () => SDK.AuthorChildren, string]> = [
      ["bare fill token", () => [SDK.rect({ box: [0, 0, 10, 10], fill: "primary" as any })], "VALUE_INVALID"],
      ["bare stroke width token", () => [SDK.rect({ box: [0, 0, 10, 10], stroke: { color: "#000000", width: "hairline" as any } })], "VALUE_INVALID"],
      ["bare shadow token", () => [SDK.rect({ box: [0, 0, 10, 10], shadow: "soft" as any })], "VALUE_INVALID"],
      ["bare font role", () => [SDK.text({ box: [0, 0, 300, 60], text: "x", font: "body" as any })], "THEME_UNKNOWN_FONT"],
      ["bare radius token", () => [SDK.roundRect({ box: [0, 0, 100, 60], radius: "card" as any })], "VALUE_INVALID"],
      ["bare inset token", () => [SDK.roundRect({ box: [0, 0, 100, 60], text: "x", inset: "md" as any })], "VALUE_INVALID"],
      ["foreign handle", () => [SDK.rect({ box: [0, 0, 10, 10], fill: foreign.colors.primary })], "THEME_REFERENCE_FOREIGN"],
      ["handwritten handle", () => [SDK.rect({ box: [0, 0, 10, 10], fill: { color: "#000000", kind: "color", name: "primary", theme } as any })], "VALUE_INVALID"],
      ["unknown fill descriptor key", () => [SDK.rect({ box: [0, 0, 10, 10], fill: { color: "#000000", border: 1 } as any })], "UNKNOWN_OPTION"],
      ["old solid tag", () => [SDK.rect({ box: [0, 0, 10, 10], fill: { __type: "solid", color: "#000000" } as any })], "UNKNOWN_OPTION"],
      ["short gradient stop list", () => [SDK.rect({ box: [0, 0, 10, 10], fill: { kind: "linearGradient", angle: 0, stops: [{ position: 0, color: "#000000" }] } })], "VALUE_INVALID"],
      ["bad gradient position", () => [SDK.rect({ box: [0, 0, 10, 10], fill: { kind: "linearGradient", angle: 0, stops: [{ position: -1, color: "#000000" }, { position: 1, color: "#ffffff" }] } })], "VALUE_INVALID"],
      ["bad opacity", () => [SDK.rect({ box: [0, 0, 10, 10], opacity: 1.2, fill: "#000000" })], "VALUE_INVALID"],
      ["negative stroke width", () => [SDK.rect({ box: [0, 0, 10, 10], fill: "#000000", stroke: { color: "#000000", width: -1 } })], "VALUE_INVALID"],
      ["negative radius", () => [SDK.roundRect({ box: [0, 0, 10, 10], radius: -1 })], "VALUE_INVALID"],
      ["negative padding", () => [SDK.roundRect({ box: [0, 0, 100, 60], style: { padding: -1 } })], "VALUE_INVALID"],
      ["old appearance", () => [SDK.roundRect({ box: [0, 0, 100, 60], appearance: theme.surfaceStyles.card } as any)], "UNKNOWN_OPTION"],
      ["path fillRule", () => [SDK.path({ box: [0, 0, 10, 10], viewBox: { width: 10, height: 10 }, commands: [{ type: "M", x: 0, y: 0 }], fillRule: "evenodd" } as any)], "UNKNOWN_OPTION"],
      ["image border", () => [SDK.image({ src: "assets/x.png", box: [0, 0, 10, 10], border: null } as any)], "UNKNOWN_OPTION"],
      ["icon old color option", () => [libraryIcon({ name: "house", color: theme.colors.primary } as any)], "UNKNOWN_OPTION"],
      ["icon old width option", () => [libraryIcon({ name: "house", strokeWidth: 3 } as any)], "UNKNOWN_OPTION"],
      ["icon null stroke", () => [libraryIcon({ name: "house", stroke: null } as any)], "VALUE_INVALID"],
      ["table opacity", () => [SDK.table({ box: [0, 0, 100, 80], columns: [100], rows: [[SDK.cell({ text: "x" })]], opacity: 0.5 } as any)], "OPACITY_UNSUPPORTED"],
      ["chart opacity", () => [SDK.chart({ id: "c", box: [0, 0, 200, 120], type: "column", categories: ["A"], series: [{ name: "s", values: [1] }], opacity: 0.5 } as any)], "OPACITY_UNSUPPORTED"],
      ["table flat headerFill", () => [SDK.table({ box: [0, 0, 100, 80], columns: [100], rows: [[SDK.cell({ text: "x" })]], headerFill: "#000000" } as any)], "UNKNOWN_OPTION"],
      ["cell direct font", () => [SDK.table({ box: [0, 0, 100, 80], columns: [100], rows: [[SDK.cell({ text: "x", font: theme.fonts.body } as any)]] })], "UNKNOWN_OPTION"],
      ["combo secondary axis", () => [SDK.chart({ id: "c", box: [0, 0, 200, 120], type: "combo", categories: ["A"], series: [{ name: "s", values: [1], type: "column" }, { name: "t", values: [2], type: "line", axis: "secondary" }] as any })], "UNKNOWN_OPTION"],
      ["formula motion", () => [SDK.formula({ box: [0, 0, 160, 60], latex: "x^2", motion: { effect: "fadeIn" } } as any)], "MOTION_TARGET_UNSUPPORTED"],
      ["layout motion", () => [SDK.stack({ box: [0, 0, 100, 80], motion: { effect: "fadeIn" }, children: [] } as any)], "MOTION_TARGET_UNSUPPORTED"],
      ["layout opacity", () => [SDK.stack({ box: [0, 0, 100, 80], opacity: 0.5, children: [] } as any)], "OPACITY_UNSUPPORTED"],
      ["group opacity with native child", () => [SDK.group({ opacity: 0.5, children: [SDK.rect({ box: [0, 0, 10, 10], fill: "#000000" }), SDK.formula({ box: [20, 0, 50, 30], latex: "x" })] })], "OPACITY_UNSUPPORTED"],
      ["child motion inside native group", () => [SDK.group({ children: [SDK.rect({ box: [0, 0, 10, 10], fill: "#000000", motion: { effect: "fadeIn" } })] })], "MOTION_TARGET_UNSUPPORTED"],
      ["motion on inline-formula text", () => [SDK.text({ box: [0, 0, 200, 80], motion: { effect: "fadeIn" }, text: [SDK.paragraph({ parts: ["x", SDK.inlineMath("a^2")] })] })], "MOTION_TARGET_UNSUPPORTED"],
      ["motion on formula-bearing table", () => [SDK.table({ box: [0, 0, 240, 80], motion: { effect: "fadeIn" }, columns: [120, 120], rows: [[SDK.cell({ text: "E" }), SDK.cell({ text: [SDK.paragraph({ parts: ["a", SDK.inlineMath("x")] })] })]] })], "MOTION_TARGET_UNSUPPORTED"],
    ];
    for (const [name, children, code] of cases) {
      const result = await run(children());
      expect(result.diagnostics.map((item) => item.code), name).toContain(code);
      for (const item of result.diagnostics) {
        expect(item.message, `${name}: ${item.code}`).not.toMatch(CJK);
        expect(item.severity).toBe("error");
      }
    }

    const badTheme = SDK.defineTheme({
      colors: { ...COLORS },
      mystery: true,
      chartPalettes: { sequential: ["#000000"] },
      surfaceStyles: { bad: { fill: { __type: "solid", color: "#ffffff" } as any } },
    } as any);
    const themeResult = await compileDeck(deckOf(badTheme, []), { fonts });
    expect(themeResult.diagnostics.filter((item) => item.code === "UNKNOWN_OPTION").length).toBeGreaterThanOrEqual(3);
    for (const item of themeResult.diagnostics) expect(item.message).not.toMatch(CJK);
    const badColor = await run([], SDK.defineTheme({ colors: { ...COLORS, text: "#111" } as any }));
    expect(badColor.diagnostics.map((item) => item.code)).toContain("THEME_INVALID_COLOR");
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
