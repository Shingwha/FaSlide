import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { compileDeck } from "@faslide/compiler";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import type { FontRegistry } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts, deckOf } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = SDK.defineTheme({
  id: "text-model-test",
  colors: { ...COLORS },
  textStyles: {
    body: { fontFamily: "body", fontSize: 32, lineHeight: 1.5, color: "text" },
    tight: { fontFamily: "body", fontSize: 32, lineHeight: 1.0, color: "text" },
  },
});

function textNode(result: Awaited<ReturnType<typeof compileOk>>, id: string): any {
  return (result.scene.pages[0]!.nodes as any[]).find((node) => node.id === id);
}

describe("PowerPoint text model (compiled geometry)", () => {
  it("places middle and bottom anchors with the PowerPoint block height and never clamps overflow", async () => {
    const result = await compileOk(theme, [
      SDK.text({ id: "mid", frame: [0, 0, 300, 220], text: "H", textStyle: theme.textStyles.body, padding: 0, verticalAnchor: "middle" }),
      SDK.text({ id: "bot", frame: [0, 0, 300, 220], text: "H", textStyle: theme.textStyles.body, padding: 0, verticalAnchor: "bottom" }),
    ], { fonts });
    const overflowResult = await compileDeck(deckOf(theme, [
      SDK.text({
        id: "overflow",
        frame: [0, 0, 300, 220],
        text: ["H", "H", "H", "H", "H", "H"],
        textStyle: theme.textStyles.body,
        padding: 0,
        verticalAnchor: "middle",
      }),
    ]), { fonts });
    expect(overflowResult.diagnostics.map((item) => item.code)).toContain("LAYOUT_OVERFLOW");
    const mid = textNode(result, "mid").text;
    const bot = textNode(result, "bot").text;
    const overflow = (overflowResult.scene.pages[0]!.nodes[0] as any).text;
    // fs32, lineHeight 1.5 → L = 48 (36pt); block = 0.75*48 + 0.25*32 = 44.
    // Test font optical center = 0.35em → visual ascent 27.2, descent 4.8.
    expect(mid.paragraphs[0].lines[0].height).toBe(48);
    expect(mid.paragraphs[0].lines[0].baseline).toBe(36);
    expect(mid.contentHeight).toBe(44);
    expect(mid.verticalShift).toBeCloseTo(-2.8, 6);
    expect(mid.paragraphs[0].lines[0].top).toBeCloseTo(85.2, 6);
    expect(bot.verticalShift).toBeCloseTo(3.2, 6);
    expect(bot.paragraphs[0].lines[0].top).toBeCloseTo(179.2, 6);
    // Six lines: block = 5*48 + 36 + 8 = 284 → centred overflow starts above the box.
    expect(overflow.contentHeight).toBe(284);
    expect(overflow.verticalShift).toBeCloseTo(-2.8, 6);
    expect(overflow.paragraphs[0].lines[0].top).toBeCloseTo(-34.8, 6);
  });

  it("quantizes line heights and paragraph spacing, ignoring the first spcBef and last spcAft", async () => {
    const result = await compileOk(theme, [
      SDK.text({
        id: "spaced",
        frame: [0, 0, 400, 300],
        textStyle: theme.textStyles.body,
        padding: 0,
        verticalAnchor: "middle",
        text: [
          SDK.paragraph({ parts: ["H"], spaceBefore: 40, spaceAfter: 10 }),
          SDK.paragraph({ parts: ["H"], spaceBefore: 6, spaceAfter: 50 }),
        ],
      }),
    ], { fonts });
    const body = textNode(result, "spaced").text;
    const p0 = body.paragraphs[0];
    const p1 = body.paragraphs[1];
    // 40px = 30pt exact; 10px = 7.5pt → 8pt (10.667px); 6px = 4.5pt → 5pt (6.667px); 50px = 37.5pt → 38pt
    expect(p0.spaceBefore).toBe(40);
    expect(p0.spaceAfter).toBeCloseTo(4 / 3 * 8, 6);
    expect(p1.spaceBefore).toBeCloseTo(4 / 3 * 5, 6);
    expect(p1.spaceAfter).toBeCloseTo(4 / 3 * 38, 6);
    // block = 48 + (10.667 + 6.667) + 48 - 12 + 8 = 109.333
    const block = 48 + 4 / 3 * 13 + 44;
    expect(body.contentHeight).toBeCloseTo(block, 6);
    expect(body.verticalShift).toBeCloseTo(-2.8, 6);
    expect(p0.lines[0].top).toBeCloseTo((300 - block) / 2 - 2.8, 6);
    expect(p1.lines[0].top).toBeCloseTo((300 - block) / 2 - 2.8 + 48 + 4 / 3 * 13, 6);
  });

  it("mirrors the optical shift into OOXML insets and table-cell margins", async () => {
    const result = await compileOk(theme, [
      SDK.roundRect({
        id: "badge",
        frame: [0, 0, 120, 120],
        style: { fill: COLORS.primary },
        textFrame: { text: "H", textStyle: theme.textStyles.tight, padding: 8, textAlign: "center", verticalAnchor: "middle" },
      }),
      SDK.table({
        id: "grid",
        frame: [200, 0, 200, 80],
        columns: [200],
        rows: [[SDK.cell({ text: "H", textStyle: theme.textStyles.tight, padding: 6, verticalAnchor: "middle" })]],
      }),
    ], { fonts });
    const badge = textNode(result, "badge").text;
    const cell = (result.scene.pages[0]!.nodes as any[]).find((node) => node.id === "grid").cells[0].text;
    expect(badge.verticalShift).toBeCloseTo(3.2, 6);
    expect(cell.verticalShift).toBeCloseTo(3.2, 6);
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    // 8px + 3.2px = 11.2px; 8px - 3.2px = 4.8px; horizontal insets stay 8px.
    expect(xml).toMatch(/<a:bodyPr[^>]*lIns="76200" tIns="106680" rIns="76200" bIns="45720" anchor="ctr"/);
    // 6px + 3.2px = 9.2px; 6px - 3.2px = 2.8px; horizontal margins stay 6px.
    expect(xml).toMatch(/<a:tcPr marL="57150" marR="57150" marT="87630" marB="26670" anchor="ctr"/);
  });

  it("matches PowerPoint horizontal shaping, whitespace, list markers and exact-width wrapping", async () => {
    const result = await compileOk(theme, [
      SDK.text({
        id: "tracked",
        frame: [0, 0, 300, 80],
        text: SDK.paragraph({ parts: [SDK.span("CENTER", { letterSpacing: 8 })] }),
        textStyle: theme.textStyles.tight,
        padding: 0,
        textAlign: "center",
      }),
      SDK.text({ id: "lead", frame: [0, 80, 100, 60], text: "  H", textStyle: theme.textStyles.tight, padding: 0, textAlign: "center" }),
      SDK.text({
        id: "list",
        frame: [0, 140, 200, 60],
        text: SDK.paragraph({ parts: ["H"], list: { type: "bullet" } }),
        textStyle: theme.textStyles.tight,
        padding: 0,
        textAlign: "center",
      }),
      SDK.text({ id: "fit", frame: [0, 200, 136, 60], text: "oooo oooo", textStyle: theme.textStyles.tight, padding: 0 }),
      SDK.text({ id: "wrap", frame: [0, 260, 135, 80], text: "oooo oooo", textStyle: theme.textStyles.tight, padding: 0 }),
    ], { fonts });
    // Tiny font glyphs are 16px wide and spaces 8px at 32px; tracking 8 adds 6×8 and shifts center by 4.
    const tracked = textNode(result, "tracked").text;
    expect(tracked.horizontalShift).toBeCloseTo(4, 6);
    expect(tracked.paragraphs[0].lines[0].x).toBeCloseTo(82, 6);
    expect(tracked.paragraphs[0].lines[0].spans[0].kerning).toBe(false);
    const lead = textNode(result, "lead").text;
    expect(lead.paragraphs[0].lines[0]).toMatchObject({ x: 34, width: 32 });
    expect(lead.paragraphs[0].lines[0].spans[0].text).toBe("  H");
    const list = textNode(result, "list").text;
    expect(list.paragraphs[0].lines[0].x).toBe(116);
    expect(list.paragraphs[0].marker.x).toBe(68);
    expect(textNode(result, "fit").text.paragraphs[0].lines).toHaveLength(1);
    expect(textNode(result, "wrap").text.paragraphs[0].lines).toHaveLength(2);
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    // Tracking shift mirrors through lIns/rIns; PowerPoint kerning is explicitly off for GPOS-only fonts.
    expect(xml).toMatch(/<a:bodyPr[^>]*lIns="38100" tIns="0" rIns="-38100" bIns="0" anchor="t"/);
    expect(xml).toContain('kern="0"');
  });

  it("resolves list markers and applies the native hanging indent to every line", async () => {
    const result = await compileOk(theme, [
      SDK.text({
        id: "list",
        frame: [60, 40, 400, 300],
        textStyle: { fontSize: 24, lineHeight: 1.4 },
        padding: 12,
        text: [
          SDK.paragraph({ parts: ["one"], list: { type: "bullet" } }),
          SDK.paragraph({ parts: ["two"], list: { type: "bullet", level: 1 } }),
          SDK.paragraph({ parts: ["first"], list: { type: "number", start: 3 } }),
          SDK.paragraph({ parts: ["second"], list: { type: "number" } }),
        ],
      }),
    ], { fonts });
    const paragraphs = textNode(result, "list").text.paragraphs;
    // hanging = 24 * 1.5 = 36; text x = inset.left + hanging*(level+1); marker x = inset.left + hanging*level
    expect(paragraphs[0].lines[0].x).toBe(12 + 36);
    expect(paragraphs[0].marker).toMatchObject({ text: "•", x: 12, fontSize: 24 });
    expect(paragraphs[0].marker.baseline).toBeCloseTo(paragraphs[0].lines[0].top + paragraphs[0].lines[0].baseline, 6);
    expect(paragraphs[1].lines[0].x).toBe(12 + 72);
    expect(paragraphs[1].marker).toMatchObject({ text: "◦", x: 12 + 36 });
    expect(paragraphs[2].marker).toMatchObject({ text: "3.", x: 12 });
    expect(paragraphs[3].marker).toMatchObject({ text: "4.", x: 12 });
    expect(JSON.stringify(result.scene)).not.toContain("• ");
  });

  it("offsets shape text into the native preset text rectangle", async () => {
    const result = await compileOk(theme, [
      SDK.ellipse({ id: "ellipse", frame: [100, 100, 200, 100], style: { fill: COLORS.primary }, textFrame: { text: "H", textStyle: theme.textStyles.tight, padding: 0 } }),
      SDK.presetShape({ id: "hexagon", preset: "hexagon", frame: [100, 300, 200, 100], style: { fill: COLORS.primary }, textFrame: { text: "H", textStyle: theme.textStyles.tight, padding: 0 } }),
    ], { fonts });
    const ellipseLine = textNode(result, "ellipse").text.paragraphs[0].lines[0];
    // ellipse text rect at 200x100: left 29.29, top 14.64
    expect(ellipseLine.x).toBeCloseTo(29.29, 2);
    expect(ellipseLine.top).toBeCloseTo(14.64, 2);
    const hexLine = textNode(result, "hexagon").text.paragraphs[0].lines[0];
    // hexagon text rect at 200x100: left 25, top 12.5
    expect(hexLine.x).toBeCloseTo(25, 2);
    expect(hexLine.top).toBeCloseTo(12.5, 2);
  });

  it("writes quantized lnSpc/spcBef/spcAft and the role font size for empty paragraphs", async () => {
    const result = await compileOk(theme, [
      SDK.text({
        id: "mixed",
        frame: [0, 0, 400, 300],
        textStyle: theme.textStyles.body,
        padding: 0,
        text: [
          SDK.paragraph({ parts: ["H"], spaceAfter: 10 }),
          SDK.paragraph({ parts: [""] }),
        ],
      }),
    ], { fonts });
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    // 48px = 36pt → spcPts 3600; 10px = 7.5pt → 8pt → 800
    expect(xml).toContain('<a:lnSpc><a:spcPts val="3600"/></a:lnSpc>');
    expect(xml).toContain('<a:spcAft><a:spcPts val="800"/></a:spcAft>');
    // Empty paragraph endParaRPr carries the role font size (32px = 24pt → 2400), not the line height.
    expect(xml).toMatch(/<a:endParaRPr[^>]*sz="2400"[^>]*>/);
  });

  it("measures authored newlines inside paragraph parts as hard line breaks", async () => {
    const result = await compileOk(theme, [
      SDK.text({
        id: "newlines",
        frame: [0, 0, 400, 300],
        textStyle: theme.textStyles.body,
        padding: 0,
        text: [
          SDK.paragraph({ parts: ["First line\nSecond line"], spaceAfter: 10 }),
          SDK.paragraph({ parts: ["After"] }),
        ],
      }),
    ], { fonts });
    const paragraphs = textNode(result, "newlines").text.paragraphs;
    const lines = paragraphs[0].lines;
    expect(lines.map((line: any) => line.spans.map((span: any) => span.text).join(""))).toEqual(["First line", "Second line"]);
    expect(lines[1].top - lines[0].top).toBe(48);
    expect(paragraphs[1].lines[0].top).toBeGreaterThanOrEqual(lines[1].top + 48);
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain("First line");
    expect(xml).toContain("<a:br/>");
  });
});
