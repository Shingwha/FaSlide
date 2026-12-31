import { describe, expect, it } from "vitest";
import {
  MOTION_EFFECTS,
  MOTION_EFFECT_IDS,
  MOTION_PARAM_SPECS,
  motionEffect,
  resolveMotionParams,
  resolveMotionPathInput,
  scheduleMotion,
  type MotionEffectId,
  type MotionParamContext,
  type MotionPathDef,
} from "@faslide/contracts";

const PATH: MotionPathDef = { origin: { x: 0, y: 0 }, segments: [{ type: "L", x: 10, y: 0 }] };
const context: MotionParamContext = {
  resolveColor: () => "#112233",
  resolvePath: () => PATH,
};

describe("motion registry", () => {
  it("describes every effect with preset metadata, parameters and primitives", () => {
    expect(MOTION_EFFECT_IDS.length).toBe(20);
    for (const id of MOTION_EFFECT_IDS) {
      const def = MOTION_EFFECTS[id];
      expect(def.defaultDuration, id).toBeGreaterThan(0);
      expect(MOTION_PARAM_SPECS[id], id).toBeDefined();
      const result = resolveMotionParams(id, {}, context);
      if (id === "fillColor" || id === "fontColor" || id === "motionPath") {
        expect(result.issues.length, id).toBe(1);
        continue;
      }
      expect(result.issues, id).toEqual([]);
      const untyped = motionEffect(id);
      const preset = untyped.preset(result.params);
      expect(preset.presetClass, id).toMatch(/^(entr|exit|emph|path)$/);
      expect(Number.isInteger(preset.presetId), id).toBe(true);
      expect(untyped.behaviors(result.params, def.defaultDuration).length, id).toBeGreaterThan(0);
    }
  });

  it("resolves parameter defaults from PowerPoint's gallery", () => {
    expect(resolveMotionParams("fade", {}, context).params).toEqual({ category: "entrance" });
    expect(resolveMotionParams("flyIn", {}, context).params).toEqual({ from: "bottom" });
    expect(resolveMotionParams("split", {}, context).params).toEqual({ category: "entrance", orientation: "vertical", variant: "in" });
    expect(resolveMotionParams("wipe", {}, context).params).toEqual({ category: "entrance", from: "bottom" });
    expect(resolveMotionParams("wheel", {}, context).params).toEqual({ category: "entrance", spokes: 1 });
    expect(resolveMotionParams("pulse", {}, context).params).toEqual({ scale: 1.08 });
    expect(resolveMotionParams("growShrink", {}, context).params).toEqual({ scale: 1.5 });
    expect(resolveMotionParams("transparency", {}, context).params).toEqual({ transparency: 0.5 });
    expect(resolveMotionParams("motionPath", { path: { type: "line", direction: "right", distance: 10 } }, context).params).toEqual({ path: PATH, rotateAlongPath: false });
  });

  it("reports unknown fields, wrong types and out-of-range values", () => {
    const issues = (id: MotionEffectId, raw: Record<string, unknown>) => resolveMotionParams(id, raw, context).issues.map((issue) => issue.field);
    expect(issues("fade", { bogus: 1 })).toContain("bogus");
    expect(issues("fade", { category: "sideways" })).toContain("category");
    expect(issues("wheel", { spokes: 0 })).toContain("spokes");
    expect(issues("wheel", { spokes: 9 })).toContain("spokes");
    expect(issues("pulse", { scale: 1 })).toContain("scale");
    expect(issues("growShrink", { scale: 1 })).toContain("scale");
    expect(issues("spin", { degrees: 0 })).toContain("degrees");
    expect(issues("transparency", { transparency: 1.5 })).toContain("transparency");
    expect(issues("fillColor", {})).toContain("color");
    expect(issues("motionPath", {})).toContain("path");
    expect(issues("motionPath", { path: { type: "line", direction: "right", distance: 10 }, rotateAlongPath: "yes" })).toContain("rotateAlongPath");
  });

  it("exposes the PowerPoint preset metadata for dual-gallery presets", () => {
    expect(motionEffect("fade").preset({ category: "entrance" })).toEqual({ presetClass: "entr", presetId: 10, presetSubtype: 0 });
    expect(motionEffect("fade").preset({ category: "exit" })).toEqual({ presetClass: "exit", presetId: 10, presetSubtype: 0 });
    expect(motionEffect("split").preset({ category: "entrance", orientation: "horizontal", variant: "out" })).toEqual({ presetClass: "entr", presetId: 16, presetSubtype: 42 });
    expect(motionEffect("wipe").preset({ category: "exit", from: "left" })).toEqual({ presetClass: "exit", presetId: 22, presetSubtype: 8 });
    expect(motionEffect("wheel").preset({ category: "entrance", spokes: 4 })).toEqual({ presetClass: "entr", presetId: 21, presetSubtype: 4 });
    expect(motionEffect("flyIn").preset({ from: "top" })).toEqual({ presetClass: "entr", presetId: 2, presetSubtype: 1 });
    expect(motionEffect("motionPath").preset({ path: PATH, rotateAlongPath: false })).toEqual({ presetClass: "path", presetId: 0, presetSubtype: 0 });
  });
});

