import { describe, expect, it } from "vitest";
import { gradient, metricCard, presetShape, solid, tableBorder } from "@faslide/sdk";

describe("SDK style helper validation", () => {
  it("rejects literal hex colors early with actionable messages", () => {
    expect(() => solid("#EEF4FB")).toThrow(/主题语义颜色角色/);
    expect(() => gradient(90, [{ position: 0, color: "accent.base" }, { position: 1, color: "#ffffff" }])).toThrow(/主题语义颜色角色/);
    expect(() => gradient(Number.NaN, [{ position: 0, color: "accent.base" }, { position: 1, color: "surface.raised" }])).toThrow(/angle/);
    expect(solid("accent.base", 0.5)).toEqual({ kind: "solid", color: "accent.base", opacity: 0.5 });
  });

  it("keeps role-based table border helper values immutable-by-construction", () => {
    const border = tableBorder("border.strong", 2, "dash");
    expect(border).toEqual({ color: "border.strong", width: 2, dash: "dash" });
  });

  it("respects explicit null fill/stroke on preset shapes instead of re-applying defaults", () => {
    const outlinedOnly = presetShape("star", { id: "outline-star", fill: null, stroke: null });
    expect(outlinedOnly.fill).toBeNull();
    expect(outlinedOnly.stroke).toBeNull();
    const defaults = presetShape("star", { id: "default-star" });
    expect(defaults.fill).toEqual({ kind: "solid", color: "accent.soft" });
    expect(defaults.stroke).toMatchObject({ color: "border.subtle", width: 1 });
    expect(metricCard({ label: "透明卡片", value: "42", fill: null }).fill).toBeNull();
  });
});
