import { describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";

describe("boolean authoring helper", () => {
  const a = SDK.rect({ frame: [0, 0, 200, 100] });
  const b = SDK.rect({ frame: [100, 50, 200, 100] });

  it("unions and intersects rectangles into one editable path shape", () => {
    const union = SDK.boolean({ op: "union", shapes: [a, b], style: { fill: "#111827" } });
    expect(union.kind).toBe("shape");
    expect(union.frame).toEqual({ left: 0, top: 0, width: 300, height: 150 });
    expect(union.geometry.kind).toBe("path");
    if (union.geometry.kind !== "path") return;
    expect(union.geometry.viewBox).toEqual({ width: 300, height: 150 });
    expect(union.geometry.commands.filter((command) => command.type === "Z")).toHaveLength(1);
    expect(union.geometry.commands.filter((command) => command.type === "M")).toHaveLength(1);

    const intersection = SDK.boolean({ op: "intersect", shapes: [a, b] });
    expect(intersection.frame).toEqual({ left: 100, top: 50, width: 100, height: 50 });
  });

  it("subtracts an ellipse from a rectangle and supports curves and XOR", () => {
    const frame = SDK.rect({ frame: [0, 0, 200, 200] });
    const hole = SDK.ellipse({ frame: [50, 50, 100, 100] });
    const ring = SDK.boolean({ op: "subtract", shapes: [frame, hole] });
    expect(ring.frame).toEqual({ left: 0, top: 0, width: 200, height: 200 });
    if (ring.geometry.kind !== "path") return;
    const rings = ring.geometry.commands.filter((command) => command.type === "M");
    expect(rings).toHaveLength(2);

    const xor = SDK.boolean({ op: "combine", shapes: [a, b] });
    expect(xor.frame).toEqual({ left: 0, top: 0, width: 300, height: 150 });
    expect(() => SDK.boolean({ op: "union", shapes: [a] })).toThrow(/at least two shapes/);
    expect(() => SDK.boolean({ op: "union", shapes: [SDK.rect({}), b] })).toThrow(/explicit frame/);
    expect(() => SDK.boolean({ op: "union", shapes: [SDK.line({ from: [0, 0], to: [100, 100] }), b] })).toThrow(/supports rect/);
  });

  it("accepts preset shapes by flattening their native outline", () => {
    const heart = SDK.presetShape({ name: "heart", frame: [50, 50, 100, 100] });
    const box = SDK.rect({ frame: [0, 0, 100, 100] });
    const result = SDK.boolean({ op: "union", shapes: [heart, box] });
    expect(result.geometry.kind).toBe("path");
    if (result.geometry.kind !== "path") return;
    expect(result.geometry.commands.some((command) => command.type === "M")).toBe(true);
    expect(result.frame!.width).toBeGreaterThan(0);
  });
});