describe("motion schedule", () => {
  const item = (start: "onClick" | "withPrevious" | "afterPrevious", delay: number, span: number, id: string) => ({ start, delay, span, id });

  it("groups click sequences into beats and chains afterPrevious effects", () => {
    const groups = scheduleMotion([
      item("onClick", 0, 100, "a"),
      item("withPrevious", 50, 100, "b"),
      item("afterPrevious", 0, 200, "c"),
      item("onClick", 0, 300, "d"),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0]!.auto).toBe(false);
    expect(groups[0]!.beats.map((beat) => beat.start)).toEqual([0, 150]);
    expect(groups[0]!.beats[0]!.effects.map((effect) => [effect.motion.id, effect.nodeType])).toEqual([
      ["a", "clickEffect"],
      ["b", "withEffect"],
    ]);
    expect(groups[0]!.beats[1]!.effects.map((effect) => [effect.motion.id, effect.nodeType])).toEqual([["c", "afterEffect"]]);
    expect(groups[1]!.beats[0]!.effects[0]!.motion.id).toBe("d");
  });

  it("opens an auto-start group for a leading withPrevious or afterPrevious effect", () => {
    const withPrevious = scheduleMotion([item("withPrevious", 0, 100, "a"), item("afterPrevious", 0, 100, "b")]);
    expect(withPrevious).toHaveLength(1);
    expect(withPrevious[0]!.auto).toBe(true);
    expect(withPrevious[0]!.beats.map((beat) => beat.start)).toEqual([0, 100]);
    expect(withPrevious[0]!.beats[0]!.effects[0]!.nodeType).toBe("withEffect");
    expect(withPrevious[0]!.beats[1]!.effects[0]!.nodeType).toBe("afterEffect");
    expect(scheduleMotion([item("afterPrevious", 0, 100, "a")])[0]!.beats[0]!.effects[0]!.nodeType).toBe("afterEffect");
  });

  it("uses delay + span when chaining afterPrevious effects", () => {
    const groups = scheduleMotion([item("onClick", 200, 300, "a"), item("afterPrevious", 100, 50, "b")]);
    expect(groups[0]!.beats[1]!.start).toBe(500);
  });
});

describe("motion path presets", () => {
  const size = { width: 1000, height: 500 };

  it("expands line, arc, turn, circle and custom paths into L/C segments", () => {
    const line = resolveMotionPathInput({ type: "line", direction: "left", distance: 120 }, size);
    expect(line).toEqual({ path: { origin: { x: 0, y: 0 }, segments: [{ type: "L", x: -120, y: 0 }] } });

    const arc = resolveMotionPathInput({ type: "arc", width: 200, height: 100 }, size);
    expect("path" in arc && arc.path.segments).toHaveLength(2);
    if ("path" in arc) {
      const first = arc.path.segments[0]!;
      expect(first.type).toBe("C");
      if (first.type === "C") expect(first.c2y).toBe(-100);
      expect(arc.path.segments[1]).toMatchObject({ type: "C", x: 200, y: 0 });
    }

    const turn = resolveMotionPathInput({ type: "turn", direction: "right", turn: "right", distance: 60 }, size);
    expect(turn).toEqual({ path: { origin: { x: 0, y: 0 }, segments: [{ type: "L", x: 60, y: 0 }, { type: "L", x: 60, y: 60 }] } });

    const circle = resolveMotionPathInput({ type: "circle", radius: 80 }, size);
    expect("path" in circle && circle.path.segments).toHaveLength(4);
    if ("path" in circle) {
      const last = circle.path.segments[circle.path.segments.length - 1]!;
      expect(last.type === "C" ? [Math.round(last.x), Math.round(last.y)] : null).toEqual([0, 0]);
    }

    const custom = resolveMotionPathInput({ type: "custom", segments: [{ type: "L", x: 30, y: 20 }] }, size);
    expect(custom).toEqual({ path: { origin: { x: 0, y: 0 }, segments: [{ type: "L", x: 30, y: 20 }] } });
  });

  it("rejects malformed paths", () => {
    expect(resolveMotionPathInput(null, size)).toHaveProperty("error");
    expect(resolveMotionPathInput({ type: "spiral" }, size)).toHaveProperty("error");
    expect(resolveMotionPathInput({ type: "line", direction: "up", distance: 0 }, size)).toHaveProperty("error");
    expect(resolveMotionPathInput({ type: "line", direction: "up", distance: 5000 }, size)).toHaveProperty("error");
    expect(resolveMotionPathInput({ type: "circle", radius: 0 }, size)).toHaveProperty("error");
    expect(resolveMotionPathInput({ type: "arc", width: -1, height: 10 }, size)).toHaveProperty("error");
    expect(resolveMotionPathInput({ type: "custom", segments: [] }, size)).toHaveProperty("error");
    expect(resolveMotionPathInput({ type: "custom", segments: [{ type: "Q", x: 1, y: 1 }] }, size)).toHaveProperty("error");
    expect(resolveMotionPathInput({ type: "custom", segments: Array.from({ length: 33 }, () => ({ type: "L", x: 1, y: 1 })) }, size)).toHaveProperty("error");
  });
});
