import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseObj, type Scene3D } from "@faslide/3d-core";
import { MODEL3D_ANGLES, resolveModel3DStyle, resolveModel3DView, vectorizeModel3D } from "@faslide/3d-vector";
import type { Group } from "@faslide/sdk";

const scene = parseObj(readFileSync(resolve("tests/fixtures/projects/model3d-deck/assets/tetra.obj"), "utf8"));

function flatten(value: unknown): Group[] {
  if (Array.isArray(value)) return value.flatMap(flatten);
  if (!value || typeof value !== "object" || (value as { kind?: string }).kind !== "group") return [];
  const group = value as Group;
  return [group, ...flatten(group.children)];
}

function countShapes(value: unknown): number {
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + countShapes(item), 0);
  if (!value || typeof value !== "object") return 0;
  const node = value as { kind?: string; children?: unknown };
  return (node.kind === "shape" ? 1 : 0) + (node.children ? countShapes(node.children) : 0);
}

describe("3d-vector style, view, and rendering", () => {
  it("documents deterministic angle presets and validates custom views", () => {
    expect(MODEL3D_ANGLES.iso).toEqual({ yaw: -0.55, pitch: 0.32, roll: 0 });
    expect(MODEL3D_ANGLES.top).toEqual({ yaw: 0, pitch: 1.5708, roll: 0 });
    expect(resolveModel3DView({ angle: "side" }).angle).toEqual(MODEL3D_ANGLES.side);
    expect(resolveModel3DView({ angle: { yaw: 1, pitch: 2 }, projection: "perspective" })).toMatchObject({
      angle: { yaw: 1, pitch: 2, roll: 0 },
      projection: "perspective",
      explode: 0,
    });
    expect(() => resolveModel3DView({ explode: -1 })).toThrow(/non-negative/);
  });

  it("expands presets and deep-merges advanced shadow and edge settings", () => {
    const style = resolveModel3DStyle({
      color: "theme",
      surface: "solid",
      edges: "feature",
      lighting: "studio",
      shadow: "soft",
      atmosphere: "none",
      advanced: { edges: { hiddenLines: true }, shadow: { ground: { opacity: 0.2 } } },
    });
    expect(style.edges).toMatchObject({ mode: "feature", hiddenLines: true, width: 0.8 });
    expect(style.shadow).toMatchObject({ preset: "soft", opacity: 0.06, layers: 3 });
    expect(style.shadow.ground).toEqual({ enabled: false, opacity: 0.2, layers: 0, scale: 1 });
    expect(style.color).toEqual({ mode: "theme", palette: ["#2563eb", "#0d9488", "#7c3aed", "#d97706", "#e11d48"] });
  });

  it("renders deterministic native authoring groups with finite geometry", () => {
    const options = {
      id: "model",
      scene,
      box: { width: 320, height: 240 },
      view: resolveModel3DView({ angle: "iso", explode: 0.5 }),
      style: resolveModel3DStyle({ edges: "all", lighting: "studio" }),
    };
    const first = vectorizeModel3D(options);
    const second = vectorizeModel3D(options);
    expect(first).toMatchObject({ kind: "group", id: "model", frame: { left: 0, top: 0, width: 320, height: 240 } });
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(JSON.stringify(first)).not.toContain("null");
    const ids = flatten(first).map((group) => group.id);
    expect(ids).toContain("model:part:tetra");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("culls fully occluded opaque faces but keeps them for x-ray", () => {
    const overlapping: Scene3D = {
      parts: [{
        id: "overlap",
        name: "overlap",
        faces: [
          { points: [{ x: -1, y: -1, z: 0 }, { x: 1, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }], normal: { x: 0, y: 0, z: 1 }, color: [0.2, 0.4, 0.8], opacity: 1 },
          { points: [{ x: -1, y: -1, z: 1 }, { x: 1, y: -1, z: 1 }, { x: 0, y: 1, z: 1 }], normal: { x: 0, y: 0, z: 1 }, color: [0.8, 0.2, 0.2], opacity: 1 },
        ],
      }],
    };
    const view = resolveModel3DView({ angle: "front" });
    const solid = vectorizeModel3D({ id: "solid", scene: overlapping, box: { width: 320, height: 240 }, view, style: resolveModel3DStyle({ color: "source", edges: "none", shadow: "none" }) });
    const xray = vectorizeModel3D({ id: "xray", scene: overlapping, box: { width: 320, height: 240 }, view, style: resolveModel3DStyle({ color: "mono", surface: "xray", edges: "none", shadow: "none" }) });
    expect(countShapes(solid)).toBe(1);
    expect(countShapes(xray)).toBe(2);
  });

  it("changes projection geometry without changing the layout box", () => {
    const ortho = vectorizeModel3D({ id: "m", scene, box: { width: 320, height: 240 }, view: resolveModel3DView({ angle: "iso" }) });
    const perspective = vectorizeModel3D({ id: "m", scene, box: { width: 320, height: 240 }, view: resolveModel3DView({ angle: "iso", projection: "perspective" }) });
    expect(ortho.frame).toEqual(perspective.frame);
    expect(JSON.stringify(ortho.children)).not.toBe(JSON.stringify(perspective.children));
  });
});
