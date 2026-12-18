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

const theme = SDK.Theme({
  id: "feedback",
  colors: { ...COLORS },
  textStyles: {
    body: { fontFamily: "body", fontSize: 20, color: "text" },
    heading: { fontFamily: "heading", fontSize: 36, color: "text" },
  },
  shapeStyles: {
    panel: { fill: "surface", stroke: { color: "border", width: 1 }, borderRadius: 18, padding: 18 },
  },
});

describe("upstream feedback regressions", () => {
  it("keeps group children in local coordinates when a Container positions the group", async () => {
    const card = (label: string) => SDK.group({
      size: { width: 360, height: 180 },
      children: [
        SDK.roundRect({ box: [0, 0, 360, 180], style: theme.shapeStyles.panel }),
        SDK.text({ box: [24, 24, 312, 60], text: label, style: theme.textStyles.body }),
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
    const boldTheme = SDK.Theme({
      id: "bold",
      colors: { ...COLORS },
      textStyles: {
        heading: { fontFamily: "heading", fontSize: 36, fontWeight: "bold", color: "text" },
      },
    });
    const result = await compileOk(boldTheme, [SDK.text({
      box: [40, 40, 600, 80],
      text: "Bold heading",
      style: boldTheme.textStyles.heading,
    })], { fonts });
    const span = (result.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].lines[0].spans[0];
    expect(span.fontWeight).toBe(700);
    const bytes = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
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
    expect(invalid.diagnostics.find((item) => item.code === "UNKNOWN_OPTION")?.message).toContain("style.stroke");
  });

  it("exports inline line-through as native strike", async () => {
    const result = await compileOk(theme, [SDK.text({
      box: [40, 40, 600, 100],
      text: [SDK.paragraph({
        parts: ["plain text ", SDK.span("strike", { textDecoration: "line-through" })],
        style: theme.textStyles.body,
      })],
    })], { fonts });
    const spans = (result.scene.pages[0]!.nodes[0] as any).text.paragraphs[0].logicalRuns;
    expect(spans[1].strike).toBe(true);
    const bytes = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('strike="sngStrike"');
  });

  it("accepts box for libraryIcon like other builders", async () => {
    const result = await compileOk(theme, [libraryIcon({
      icon: "type",
      box: [104, 220, 80, 80],
      style: { stroke: { color: theme.colors.primary, width: 2 } },
    })], { fonts });
    expect(result.scene.pages[0]!.nodes[0]!.frame).toMatchObject({ x: 104, y: 220, width: 80, height: 80 });
  });

  it("diagnoses negative group-local coordinates", async () => {
    const result = await compileDeck(deckOf(theme, [SDK.group({
      frame: [0, 0, 100, 100],
      children: [SDK.rect({ box: [-1, 0, 10, 10], style: { fill: theme.colors.primary } })],
    })]), { fonts });
    expect(result.diagnostics.map((item) => item.code)).toContain("GROUP_COORDINATE_INVALID");
  });
});
