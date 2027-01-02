import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import type { FontRegistry } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";
import { compileDeck } from "@faslide/compiler";
import { COLORS, compileOk, createTestFonts, deckOf } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = SDK.defineTheme({
  id: "creative-features-test", colors: { ...COLORS } });

async function slideXml(children: SDK.AuthorChild): Promise<{ xml: string; nodes: any[] }> {
  const result = await compileOk(theme, children, { fonts });
  const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
  return { xml: strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!), nodes: result.scene.pages[0]!.nodes as any[] };
}

describe("connectors", () => {
  it("resolves node anchors into frame, flips, and native stCxn/endCxn bindings", async () => {
    const { xml, nodes } = await slideXml([
      SDK.roundRect({ id: "a", frame: [40, 100, 160, 80], style: { fill: theme.colors.surface } }),
      SDK.roundRect({ id: "b", frame: [440, 320, 160, 80], style: { fill: theme.colors.surface } }),
      SDK.connector({ id: "elbow", from: { node: "a", side: "right" }, to: { node: "b", side: "left" }, routing: "elbow", endArrow: "triangle", style: { stroke: { color: "#111827", width: 2 } } }),
      SDK.connector({ id: "curved", from: [40, 600], to: [400, 600], routing: "curved" }),
      SDK.connector({ id: "straight", from: { node: "b", side: "top" }, to: [600, 100] }),
      SDK.connector({ id: "elbow-v", from: { node: "a", side: "bottom" }, to: { node: "b", side: "top" }, routing: "elbow" }),
      SDK.ellipse({ id: "oval", frame: [640, 100, 120, 80] }),
      SDK.connector({ id: "to-oval", from: { node: "b", side: "right" }, to: { node: "oval", side: "left" }, routing: "straight" }),
    ]);
    const elbow = nodes.find((node) => node.id === "elbow");
    expect(elbow.frame).toEqual({ x: 200, y: 140, width: 240, height: 220 });
    expect(elbow.geometry).toMatchObject({ kind: "connector", routing: "elbow", axis: "horizontal", bindFrom: { nodeId: "a", site: 3 }, bindTo: { nodeId: "b", site: 1 } });
    const elbowV = nodes.find((node) => node.id === "elbow-v");
    expect(elbowV.geometry).toMatchObject({ kind: "connector", routing: "elbow", axis: "vertical", bindFrom: { nodeId: "a", site: 2 }, bindTo: { nodeId: "b", site: 0 } });
    // Ellipse targets use the 8-site counter-clockwise table: left = 2.
    expect(nodes.find((node) => node.id === "to-oval").geometry).toMatchObject({ bindFrom: { nodeId: "b", site: 3 }, bindTo: { nodeId: "oval", site: 2 } });
    expect(elbow.stroke.endArrow).toBe("triangle");
    const straight = nodes.find((node) => node.id === "straight");
    expect(straight.geometry).toMatchObject({ kind: "connector", routing: "straight", flipV: true, bindFrom: { nodeId: "b", site: 0 } });

    expect(xml).toContain('prst="bentConnector3"');
    expect(xml).toContain('prst="curvedConnector3"');
    expect(xml).toContain('rot="5400000"');
    expect(xml).toContain("<a:stCxn ");
    expect(xml).toContain("<a:endCxn ");
    expect(xml).toContain('<a:tailEnd type="triangle"');
  });

  it("warns and falls back to visual anchors for non-bindable targets and missing nodes error", async () => {
    const result = await compileDeck(deckOf(theme, [
      SDK.path({ id: "blob", frame: [40, 40, 120, 120], viewBox: { width: 10, height: 10 }, commands: [{ type: "M", x: 0, y: 0 }, { type: "L", x: 10, y: 0 }, { type: "L", x: 5, y: 10 }, { type: "Z" }] }),
      SDK.connector({ from: { node: "blob", side: "right" }, to: [400, 100] }),
    ]), { fonts });
    expect(result.diagnostics.map((item) => item.code)).toContain("CONNECTOR_UNBOUND");

    const preset = await compileDeck(deckOf(theme, [
      SDK.presetShape({ id: "star", preset: "star5", frame: [40, 40, 120, 120] }),
      SDK.connector({ id: "star-wire", from: { node: "star", side: "right" }, to: [400, 100] }),
    ]), { fonts });
    expect(preset.diagnostics.map((item) => item.code)).not.toContain("CONNECTOR_UNBOUND");
    expect((preset.scene.pages[0]!.nodes as any[]).find((node) => node.id === "star-wire").geometry.bindFrom).toMatchObject({ nodeId: "star" });

    const missing = await compileDeck(deckOf(theme, [
      SDK.connector({ from: { node: "ghost", side: "right" }, to: [400, 100] }),
    ]), { fonts });
    expect(missing.diagnostics.some((item) => item.code === "CONNECTOR_ANCHOR" && item.severity === "error")).toBe(true);
  });
});

