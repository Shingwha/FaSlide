import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { compileDeck, compileProject } from "@faslide/compiler";
import type { LoadedAsset } from "@faslide/core";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import type { FontRegistry } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";
import fixtureDeck from "../fixtures/projects/model3d-deck/deck";
import fixtureTheme from "../fixtures/projects/model3d-deck/theme";
import { createTestFonts, deckOf } from "../support/compiler";
import { useTinyFontCache } from "../support/font-cache";

const fixtureDir = resolve("tests/fixtures/projects/model3d-deck");
let fonts: FontRegistry;

beforeAll(async () => {
  fonts = await createTestFonts();
});

function modelAsset(file: string, metadata?: unknown): LoadedAsset {
  const bytes = new Uint8Array(readFileSync(resolve(fixtureDir, "assets", file)));
  return {
    id: `./assets/${file}`,
    kind: "model",
    bytes,
    hash: createHash("sha256").update(bytes).digest("hex"),
    ...(file.endsWith(".glb") ? { format: "glb" as const } : {}),
    ...(file.endsWith(".obj") ? { format: "obj" as const } : {}),
    ...(file.endsWith(".stl") ? { format: "stl" as const } : {}),
    ...(metadata !== undefined ? { metadata } : {}),
  };
}

function fixtureAssets(): Map<string, LoadedAsset> {
  const metadata = JSON.parse(readFileSync(resolve(fixtureDir, "assets/assembly.meta.json"), "utf8"));
  return new Map([
    ["./assets/assembly.glb", modelAsset("assembly.glb", metadata)],
    ["./assets/tetra.obj", modelAsset("tetra.obj")],
    ["./assets/triangle.stl", modelAsset("triangle.stl")],
  ]);
}

function shapeCount(value: unknown): number {
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + shapeCount(item), 0);
  if (!value || typeof value !== "object") return 0;
  const node = value as { kind?: string; children?: unknown[] };
  return 1 + (node.kind === "group" ? shapeCount(node.children ?? []) : 0);
}

