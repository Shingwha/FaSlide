import { describe, expect, it } from "vitest";
import { booleanPath, evaluatePreset, pickConnectionSite } from "@faslide/contracts";

describe("preset evaluation", () => {
  it("evaluates paths, text rect, and sites at the real frame size", () => {
    const rect = evaluatePreset("rect", { width: 100, height: 50 });
    expect(rect.paths).toHaveLength(1);
    expect(rect.paths[0]).toMatchObject({ role: "main", stroke: true });
    expect(rect.paths[0]!.commands[0]).toEqual({ type: "M", x: 0, y: 0 });
    expect(rect.textRect).toEqual({ left: 0, top: 0, right: 100, bottom: 50 });

    // Guides based on min/max(w, h) follow the frame proportions.
    const chevron = evaluatePreset("chevron", { width: 184, height: 88 });
    expect(chevron.connectionSites[0]!.x).toBeCloseTo(70 / 184, 6);
    expect(chevron.connectionSites[1]!.x).toBeCloseTo(44 / 184, 6);
    expect(chevron.textRect).toEqual({ left: 44, top: 0, right: 140, bottom: 88 });
    expect(evaluatePreset("upArrow", { width: 100, height: 200 }).connectionSites[1]!.y).toBeCloseTo(0.75, 6);
  });

  it("classifies main, shade, and detail paths", () => {
    const cube = evaluatePreset("cube", { width: 200, height: 120 });
    expect(cube.paths.map((path) => path.role)).toEqual(["main", "shade", "shade", "detail"]);
    expect(cube.paths[1]!.shade).toBe("darkenLess");
    expect(cube.paths[3]!.stroke).toBe(true);
  });

  it("picks connection sites by native angle, then position", () => {
    const ellipse = evaluatePreset("ellipse", { width: 200, height: 120 }).connectionSites;
    expect((["top", "left", "bottom", "right"] as const).map((side) => pickConnectionSite(ellipse, side)?.index)).toEqual([0, 2, 4, 6]);
    const chevron = evaluatePreset("chevron", { width: 184, height: 88 }).connectionSites;
    expect(pickConnectionSite(chevron, "left")?.index).toBe(1);
    const bent = evaluatePreset("bentArrow", { width: 200, height: 120 }).connectionSites;
    expect(pickConnectionSite(bent, "right")?.index).toBe(3);
  });

  it("uses non-zero winding for boolean operands", () => {
    const result = booleanPath("intersect", [
      {
        frame: { x: 0, y: 0, width: 100, height: 100 },
        geometry: {
          kind: "path",
          viewBox: { width: 100, height: 100 },
          commands: [
            { type: "M", x: 10, y: 10 }, { type: "L", x: 60, y: 10 }, { type: "L", x: 60, y: 60 }, { type: "L", x: 10, y: 60 }, { type: "Z" },
            { type: "M", x: 40, y: 40 }, { type: "L", x: 90, y: 40 }, { type: "L", x: 90, y: 90 }, { type: "L", x: 40, y: 90 }, { type: "Z" },
          ],
        },
      },
      { frame: { x: 0, y: 0, width: 100, height: 100 }, geometry: { kind: "rect" } },
    ]);
    // Two overlapping same-winding squares form one filled union, not a hole in the overlap.
    expect(result.commands.filter((command) => command.type === "Z")).toHaveLength(1);
    expect(result.frame).toEqual({ x: 10, y: 10, width: 80, height: 80 });
  });
});