describe("radial gradients, patterns, and glow", () => {
  it("exports native DrawingML radial gradients, preset patterns, and glow effects", async () => {
    const { xml, nodes } = await slideXml([
      SDK.ellipse({
        id: "orb",
        frame: [40, 40, 200, 200],
        style: {
          fill: { kind: "radialGradient", stops: [{ position: 0, color: "#FFFFFF" }, { position: 1, color: "#1F3A93" }], focus: { x: 0.4, y: 0.35 } },
          glow: { color: "#F59E0B", radius: 18, opacity: 0.8 },
        },
      }),
      SDK.rect({
        id: "texture",
        frame: [280, 40, 200, 120],
        style: { fill: { kind: "pattern", pattern: "pct20", foreground: "#1F3A93", background: "#FFFFFF" } },
      }),
    ]);
    const orb = nodes.find((node) => node.id === "orb");
    expect(orb.fill).toMatchObject({ kind: "radialGradient", focus: { x: 0.4, y: 0.35 } });
    expect(orb.glow).toMatchObject({ color: "#f59e0b", radius: 18, opacity: 0.8 });
    expect(nodes.find((node) => node.id === "texture").fill).toEqual({ kind: "pattern", pattern: "pct20", foreground: "#1f3a93", background: "#ffffff" });

    expect(xml).toContain('<a:path path="circle"><a:fillToRect l="40000" t="35000" r="60000" b="65000"/></a:path>');
    expect(xml).toContain('<a:pattFill prst="pct20"><a:fgClr>');
    expect(xml).toContain('<a:glow rad="171450">');
  });
});

describe("boolean shapes", () => {
  it("resolves every operation into an editable path", async () => {
    const { xml, nodes } = await slideXml([
      SDK.booleanOp({ op: "union", id: "union", shapes: [SDK.rect({ frame: [0, 0, 100, 100] }), SDK.ellipse({ frame: [50, 50, 100, 100] })] }),
      SDK.booleanOp({ op: "subtract", id: "cut", shapes: [SDK.rect({ frame: [40, 40, 240, 160] }), SDK.ellipse({ frame: [100, 80, 120, 120] })], style: { fill: "#1F3A93" } }),
      SDK.booleanOp({ op: "intersect", id: "both", shapes: [SDK.presetShape({ preset: "heart", frame: [300, 40, 120, 120] }), SDK.roundRect({ frame: [340, 40, 120, 120], style: { borderRadius: theme.radii.lg } })] }),
      SDK.booleanOp({ op: "combine", id: "xor", shapes: [SDK.rect({ frame: [0, 220, 120, 100] }), SDK.rect({ frame: [60, 260, 120, 100] })] }),
    ]);
    for (const id of ["union", "cut", "both", "xor"]) {
      expect(nodes.find((node) => node.id === id)?.geometry.kind, id).toBe("path");
    }
    expect(nodes.find((node) => node.id === "cut")?.frame).toEqual({ x: 40, y: 40, width: 240, height: 160 });
    expect(xml).toContain("<a:custGeom>");
  });

  it("reports invalid operands as diagnostics", async () => {
    const result = await compileDeck(deckOf(theme, [
      SDK.booleanOp({ op: "union", shapes: [SDK.rect({}), SDK.rect({ frame: [0, 0, 100, 100] })] }),
      SDK.booleanOp({ op: "union", shapes: [SDK.line({ from: [0, 0], to: [100, 100] }), SDK.rect({ frame: [0, 0, 100, 100] })] }),
    ]), { fonts });
    const errors = result.diagnostics.filter((item) => item.severity === "error").map((item) => item.code);
    expect(errors).toContain("VALUE_INVALID");
  });
});