describe("model3D public API and compiler integration", () => {
  it("builds a serializable node and exposes built-in and custom theme handles", () => {
    const node = SDK.model3D({
      id: "model",
      src: "./assets/assembly.glb",
      box: [10, 20, 300, 200],
      style: { base: fixtureTheme.modelStyles.technical, color: "mono" },
      view: { angle: "iso", explode: 0.5 },
    });
    expect(node).toMatchObject({ kind: "model3D", frame: { left: 10, top: 20, width: 300, height: 200 } });
    expect(JSON.parse(JSON.stringify(node))).toEqual(node);
    expect(fixtureTheme.modelStyles.technical.$path).toBe("modelStyles.technical");
    expect(fixtureTheme.modelStyles.plain.$theme).toBe(fixtureTheme.id);
  });

  it("resolves GLB, OBJ, and STL assets into animated native Scene groups", async () => {
    const result = await compileDeck(fixtureDeck, { fonts, assets: fixtureAssets() });
    expect(result.diagnostics).toEqual([]);
    const nodes = result.scene.pages[0]!.nodes;
    expect(nodes.map((node) => [node.id, node.kind])).toEqual([
      ["assembly", "group"],
      ["tetra", "group"],
      ["triangle", "group"],
    ]);
    expect(nodes.every((node) => node.kind === "group")).toBe(true);
    expect(shapeCount(nodes)).toBeGreaterThan(10);
    expect(result.scene.pages[0]!.motion?.animations).toEqual([
      expect.objectContaining({ target: "assembly", effect: "fadeIn", duration: 600 }),
    ]);
    expect(Object.keys(result.scene.assets.models ?? {})).toEqual([
      "./assets/assembly.glb",
      "./assets/tetra.obj",
      "./assets/triangle.stl",
    ]);
    expect(result.scene.assets.models!["./assets/assembly.glb"]).toMatchObject({ format: "glb" });
    expect(nodes[0]).toMatchObject({ alt: "Exploded three-part mechanical assembly" });
  });

  it("writes deterministic editable Freeform, Line, and Group XML without pictures", async () => {
    const result = await compileDeck(fixtureDeck, { fonts, assets: fixtureAssets() });
    expect(result.diagnostics).toEqual([]);
    const first = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const second = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    expect(Buffer.from(first).equals(Buffer.from(second))).toBe(true);
    const xml = strFromU8(unzipSync(first)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain("<p:grpSp>");
    expect(xml).toContain("<a:custGeom>");
    expect(xml).toContain("<p:cxnSp>");
    expect(xml).not.toContain("<p:pic>");
    expect(xml).toContain('descr="Exploded three-part mechanical assembly"');
  });

  it("loads model files and derived metadata sidecars through compileProject", async () => {
    const restore = useTinyFontCache();
    try {
      const result = await compileProject(fixtureDir);
      expect(result.diagnostics).toEqual([]);
      expect(result.scene.pages[0]!.nodes).toHaveLength(3);
      expect(result.assets.get("./assets/assembly.glb")).toMatchObject({ kind: "model", format: "glb" });
      expect(result.assets.get("./assets/assembly.glb")?.metadata).toMatchObject({ units: "meter" });
    } finally {
      restore();
    }
  });

  it("reports missing assets, invalid content, unknown options, and invalid views", async () => {
    const missing = await compileDeck(deckOf(fixtureTheme, [SDK.model3D({ src: "./missing.glb", box: [0, 0, 100, 100] })]), { fonts });
    expect(missing.diagnostics.map((item) => item.code)).toContain("MODEL_ASSET_MISSING");

    const invalidBytes = new TextEncoder().encode("v 0 0 0\nf 1 2 3\n");
    const invalid = await compileDeck(deckOf(fixtureTheme, [SDK.model3D({ src: "./bad.obj", box: [0, 0, 100, 100] })]), {
      fonts,
      assets: new Map([["./bad.obj", { id: "./bad.obj", kind: "model", bytes: invalidBytes, hash: "bad", format: "obj" }]]),
    });
    expect(invalid.diagnostics.map((item) => item.code)).toContain("MODEL_INVALID_GEOMETRY");

    const unknown = await compileDeck(deckOf(fixtureTheme, [SDK.model3D({ src: "./a.glb", box: [0, 0, 100, 100], typo: true } as any)]), { fonts });
    expect(unknown.diagnostics.map((item) => item.code)).toContain("UNKNOWN_OPTION");

    const badView = await compileDeck(deckOf(fixtureTheme, [SDK.model3D({ src: "./a.glb", box: [0, 0, 100, 100], view: { explode: -1 } })]), { fonts });
    expect(badView.diagnostics.map((item) => item.code)).toContain("MODEL_VIEW_INVALID");
  });

  it("validates same-theme style references and warns about unknown parts", async () => {
    const foreign = SDK.Theme({ id: "foreign" });
    const foreignResult = await compileDeck(deckOf(fixtureTheme, [SDK.model3D({
      src: "./assets/assembly.glb",
      box: [0, 0, 200, 200],
      style: foreign.modelStyles.plain,
    })]), { fonts, assets: fixtureAssets() });
    expect(foreignResult.diagnostics.map((item) => item.code)).toContain("THEME_REFERENCE_FOREIGN");

    const unknownRole = await compileDeck(deckOf(fixtureTheme, [SDK.model3D({
      src: "./assets/assembly.glb",
      box: [0, 0, 200, 200],
      style: { $theme: fixtureTheme.id, $path: "modelStyles.missing" } as any,
    })]), { fonts, assets: fixtureAssets() });
    expect(unknownRole.diagnostics.map((item) => item.code)).toContain("THEME_UNKNOWN_ROLE");

    const unknownPart = await compileDeck(deckOf(fixtureTheme, [SDK.model3D({
      src: "./assets/assembly.glb",
      box: [0, 0, 200, 200],
      view: { parts: ["base", "missing"] },
    })]), { fonts, assets: fixtureAssets() });
    expect(unknownPart.diagnostics).toContainEqual(expect.objectContaining({ code: "MODEL_PART_UNKNOWN", severity: "warning" }));
    expect(unknownPart.diagnostics.some((item) => item.severity === "error")).toBe(false);
  });

  it("enforces Container geometry context for size", async () => {
    const valid = await compileDeck(deckOf(fixtureTheme, [SDK.container({
      frame: [0, 0, 240, 240],
      display: "flex",
      children: [SDK.model3D({ src: "./assets/tetra.obj", size: { width: 200, height: 200 } })],
    })]), { fonts, assets: fixtureAssets() });
    expect(valid.diagnostics).toEqual([]);

    const invalid = await compileDeck(deckOf(fixtureTheme, [SDK.model3D({ src: "./assets/tetra.obj", size: { width: 200, height: 200 } })]), {
      fonts,
      assets: fixtureAssets(),
    });
    expect(invalid.diagnostics.map((item) => item.code)).toContain("DOC_INVALID");
  });
});
