import { describe, expect, it } from "vitest";
import { gradient, metricCard, presetShape, solid, tableBorder } from "@faslide/sdk";

describe("SDK style helper validation", () => {
  it("accepts public theme tokens and direct #RRGGBB colors, rejecting empty or malformed input", () => {
    expect(solid("#EEF4FB")).toEqual({ kind: "solid", color: "#EEF4FB" });
    expect(solid("primary", 0.5)).toEqual({ kind: "solid", color: "primary", opacity: 0.5 });
    expect(() => solid("")).toThrow(/主题颜色 token/);
    expect(gradient(90, [{ position: 0, color: "primary" }, { position: 1, color: "#ffffff" }])).toEqual({
      kind: "linearGradient",
      angle: 90,
      stops: [{ position: 0, color: "primary" }, { position: 1, color: "#ffffff" }],
    });
    expect(() => gradient(Number.NaN, [{ position: 0, color: "primary" }, { position: 1, color: "surface" }])).toThrow(/angle/);
  });

  it("keeps role-based table border helper values immutable-by-construction", () => {
    const border = tableBorder("border", 2, "dash");
    expect(border).toEqual({ color: "border", width: 2, dash: "dash" });
  });

  it("respects explicit null fill/stroke on preset shapes instead of re-applying defaults", () => {
    const outlinedOnly = presetShape("star", { id: "outline-star", fill: null, stroke: null });
    expect(outlinedOnly.fill).toBeNull();
    expect(outlinedOnly.stroke).toBeNull();
    const defaults = presetShape("star", { id: "default-star" });
    expect(defaults.fill).toEqual({ kind: "solid", color: "surface" });
    expect(defaults.stroke).toMatchObject({ color: "border", width: 1 });
    expect(metricCard({ label: "透明卡片", value: "42", fill: null }).fill).toBeNull();
  });
});
