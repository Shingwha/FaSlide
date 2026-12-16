import { describe, expect, it } from "vitest";
import { PRESET_SHAPE_GROUPS, PRESET_SHAPE_NAMES, presetShape, roundRect, text, textBody, p } from "@faslide/sdk";

describe("native vector presets", () => {
  const ORIGINAL_24 = ["triangle", "diamond", "pentagon", "hexagon", "octagon", "star", "sparkle", "burst", "arrowRight", "arrowLeft", "arrowUp", "arrowDown", "doubleArrow", "chevronRight", "chevronLeft", "chevronUp", "chevronDown", "plus", "lightning", "trapezoid", "parallelogram", "heart", "shield", "speechBubble"];

  it("keeps the original 24 presets and expands to a curated core set of 81", () => {
    expect(PRESET_SHAPE_NAMES).toHaveLength(81);
    expect(new Set(PRESET_SHAPE_NAMES).size).toBe(81);
    for (const name of ORIGINAL_24) expect(PRESET_SHAPE_NAMES).toContain(name);
    // 分组整理后与总表一一对应，不重不漏。
    const grouped = PRESET_SHAPE_GROUPS.flatMap((group) => group.names);
    expect(grouped).toHaveLength(81);
    expect(new Set(grouped).size).toBe(81);
    expect([...grouped].sort()).toEqual([...PRESET_SHAPE_NAMES].sort());
    for (const id of ["flow", "arrows", "callouts", "stars", "decorative"]) expect(PRESET_SHAPE_GROUPS.find((group) => group.id === id)!.names.length).toBeGreaterThan(2);
    for (const name of PRESET_SHAPE_NAMES) {
      const node = presetShape(name, { id: `p-${name}`, box: [10, 20, 80, 80] });
      expect(node.kind).toBe("shape");
      expect(node.geometry.kind).toBe("path");
      if (node.geometry.kind !== "path") throw new Error("expected path");
      expect(node.geometry.viewBox).toEqual({ width: 100, height: 100 });
      expect(node.geometry.commands.length).toBeGreaterThanOrEqual(3);
      expect(node.geometry.commands.at(-1)?.type).toBe("Z");
      for (const command of node.geometry.commands) {
        for (const key of ["x", "y", "cx", "cy", "c1x", "c1y", "c2x", "c2y"] as const) {
          if (key in command) {
            const value = (command as unknown as Record<string, number>)[key]!;
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(100);
          }
        }
      }
      expect(node.fill).toEqual({ kind: "solid", color: "accent.soft" });
    }
  });

  it("keeps ordinary authoring helpers unchanged", () => {
    const card = roundRect({ id: "card", box: [0, 0, 100, 60], radius: 12, fill: "surface.raised", text: textBody([p("卡片", { role: "h3" })]) });
    expect(card.geometry).toEqual({ kind: "roundRect", radius: 12 });
    expect(text("普通文字", { id: "t", box: [0, 0, 100, 24] }).text?.paragraphs[0]?.runs[0]?.text).toBe("普通文字");
  });
});
