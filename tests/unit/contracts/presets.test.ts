import { describe, expect, it } from "vitest";
import {
  PRESET_SHAPE_NAMES,
  PRESET_SHAPES,
  booleanPath,
  pickConnectionSite,
  presetRings,
  resolveConnectionSites,
  shapePaths,
} from "@faslide/contracts";

describe("preset data and evaluator", () => {
  it("renders the same native path data for basic presets", () => {
    expect(shapePaths("rect", 100, 50)).toEqual([{ d: "M0,0L100,0L100,50L0,50Z", fill: null, stroke: true }]);
  });

  it("resolves native connection sites in DrawingML order", () => {
    expect(resolveConnectionSites("rect").map((site) => [site.x, site.y])).toEqual([[0.5, 0], [0, 0.5], [0.5, 1], [1, 0.5]]);
    const ellipse = resolveConnectionSites("ellipse");
    expect(ellipse).toHaveLength(8);
    expect(pickConnectionSite(ellipse, "top")?.index).toBe(0);
    expect(pickConnectionSite(ellipse, "left")?.index).toBe(2);
    expect(pickConnectionSite(ellipse, "bottom")?.index).toBe(4);
    expect(pickConnectionSite(ellipse, "right")?.index).toBe(6);
    expect(pickConnectionSite(ellipse, "right", 1)?.index).toBe(1);
    expect(resolveConnectionSites("star5")).toHaveLength(5);
    expect(resolveConnectionSites("upArrow")).toHaveLength(4);
    expect(resolveConnectionSites("chartPlus")).toHaveLength(0);
    const chevron = resolveConnectionSites("chevron");
    expect(pickConnectionSite(chevron, "top")?.index).toBe(0);
    expect(pickConnectionSite(chevron, "left")?.index).toBe(1);
    expect(pickConnectionSite(chevron, "bottom")?.index).toBe(2);
    expect(pickConnectionSite(chevron, "right")?.index).toBe(3);
    for (const name of PRESET_SHAPE_NAMES) {
      expect(Array.isArray(PRESET_SHAPES[name].connectionSites), name).toBe(true);
      expect(PRESET_SHAPES[name].paths.length, name).toBeGreaterThan(0);
    }
  });

  it("flattens preset outlines into rings for boolean operations", () => {
    expect(presetRings("rect", 100, 50)).toEqual([
      [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }],
    ]);
    const result = booleanPath("union", [
      { frame: { x: 0, y: 0, width: 100, height: 100 }, geometry: { kind: "preset", name: "heart" } },
      { frame: { x: 0, y: 0, width: 100, height: 100 }, geometry: { kind: "rect" } },
    ]);
    expect(result.commands.some((command) => command.type === "M")).toBe(true);
    expect(result.frame.width).toBeGreaterThanOrEqual(100);
  });
});
