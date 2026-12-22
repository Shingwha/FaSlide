import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyMetadata,
  detectModelFormat,
  Model3DError,
  optimizeScene,
  parseModelAsset,
  parseObj,
  parseStl,
  type Scene3D,
} from "@faslide/3d-core";

const fixture = resolve("tests/fixtures/projects/model3d-deck/assets");

function triangle(z = 0): Scene3D["parts"][number]["faces"][number] {
  return {
    points: [{ x: 0, y: 0, z }, { x: 1, y: 0, z }, { x: 1, y: 1, z }],
    normal: { x: 0, y: 0, z: 1 },
    color: [0.2, 0.4, 0.6],
    opacity: 1,
  };
}

describe("3d-core importers and optimization", () => {
  it("parses GLB hierarchy and TRS into stable world-space parts", () => {
    const bytes = new Uint8Array(readFileSync(resolve(fixture, "assembly.glb")));
    const first = parseModelAsset("assembly.glb", bytes);
    const second = parseModelAsset("assembly.glb", bytes);
    expect(first.units).toBe("meter");
    expect(first.parts.map((part) => part.id)).toEqual(["base", "shaft", "head"]);
    expect(first.parts.reduce((sum, part) => sum + part.faces.length, 0)).toBe(96);
    expect(Math.min(...first.parts[2]!.faces.flatMap((face) => face.points.map((point) => point.y)))).toBeGreaterThan(1.5);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it("parses OBJ negative indices, groups, and normals", () => {
    const text = readFileSync(resolve(fixture, "tetra.obj"), "utf8");
    const scene = parseObj(text);
    expect(scene.parts).toHaveLength(1);
    expect(scene.parts[0]).toMatchObject({ id: "tetra", name: "tetra" });
    expect(scene.parts[0]!.faces).toHaveLength(4);
    expect(scene.parts[0]!.faces.every((face) => Math.hypot(face.normal.x, face.normal.y, face.normal.z) > 0)).toBe(true);
  });

  it("parses ASCII STL and rejects unsupported content", () => {
    const bytes = new Uint8Array(readFileSync(resolve(fixture, "triangle.stl")));
    expect(parseStl(bytes).parts[0]!.faces).toHaveLength(1);
    expect(() => detectModelFormat("model.png", bytes)).toThrow(Model3DError);
    expect(() => detectModelFormat("model.glb", new TextEncoder().encode("not a glb"))).toThrow(/GLB header/);
  });

  it("removes degenerate faces and merges coplanar triangle boundaries", () => {
    const square: Scene3D = {
      parts: [{
        id: "square",
        name: "square",
        faces: [
          triangle(),
          { ...triangle(), points: [{ x: 1, y: 0, z: 0 }, { x: 1, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }] },
          { ...triangle(), points: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }] },
        ],
      }],
    };
    const optimized = optimizeScene(square, { mergeCoplanar: true });
    expect(optimized.parts[0]!.faces).toHaveLength(1);
    expect(optimized.parts[0]!.faces[0]!.points).toHaveLength(4);
    expect(optimized.bounds).toEqual({ min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 0 } });
  });

  it("fails closed on face budgets and reports unknown metadata parts", () => {
    const scene = parseObj(readFileSync(resolve(fixture, "tetra.obj"), "utf8"));
    expect(() => optimizeScene(scene, { maxFaces: 3 })).toThrow(/face budget/);
    const result = applyMetadata(scene, { parts: { missing: { label: "Missing" } } });
    expect(result.unknownParts).toEqual(["missing"]);
    expect(result.scene.parts[0]!.id).toBe("tetra");
  });
});
