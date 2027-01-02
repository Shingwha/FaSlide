import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { libraryIcon } from "@faslide/sdk/icons";
import { compileDeck } from "@faslide/compiler";
import type { FontRegistry } from "@faslide/fonts";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts, deckOf } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = SDK.defineTheme({
  id: "feedback",
  colors: { ...COLORS },
  textStyles: {
    body: { fontFamily: "body", fontSize: 20, color: "text" },
    heading: { fontFamily: "heading", fontSize: 36, color: "text" },
  },
  shapeStyles: {
    panel: { fill: "surface", stroke: { color: "border", width: 1 }, borderRadius: 18 },
  },
});

describe("upstream feedback regressions", () => {
  it("keeps group children in local coordinates when a Container positions the group", async () => {
    const card = (label: string) => SDK.group({
      size: { width: 360, height: 180 },
      children: [
        SDK.roundRect({ frame: [0, 0, 360, 180], style: theme.shapeStyles.panel }),
        SDK.text({ frame: [24, 24, 312, 60], text: label, textStyle: theme.textStyles.body }),
      ],
    });
    const result = await compileOk(theme, [SDK.container({
      frame: [64, 160, 1152, 420],
      display: "grid",
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
      gap: 24,
      children: [card("CARD A"), card("CARD B")],
    })], { fonts });

    const groups = result.scene.pages[0]!.nodes.filter((node) => node.kind === "group");
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ frame: { x: 64, y: 160, width: 564, height: 180 } });
    expect(groups[1]).toMatchObject({ frame: { x: 652, y: 160, width: 564, height: 180 } });
    expect(groups[0]!.children[0]!.frame.x).toBe(0);
    expect(groups[0]!.children[0]!.frame.y).toBe(0);
    expect(groups[1]!.children[0]!.frame.x).toBe(0);
    expect(groups[1]!.children[0]!.frame.y).toBe(0);
  });

  it("exports fontWeight as native bold", async () => {
    const boldTheme = SDK.defineTheme({
      id: "bold",
      colors: { ...COLORS },
      textStyles: {
        heading: { fontFamily: "heading", fontSize: 36, fontWeight: "bold", color: "text" },
      },
    });
    const result = await compileOk(boldTheme, [SDK.text({
      frame: [40, 40, 600, 80],
      text: "Bold heading",
      textStyle: boldTheme.textStyles.heading,
    })], { fonts });
    const span = (result.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].lines[0].spans[0];
    expect(span.fontWeight).toBe(700);
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('b="1"');
  });

  it("uses style.stroke for lines and rejects the removed top-level stroke form", async () => {
    const valid = await compileOk(theme, [SDK.line({
      from: [10, 10],
      to: [100, 10],
      style: { stroke: { color: theme.colors.primary, width: 2 } },
    })], { fonts });
    expect((valid.scene.pages[0]!.nodes[0] as any).stroke).toMatchObject({ color: "#1f3a93", width: 2 });

    const invalid = await compileDeck(deckOf(theme, [SDK.line({
      from: [10, 10],
      to: [100, 10],
      stroke: { color: theme.colors.primary, width: 2 },
    } as any)]), { fonts });
    expect(invalid.diagnostics.map((item) => item.code)).toContain("UNKNOWN_OPTION");
    expect(invalid.diagnostics.find((item) => item.code === "UNKNOWN_OPTION")?.hint).toContain("style.stroke");
  });

  it("exports inline line-through as native strike", async () => {
    const result = await compileOk(theme, [SDK.text({
      frame: [40, 40, 600, 100],
      text: [SDK.paragraph({
        parts: ["plain text ", SDK.span("strike", { textDecoration: "line-through" })],
        textStyle: theme.textStyles.body,
      })],
    })], { fonts });
    const spans = (result.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].logicalRuns;
    expect(spans[1].strike).toBe(true);
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('strike="sngStrike"');
  });

  it("accepts frame for libraryIcon like other builders", async () => {
    const result = await compileOk(theme, [libraryIcon({
      icon: "type",
      frame: [104, 220, 80, 80],
      style: { stroke: { color: theme.colors.primary, width: 2 } },
    })], { fonts });
    expect(result.scene.pages[0]!.nodes[0]!.frame).toMatchObject({ x: 104, y: 220, width: 80, height: 80 });
  });

  it("uses size for libraryIcon inside a Container", async () => {
    const result = await compileOk(theme, [SDK.container({
      frame: [40, 40, 300, 160],
      display: "flex",
      flexDirection: "row",
      children: [libraryIcon({ icon: "house", size: { width: 96, height: 96 } })],
    })], { fonts });
    expect(result.scene.pages[0]!.nodes[0]!.frame).toMatchObject({ x: 40, y: 40, width: 96, height: 96 });
  });

  it("exports inline size, weight, and tracking as native run properties", async () => {
    const result = await compileOk(theme, [SDK.text({
      frame: [40, 40, 700, 120],
      text: [SDK.paragraph({
        parts: ["plain ", SDK.span("emphasis", { fontSize: 30, fontWeight: "bold", letterSpacing: 1 })],
        textStyle: theme.textStyles.body,
      })],
    })], { fonts });
    const spans = (result.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].logicalRuns;
    expect(spans[1]).toMatchObject({ fontSize: 30, fontWeight: 700, tracking: 1 });
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('b="1"');
    expect(xml).toContain('sz="2250"');
    expect(xml).toContain('spc="75"');
  });

  it("enforces geometry context and positive dimensions", async () => {
    const topLevelSize = await compileDeck(deckOf(theme, [SDK.text({ size: { width: 100, height: 40 }, text: "x" })]), { fonts });
    expect(topLevelSize.diagnostics.map((item) => item.code)).toContain("DOC_INVALID");

    const containerFrame = await compileDeck(deckOf(theme, [SDK.container({
      frame: [0, 0, 200, 100],
      display: "flex",
      children: [SDK.rect({ frame: [0, 0, 100, 40] })],
    })]), { fonts });
    expect(containerFrame.diagnostics.map((item) => item.code)).toContain("DOC_INVALID");

    const groupSize = await compileDeck(deckOf(theme, [SDK.group({
      frame: [0, 0, 200, 100],
      children: [SDK.rect({ size: { width: 100, height: 40 } })],
    })]), { fonts });
    expect(groupSize.diagnostics.map((item) => item.code)).toContain("DOC_INVALID");

    const negative = await compileDeck(deckOf(theme, [SDK.text({ frame: [0, 0, 100, -40], text: "x" })]), { fonts });
    expect(negative.diagnostics.map((item) => item.code)).toContain("VALUE_INVALID");
    expect(negative.diagnostics.some((item) => item.code === "DOC_MISSING_FRAME")).toBe(false);

    const partial = await compileDeck(deckOf(theme, [SDK.container({
      frame: [0, 0, 200, 100],
      display: "flex",
      children: [SDK.rect({ size: { width: 100 } as any })],
    })]), { fonts });
    expect(partial.diagnostics.map((item) => item.code)).toContain("VALUE_INVALID");
  });

  it("reports conflicting frame and size as a diagnostics", async () => {
    const result = await compileDeck(deckOf(theme, [SDK.text({ frame: [0, 0, 100, 40], size: { width: 100, height: 40 }, text: "x" } as any)]), { fonts });
    expect(result.diagnostics.map((item) => item.code)).toContain("VALUE_INVALID");
    expect(result.diagnostics.find((item) => item.code === "VALUE_INVALID")?.message).toContain("either frame or size");
  });

  it("reports overflow as a warning and still produces a Scene", async () => {
    const result = await compileDeck(deckOf(theme, [SDK.text({
      frame: [40, 40, 160, 20],
      text: "This content cannot fit in one line of the available height.",
    })]), { fonts });
    expect(result.diagnostics.find((item) => item.code === "LAYOUT_OVERFLOW")).toMatchObject({ severity: "warning" });
    expect(result.scene.pages[0]!.nodes).toHaveLength(1);
  });

  it("provides actionable shadow and unknown-option diagnostics", async () => {
    const shadow = await compileDeck(deckOf(theme, [SDK.roundRect({
      frame: [0, 0, 100, 40],
      style: { boxShadow: "soft" as any },
    })]), { fonts });
    expect(shadow.diagnostics.find((item) => item.code === "VALUE_INVALID")?.message).toContain("theme.shadows.soft");

    const unknown = await compileDeck(deckOf(theme, [SDK.text({
      frame: [0, 0, 300, 80],
      text: [SDK.paragraph({ parts: [SDK.span("x", { unknown: true } as any)] })],
    })]), { fonts });
    expect(unknown.diagnostics.find((item) => item.code === "UNKNOWN_OPTION")?.message).toContain("Supported options:");
  });

  it("diagnoses negative group-local coordinates", async () => {
    const result = await compileDeck(deckOf(theme, [SDK.group({
      frame: [0, 0, 100, 100],
      children: [SDK.rect({ frame: [-1, 0, 10, 10], style: { fill: theme.colors.primary } })],
    })]), { fonts });
    expect(result.diagnostics.map((item) => item.code)).toContain("GROUP_COORDINATE_INVALID");
  });

  it("keeps axis-aligned lines unskewed with a zero extent on the degenerate axis", async () => {
    const stroke = { stroke: { color: theme.colors.primary, width: 1 } };
    const result = await compileOk(theme, [
      SDK.line({ id: "vertical", from: [100, 40], to: [100, 100], style: stroke }),
      SDK.line({ id: "horizontal", from: [40, 140], to: [240, 140], style: stroke }),
      SDK.line({ id: "diagonal", from: [300, 40], to: [260, 100], style: stroke }),
    ], { fonts });
    const [vertical, horizontal, diagonal] = result.scene.pages[0]!.nodes;
    expect(vertical!.frame).toMatchObject({ x: 100, y: 40, width: 0, height: 60 });
    expect(horizontal!.frame).toMatchObject({ x: 40, y: 140, width: 200, height: 0 });
    expect(diagonal!.frame).toMatchObject({ x: 260, y: 40, width: 40, height: 60 });
    expect((diagonal as any).geometry).toMatchObject({ flipH: true });

    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('<a:ext cx="0" cy="571500"/>');
    expect(xml).toContain('<a:ext cx="1905000" cy="0"/>');

    const point = await compileDeck(deckOf(theme, [SDK.line({ from: [10, 10], to: [10, 10] })]), { fonts });
    expect(point.diagnostics.map((item) => item.code)).toContain("VALUE_INVALID");
  });
});

