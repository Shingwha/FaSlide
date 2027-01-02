import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { compileDeck } from "@faslide/compiler";
import { evaluatePreset, PRESET_SHAPE_NAMES, PRESET_SHAPES, resolvePresetAdjustments } from "@faslide/contracts";

import { strFromU8, unzipSync } from "@faslide/core/zip";
import type { FontRegistry } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts, deckOf } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = SDK.defineTheme({
  id: "native-shapes-test", colors: { ...COLORS } });
const CONNECTORS = [
  "line", "straightConnector1",
  "bentConnector2", "bentConnector3", "bentConnector4", "bentConnector5",
  "curvedConnector2", "curvedConnector3", "curvedConnector4", "curvedConnector5",
];

describe("native preset shape contract", () => {
  it("exposes exactly 177 official non-connector presets with valid metadata", () => {
    expect(PRESET_SHAPE_NAMES).toHaveLength(177);
    expect(new Set(PRESET_SHAPE_NAMES).size).toBe(177);
    for (const name of CONNECTORS) expect(PRESET_SHAPE_NAMES).not.toContain(name);
    for (const name of PRESET_SHAPE_NAMES) {
      const def = PRESET_SHAPES[name];
      expect(def.label, name).toBeTruthy();
      expect(def.category, name).toBeTruthy();
      expect(Array.isArray(def.adjustmentNames), name).toBe(true);
      expect(Object.keys(def.adjustmentDefaults), name).toEqual(def.adjustmentNames);
      expect(Array.isArray(def.guides), name).toBe(true);
      expect(Object.values(def.textRectFormula).every((value) => typeof value === "string"), name).toBe(true);
      const textRect = evaluatePreset(name, { width: 100000, height: 100000 }).textRect;
      for (const value of Object.values(textRect)) expect(Number.isFinite(value), name).toBe(true);
      expect(textRect.right, name).toBeGreaterThanOrEqual(textRect.left);
      expect(textRect.bottom, name).toBeGreaterThanOrEqual(textRect.top);
    }
  });

  it("constructs preset geometry directly and exports prstGeom while path stays custGeom", async () => {
    const raw = SDK.presetShape({ preset: "hexagon", frame: [20, 20, 200, 120] });
    expect(raw.geometry).toEqual({ kind: "preset", name: "hexagon" });
    expect(SDK.presetShape({ preset: "hexagon" }).frame).toBeUndefined();

    const result = await compileOk(theme, [
      SDK.presetShape({
        id: "callout", preset: "wedgeRectCallout", frame: [20, 20, 280, 150],
        textFrame: { text: "Callout", padding: 16, textAlign: "center", verticalAnchor: "middle" },
      }),
      SDK.presetShape({
        id: "hexagon", preset: "hexagon", frame: [320, 20, 220, 150],
        textFrame: { text: "Hexagon", padding: 16, textAlign: "center", verticalAnchor: "middle" },
      }),
      SDK.presetShape({
        id: "star", preset: "star4", frame: [580, 20, 200, 200],
        textFrame: { text: "S", padding: 0, textStyle: { fontSize: 18 }, textAlign: "center", verticalAnchor: "middle" },
      }),
      SDK.presetShape({
        id: "decision", preset: "flowChartDecision", frame: [820, 20, 220, 180],
        textFrame: { text: "Decision", padding: 18, textAlign: "center", verticalAnchor: "middle" },
      }),
      SDK.path({
        id: "custom", frame: [20, 240, 240, 140], viewBox: { width: 100, height: 100 },
        commands: [{ type: "M", x: 10, y: 10 }, { type: "L", x: 90, y: 10 }, { type: "L", x: 50, y: 90 }, { type: "Z" }],
        style: { fill: theme.colors.primary },
      }),
    ], { fonts });

    const nodes = result.scene.pages[0]!.nodes as any[];
    for (const id of ["callout", "hexagon", "star", "decision"]) {
      expect(nodes.find((node) => node.id === id).geometry.kind).toBe("preset");
    }
    expect(nodes.find((node) => node.id === "custom").geometry.kind).toBe("path");

    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('prst="wedgeRectCallout"');
    expect(xml).toContain('prst="hexagon"');
    expect(xml).toContain('prst="star4"');
    expect(xml).toContain('prst="flowChartDecision"');
    expect(xml.match(/<a:custGeom>/g)).toHaveLength(1);
  });

  it("exports every built-in preset as a native prstGeom", async () => {
    const children = PRESET_SHAPE_NAMES.map((name, index) => SDK.presetShape({
      preset: name,
      frame: [16 + (index % 13) * 96, 16 + Math.floor(index / 13) * 48, 80, 36],
      style: { fill: theme.colors.primary },
    }));
    const result = await compileOk(theme, children, { fonts });
    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    const exported = new Set([...xml.matchAll(/<a:prstGeom prst="([^"]+)"/g)].map((match) => match[1]));
    expect(exported).toEqual(new Set(PRESET_SHAPE_NAMES));
    expect(xml).not.toContain("<a:custGeom>");
  });

  it("uses the native text rectangle for overflow diagnostics", async () => {
    const ok = await compileOk(theme, [SDK.presetShape({
      preset: "star4", frame: [100, 100, 200, 200],
      textFrame: { text: "S", padding: 0, textStyle: { fontSize: 24, lineHeight: 1.2 }, textAlign: "center", verticalAnchor: "middle" },
    })], { fonts });
    expect(ok.diagnostics).toEqual([]);

    const overflow = await compileDeck(deckOf(theme, [SDK.presetShape({
      preset: "star4", frame: [100, 100, 100, 100],
      textFrame: { text: "S", padding: 0, textStyle: { fontSize: 24, lineHeight: 1.2 }, textAlign: "center", verticalAnchor: "middle" },
    })]), { fonts });
    expect(overflow.diagnostics.map((item) => item.code)).toContain("LAYOUT_OVERFLOW");
    expect(overflow.diagnostics.find((item) => item.code === "LAYOUT_OVERFLOW")).toMatchObject({ severity: "warning" });
    expect(overflow.diagnostics.find((item) => item.code === "LAYOUT_OVERFLOW")?.message).toContain("available 17.7px");
  });

  it("rejects legacy aliases and connector presets", async () => {
    expect(() => SDK.presetShape({ preset: "flowDecision" as any })).toThrow(/Unknown preset shape/);
    const result = await compileDeck(deckOf(theme, [SDK.shape({
      geometry: { kind: "preset", name: "flowDecision" as any }, frame: [20, 20, 200, 120],
    })]), { fonts });
    expect(result.diagnostics.map((item) => item.code)).toContain("VALUE_INVALID");
  });

  it("supports typed adjustment names and exports explicit native guides", async () => {
    const typecheck = () => {
      SDK.presetShape({ preset: "wedgeRectCallout", adjustments: { adj1: -20833, adj2: 62500 } });
      // @ts-expect-error wedgeRectCallout has no adj3 adjustment.
      SDK.presetShape({ preset: "wedgeRectCallout", adjustments: { adj3: 1 } });
    };
    void typecheck;

    const result = await compileOk(theme, [SDK.presetShape({
      id: "adjusted",
      preset: "wedgeRectCallout",
      frame: [40, 40, 320, 180],
      adjustments: { adj2: 50000 },
      style: { fill: theme.colors.primary },
    })], { fonts });
    const node = result.scene.pages[0]!.nodes[0] as any;
    expect(node.geometry).toEqual({ kind: "preset", name: "wedgeRectCallout", adjustments: { adj1: -20833, adj2: 50000 } });

    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('<a:prstGeom prst="wedgeRectCallout"><a:avLst><a:gd name="adj1" fmla="val -20833"/><a:gd name="adj2" fmla="val 50000"/></a:avLst></a:prstGeom>');
  });

  it("exports complete native guides when only part of a multi-guide preset is authored", async () => {
    const result = await compileOk(theme, [SDK.presetShape({
      id: "star",
      preset: "star5",
      frame: [40, 40, 240, 200],
      adjustments: { adj: 19098 },
      style: { fill: theme.colors.primary },
    })], { fonts });
    const node = result.scene.pages[0]!.nodes[0] as any;
    expect(node.geometry).toEqual({
      kind: "preset",
      name: "star5",
      adjustments: { adj: 19098, hf: 105146, vf: 110557 },
    });

    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain(
      '<a:prstGeom prst="star5"><a:avLst>' +
      '<a:gd name="adj" fmla="val 19098"/>' +
      '<a:gd name="hf" fmla="val 105146"/>' +
      '<a:gd name="vf" fmla="val 110557"/>' +
      '</a:avLst></a:prstGeom>',
    );
  });

  it("keeps the native default avLst empty when no adjustments are authored", async () => {
    const result = await compileOk(theme, [SDK.presetShape({
      id: "plain",
      preset: "star5",
      frame: [40, 40, 240, 200],
      style: { fill: theme.colors.primary },
    })], { fonts });
    const node = result.scene.pages[0]!.nodes[0] as any;
    expect(node.geometry).toEqual({ kind: "preset", name: "star5" });

    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('<a:prstGeom prst="star5"><a:avLst/></a:prstGeom>');
  });

  it("defensively completes partial preset adjustments passed directly to the writer", async () => {
    const result = await compileOk(theme, [SDK.presetShape({
      id: "callout",
      preset: "wedgeRectCallout",
      frame: [40, 40, 320, 180],
      style: { fill: theme.colors.primary },
    })], { fonts });
    const node = result.scene.pages[0]!.nodes[0] as any;
    node.geometry = { kind: "preset", name: "wedgeRectCallout", adjustments: { adj2: 50000 } };

    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('<a:prstGeom prst="wedgeRectCallout"><a:avLst><a:gd name="adj1" fmla="val -20833"/><a:gd name="adj2" fmla="val 50000"/></a:avLst></a:prstGeom>');
  });

  it("resolves partial adjustments into the complete canonical guide set for every preset", () => {
    for (const name of PRESET_SHAPE_NAMES) {
      const def = PRESET_SHAPES[name];
      if (def.adjustmentNames.length === 0) {
        expect(resolvePresetAdjustments(name), name).toBeUndefined();
        expect(resolvePresetAdjustments(name, {}), name).toBeUndefined();
        continue;
      }
      const first = def.adjustmentNames[0]!;
      const resolved = resolvePresetAdjustments(name, { [first]: def.adjustmentDefaults[first]! + 1 });
      expect(resolved, name).toBeDefined();
      expect(Object.keys(resolved!), name).toEqual(def.adjustmentNames);
      expect(resolved![first], name).toBe(def.adjustmentDefaults[first]! + 1);
      for (const key of def.adjustmentNames.slice(1)) {
        expect(resolved![key], name).toBe(def.adjustmentDefaults[key]);
      }
    }
  });

  it("rounds fractional adjustments and normalizes negative zero", () => {
    expect(resolvePresetAdjustments("roundRect", { adj: 16666.6 })).toEqual({ adj: 16667 });
    expect(resolvePresetAdjustments("roundRect", { adj: -0.2 })).toEqual({ adj: 0 });
  });

  it("validates adjustment names and finite values", async () => {
    for (const [adjustments, code] of [
      [{ adj3: 1 }, "DOC_INVALID"],
      [{ adj1: Number.NaN }, "VALUE_INVALID"],
      [{ adj1: Number.POSITIVE_INFINITY }, "VALUE_INVALID"],
    ] as const) {
      const result = await compileDeck(deckOf(theme, [SDK.shape({
        geometry: { kind: "preset", name: "wedgeRectCallout", adjustments },
        frame: [20, 20, 240, 140],
      })]), { fonts });
      expect(result.diagnostics.map((item) => item.code)).toContain(code);
    }
  });

  it("recomputes the native text rectangle from effective adjustments", () => {
    const base = evaluatePreset("arc", { width: 100000, height: 100000 }).textRect;
    const adjusted = evaluatePreset("arc", { width: 100000, height: 100000, adjustments: { adj1: 16210000 } }).textRect;
    expect(adjusted).not.toEqual(base);
    expect(adjusted.left).toBeGreaterThan(base.left);
  });
});