describe("v0.3 authoring diagnostics and theme semantics", () => {
  it("points misplaced text options at authoring paths with ownership hints", async () => {
    const result = await compileDeck(deckOf(theme, [
      SDK.text({ frame: [0, 0, 300, 80], text: "x", style: { fontSize: 18 } as any }),
      SDK.text({ frame: [0, 0, 300, 80], text: "y", textStyle: { verticalAnchor: "middle" } as any }),
      SDK.text({ frame: [0, 0, 300, 80], text: "z", textFrame: { text: "w" } } as any),
    ]), { fonts });
    const find = (suffix: string) => result.diagnostics.find((item) => item.locator?.path?.endsWith(suffix));
    const style = find(".children[0].style");
    expect(style?.code).toBe("UNKNOWN_OPTION");
    expect(style?.hint).toContain("textStyle");
    const frame = find(".children[1].textStyle");
    expect(frame?.code).toBe("UNKNOWN_OPTION");
    expect(frame?.hint).toContain("verticalAnchor");
    const dropped = find(".children[2]");
    expect(dropped?.code).toBe("UNKNOWN_OPTION");
    expect(dropped?.hint).toContain("textFrame");
    expect(result.diagnostics.every((item) => item.phase === "authoring")).toBe(true);
  });

  it("echoes received values and expected forms for color errors and theme tokens", async () => {
    const color = await compileDeck(deckOf(theme, [
      SDK.roundRect({ frame: [0, 0, 100, 100], style: { stroke: { color: undefined as any, width: 1 } } }),
    ]), { fonts });
    const colorError = color.diagnostics.find((item) => item.code === "VALUE_INVALID")!;
    expect(colorError.locator?.path).toBe("presentation.sections[main].slides[0].children[0].style.stroke.color");
    expect(colorError.received).toEqual({ type: "undefined" });
    expect(colorError.expected).toBe("#RRGGBB or theme.colors.*");
    expect(colorError.hint).toContain("Received undefined");

    const badTheme = SDK.defineTheme({
      id: "bad-token",
      colors: { ...COLORS },
      tableStyles: { report: { body: { stripeFill: "tint" as any } } },
    });
    const token = await compileDeck(deckOf(badTheme, []), { fonts });
    const tokenError = token.diagnostics.find((item) => item.locator?.path === "theme.tableStyles.report.body.stripeFill")!;
    expect(tokenError.code).toBe("THEME_UNKNOWN_ROLE");
    expect(tokenError.received).toEqual({ type: "string", value: "tint" });
    expect(tokenError.hint).toContain("Known color tokens");
  });

  it("locates layout warnings by authored path/name and reports each node once", async () => {
    const table = (id: string, placement: Record<string, unknown>) => SDK.table({
      id,
      ...placement,
      columns: [300, 300],
      rows: [[SDK.cell({ text: "A" }), SDK.cell({ text: "B" })]],
    });
    const result = await compileDeck(deckOf(theme, [
      SDK.text({ id: "summary", name: "Summary", frame: [40, 40, 120, 20], text: "A long sentence that cannot fit in the available frame height." }),
      table("top", { frame: [0, 0, 200, 120] }),
      SDK.container({
        frame: [0, 200, 400, 300],
        display: "flex",
        flexDirection: "column",
        children: [table("inner", { size: { width: 200, height: 120 } })],
      }),
    ]), { fonts });
    const overflows = result.diagnostics.filter((item) => item.code === "LAYOUT_OVERFLOW");
    expect(overflows.map((item) => item.locator?.nodeId).sort()).toEqual(["inner", "summary", "top"]);
    const summary = overflows.find((item) => item.locator?.nodeId === "summary")!;
    expect(summary.locator).toMatchObject({
      slideId: "page",
      slideNumber: 1,
      sectionId: "main",
      sectionSlideIndex: 0,
      name: "Summary",
      path: "presentation.sections[main].slides[0].children[0]",
    });
    expect(summary.details).toMatchObject({ kind: "text", axis: "y" });
    const inner = overflows.find((item) => item.locator?.nodeId === "inner")!;
    expect(inner.locator?.path).toContain("children[2].children[0]");
  });

  it("reports missing glyphs by character with a formula hint", async () => {
    const result = await compileDeck(deckOf(theme, [
      SDK.text({ frame: [40, 40, 400, 80], text: "sigmoid(u_tᵀ", textStyle: theme.textStyles.body }),
    ]), { fonts });
    const glyph = result.diagnostics.find((item) => item.code === "FONT_MISSING_GLYPH")!;
    expect(glyph.message).toContain('"ᵀ" (U+1D40)');
    expect(glyph.hint).toContain("inlineMath");
    expect(glyph.details?.missing).toEqual([{ char: "ᵀ", codepoint: "U+1D40" }]);
  });

  it("merges same-name theme styles, resolves base order independently, and derives colors", async () => {
    const semantic = SDK.defineTheme({
      id: "semantic",
      colors: { background: "#0b1220", surface: "#111827", text: "#F5F4EC", muted: "#94a3b8", primary: "#ff5500", onPrimary: "#ffffff", border: "#334155" },
      textStyles: {
        child: { base: "parent", fontSize: 22 },
        parent: { fontFamily: "body", color: "text", fontSize: 18 },
        body: { fontSize: 30 },
      },
    });
    const result = await compileDeck(deckOf(semantic, [
      SDK.text({ frame: [0, 0, 300, 80], text: "A", textStyle: semantic.textStyles.child }),
      SDK.text({ frame: [0, 0, 300, 80], text: "B", textStyle: semantic.textStyles.body }),
      SDK.text({ frame: [0, 0, 300, 80], text: "C", textStyle: { color: semantic.colors.accent } }),
      SDK.rect({ frame: [0, 0, 10, 10], style: { fill: semantic.colors.positive } }),
    ]), { fonts });
    expect(result.diagnostics).toEqual([]);
    const nodes = result.scene.pages[0]!.nodes as any[];
    expect(nodes[0].text.paragraphs[0].lines[0].spans[0].fontSize).toBe(22);
    expect(nodes[1].text.paragraphs[0].lines[0].spans[0].fontSize).toBe(30);
    expect(nodes[1].text.paragraphs[0].lines[0].height).toBeGreaterThan(45);
    expect(nodes[2].text.paragraphs[0].lines[0].spans[0].color).toBe("#ff5500");
    expect(nodes[3].fill).toEqual({ kind: "solid", color: "#4ade80" });
  });
});
