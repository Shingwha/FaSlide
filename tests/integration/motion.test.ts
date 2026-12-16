import { beforeAll, describe, expect, it } from "vitest";
import type { DeckDoc, MotionSpec, ResolvedMotion, Scene } from "@faslide/core";
import {
  animate,
  atelierTheme,
  cell,
  chart,
  defineDeck,
  defineSlide,
  formula,
  motion,
  roundRect,
  section,
  slide,
  table,
} from "@faslide/sdk";
import {
  MOTION_EFFECTS,
  MOTION_EFFECT_INFO,
  SLIDE_TRANSITIONS,
  compileDeck,
  resolveSlideMotion,
  serializeMotionPath,
} from "@faslide/compiler";
import { PptxUnsupportedError, timingXml, writePptx, type MotionTargetInfo } from "@faslide/pptx";
import { buildMotionDeck, compileOnly, compileToPptx, type BuiltMotionFixture } from "../helpers/motion-fixtures";

const RESOLVE_CTX = { pageId: "p1", nodeIds: new Set(["a", "b"]), containerIds: new Set(["stack"]) };

function resolveOne(spec: unknown) {
  return resolveSlideMotion([spec], RESOLVE_CTX);
}

function onlyDiagnostic(spec: unknown) {
  const result = resolveOne(spec);
  expect(result.animations).toEqual([]);
  expect(result.diagnostics.length).toBeGreaterThan(0);
  return result.diagnostics[0]!;
}

describe("MotionSpec · SDK builder", () => {
  it("motion() and animate() build plain serializable specs and ignore undefined options", () => {
    expect(motion("title", "fadeIn", { duration: 600 })).toEqual({ target: "title", effect: "fadeIn", duration: 600 });
    expect(motion("title", "fadeIn", { duration: 600, from: undefined })).not.toHaveProperty("from");
    const node = roundRect({ id: "card", box: [0, 0, 100, 80], radius: 12, fill: "accent.soft" });
    expect(animate(node, "flyIn", { start: "withPrevious", from: "left", delay: 120 })).toEqual({
      target: "card",
      effect: "flyIn",
      start: "withPrevious",
      from: "left",
      delay: 120,
    });
    expect(animate).toBe(motion);
    const path = { origin: { x: 0, y: 0 }, segments: [{ type: "L" as const, x: 0.25, y: 0 }] };
    expect(motion("dot", "motionPath", { path })).toEqual({ target: "dot", effect: "motionPath", path });
  });

  it("rejects a missing target or empty effect early", () => {
    expect(() => motion("", "fadeIn")).toThrow(/target/);
    expect(() => motion({}, "fadeIn")).toThrow(/target/);
    expect(() => motion("   ", "fadeIn")).toThrow(/target/);
    expect(() => motion("a", "" as never)).toThrow(/effect/);
  });

  it("slide() preserves transition and animations through defineDeck without mutating authored specs", async () => {
    const spec = motion("a", "wipe", { direction: "right", duration: 700 });
    const doc = defineDeck({ title: "切换与动画", theme: atelierTheme, language: "zh-CN" }, [
      section("s", {}, [
        slide({ id: "p1", transition: "cover", animations: [spec] }, [roundRect({ id: "a", box: [72, 72, 320, 180], radius: 16, fill: "accent.base" })]),
      ]),
    ]);
    const slideDoc = doc.sections[0]!.slides[0]!;
    expect(slideDoc.transition).toBe("cover");
    expect(slideDoc.animations).toEqual([spec]);
    expect(slideDoc.animations![0]).not.toBe(spec);
    const result = await compileDeck(doc);
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    expect(result.scene.pages[0]!.transition).toBe("cover");
    expect(result.scene.pages[0]!.motion?.animations[0]).toMatchObject({
      target: "a",
      effect: "wipe",
      start: "onClick",
      direction: "right",
      duration: 700,
      delay: 0,
      span: 700,
    });
  });
});

describe("MotionSpec · resolution defaults and parameters", () => {
  it("exposes every supported effect with category and default duration", () => {
    expect(MOTION_EFFECTS).toEqual([
      "appear",
      "fadeIn",
      "flyIn",
      "wipe",
      "zoom",
      "pulse",
      "grow",
      "spin",
      "fadeOut",
      "disappear",
      "flyOut",
      "wipeOut",
      "zoomOut",
      "motionPath",
    ]);
    expect(MOTION_EFFECT_INFO.fadeIn).toMatchObject({ category: "entrance", defaultDuration: 500 });
    expect(MOTION_EFFECT_INFO.pulse).toMatchObject({ category: "emphasis", defaultDuration: 500 });
    expect(MOTION_EFFECT_INFO.fadeOut).toMatchObject({ category: "exit", defaultDuration: 500 });
    expect(MOTION_EFFECT_INFO.motionPath).toMatchObject({ category: "path", defaultDuration: 2000 });
  });

  it("applies native defaults for every effect", () => {
    const specs: MotionSpec[] = [
      { target: "a", effect: "appear" },
      { target: "a", effect: "fadeIn" },
      { target: "a", effect: "flyIn" },
      { target: "a", effect: "wipe" },
      { target: "a", effect: "zoom" },
      { target: "a", effect: "pulse" },
      { target: "a", effect: "grow" },
      { target: "a", effect: "spin" },
      { target: "a", effect: "fadeOut" },
      { target: "b", effect: "disappear" },
      { target: "b", effect: "flyOut" },
      { target: "b", effect: "wipeOut" },
      { target: "b", effect: "zoomOut" },
      { target: "b", effect: "motionPath", path: { segments: [{ type: "L", x: 0.25, y: 0 }] } },
    ];
    const result = resolveSlideMotion(specs, RESOLVE_CTX);
    expect(result.diagnostics).toEqual([]);
    const byEffect = Object.fromEntries(result.animations.map((item) => [item.effect, item])) as Record<string, ResolvedMotion>;
    expect(byEffect.appear).toMatchObject({ start: "onClick", duration: 1, delay: 0, span: 1 });
    expect(byEffect.disappear).toMatchObject({ duration: 1, span: 1 });
    expect(byEffect.fadeIn).toMatchObject({ duration: 500, delay: 0, span: 500 });
    expect(byEffect.flyIn).toMatchObject({ duration: 500, from: "bottom", span: 500 });
    expect(byEffect.wipe).toMatchObject({ duration: 500, direction: "down", span: 500 });
    expect(byEffect.zoom).toMatchObject({ duration: 500, span: 500 });
    expect(byEffect.pulse).toMatchObject({ duration: 500, scale: 1.08, span: 1000 });
    expect(byEffect.grow).toMatchObject({ duration: 2000, scale: 1.5, span: 2000 });
    expect(byEffect.spin).toMatchObject({ duration: 2000, degrees: 360, span: 2000 });
    expect(byEffect.fadeOut).toMatchObject({ duration: 500, span: 500 });
    expect(byEffect.flyOut).toMatchObject({ duration: 500, to: "bottom", span: 500 });
    expect(byEffect.wipeOut).toMatchObject({ duration: 500, direction: "down", span: 500 });
    expect(byEffect.zoomOut).toMatchObject({ duration: 500, span: 500 });
    expect(byEffect.motionPath).toMatchObject({
      duration: 2000,
      span: 2000,
      path: { origin: { x: 0, y: 0 }, segments: [{ type: "L", x: 0.25, y: 0 }] },
      pathData: "M 0 0 L 0.25 0 E",
    });
  });

  it("normalizes effect options, rounds timings and serializes curved paths", () => {
    const specs: MotionSpec[] = [
      { target: "a", effect: "flyIn", start: "afterPrevious", from: "top", duration: 480.6, delay: 100.4 },
      { target: "a", effect: "flyOut", to: "left", start: "withPrevious" },
      { target: "a", effect: "wipe", direction: "left", duration: 700 },
      { target: "b", effect: "wipeOut", direction: "up", duration: 450 },
      { target: "a", effect: "pulse", scale: 1.1, duration: 300 },
      { target: "a", effect: "grow", scale: 0.5, duration: 600 },
      { target: "a", effect: "spin", degrees: -90, duration: 900 },
      {
        target: "b",
        effect: "motionPath",
        duration: 1200,
        delay: 50,
        path: {
          origin: { x: 0.1, y: -0.2 },
          segments: [
            { type: "C", c1x: 0.0, c1y: -0.5, c2x: 0.3, c2y: -0.5, x: 0.4, y: 0.0 },
            { type: "L", x: 0.45, y: 0.1 },
          ],
        },
      },
    ];
    const result = resolveSlideMotion(specs, RESOLVE_CTX);
    expect(result.diagnostics).toEqual([]);
    expect(result.animations[0]).toMatchObject({ effect: "flyIn", start: "afterPrevious", from: "top", duration: 481, delay: 100 });
    expect(result.animations[1]).toMatchObject({ effect: "flyOut", to: "left", start: "withPrevious", duration: 500 });
    expect(result.animations[2]).toMatchObject({ effect: "wipe", direction: "left", duration: 700 });
    expect(result.animations[3]).toMatchObject({ effect: "wipeOut", direction: "up", duration: 450 });
    expect(result.animations[4]).toMatchObject({ effect: "pulse", scale: 1.1, duration: 300, span: 600 });
    expect(result.animations[5]).toMatchObject({ effect: "grow", scale: 0.5, duration: 600, span: 600 });
    expect(result.animations[6]).toMatchObject({ effect: "spin", degrees: -90, duration: 900, span: 900 });
    expect(result.animations[7]).toMatchObject({
      effect: "motionPath",
      duration: 1200,
      delay: 50,
      span: 1200,
      path: {
        origin: { x: 0.1, y: -0.2 },
        segments: [
          { type: "C", c1x: 0, c1y: -0.5, c2x: 0.3, c2y: -0.5, x: 0.4, y: 0 },
          { type: "L", x: 0.45, y: 0.1 },
        ],
      },
      pathData: "M 0.1 -0.2 C 0 -0.5 0.3 -0.5 0.4 0 L 0.45 0.1 E",
    });
  });

  it("treats missing or empty animations as static", () => {
    expect(resolveSlideMotion(undefined, RESOLVE_CTX)).toEqual({ animations: [], diagnostics: [] });
    expect(resolveSlideMotion([], RESOLVE_CTX)).toEqual({ animations: [], diagnostics: [] });
  });

  it("serializes relative motion paths without exponent notation or negative zero", () => {
    expect(serializeMotionPath({ x: 0, y: 0 }, [{ type: "L", x: 0.25, y: 0 }])).toBe("M 0 0 L 0.25 0 E");
    expect(serializeMotionPath({ x: -0, y: 0.000001 }, [{ type: "L", x: -0.000001, y: 0.1234567 }])).toBe("M 0 0 L 0 0.12346 E");
    expect(
      serializeMotionPath({ x: 0.5, y: -0.25 }, [{ type: "C", c1x: 0.1, c1y: 0, c2x: 0, c2y: 0.2, x: 0.3, y: 0.4 }]),
    ).toBe("M 0.5 -0.25 C 0.1 0 0 0.2 0.3 0.4 E");
  });
});

describe("MotionSpec · validation diagnostics", () => {
  it.each([
    ["non-array animations", "fadeIn", "MOTION_INVALID", undefined],
    ["null item", null, "MOTION_INVALID", undefined],
    ["string item", "fadeIn", "MOTION_INVALID", undefined],
    ["missing target", { effect: "fadeIn" }, "MOTION_INVALID", undefined],
    ["empty target", { target: "  ", effect: "fadeIn" }, "MOTION_INVALID", undefined],
    ["unknown effect", { target: "a", effect: "explode" }, "MOTION_EFFECT_UNSUPPORTED", "a"],
    ["missing effect", { target: "a" }, "MOTION_EFFECT_UNSUPPORTED", "a"],
    ["unknown target", { target: "ghost", effect: "fadeIn" }, "MOTION_TARGET_MISSING", "ghost"],
    ["container target", { target: "stack", effect: "fadeIn" }, "MOTION_TARGET_UNSUPPORTED", "stack"],
    ["bad start", { target: "a", effect: "fadeIn", start: "later" }, "MOTION_PARAM_INVALID", "a"],
    ["duration zero", { target: "a", effect: "fadeIn", duration: 0 }, "MOTION_PARAM_INVALID", "a"],
    ["duration negative", { target: "a", effect: "fadeIn", duration: -5 }, "MOTION_PARAM_INVALID", "a"],
    ["duration NaN", { target: "a", effect: "fadeIn", duration: Number.NaN }, "MOTION_PARAM_INVALID", "a"],
    ["duration infinite", { target: "a", effect: "fadeIn", duration: Infinity }, "MOTION_PARAM_INVALID", "a"],
    ["duration string", { target: "a", effect: "fadeIn", duration: "500" }, "MOTION_PARAM_INVALID", "a"],
    ["duration too large", { target: "a", effect: "fadeIn", duration: 600001 }, "MOTION_PARAM_INVALID", "a"],
    ["appear with duration", { target: "a", effect: "appear", duration: 300 }, "MOTION_PARAM_INVALID", "a"],
    ["disappear with duration", { target: "b", effect: "disappear", duration: 300 }, "MOTION_PARAM_INVALID", "b"],
    ["delay negative", { target: "a", effect: "fadeIn", delay: -1 }, "MOTION_PARAM_INVALID", "a"],
    ["delay NaN", { target: "a", effect: "fadeIn", delay: Number.NaN }, "MOTION_PARAM_INVALID", "a"],
    ["delay too large", { target: "a", effect: "fadeIn", delay: 600001 }, "MOTION_PARAM_INVALID", "a"],
    ["bad flyIn.from", { target: "a", effect: "flyIn", from: "center" }, "MOTION_PARAM_INVALID", "a"],
    ["bad flyOut.to", { target: "a", effect: "flyOut", to: "up" }, "MOTION_PARAM_INVALID", "a"],
    ["bad wipe.direction", { target: "a", effect: "wipe", direction: "top" }, "MOTION_PARAM_INVALID", "a"],
    ["bad wipeOut.direction", { target: "a", effect: "wipeOut", direction: "diagonal" }, "MOTION_PARAM_INVALID", "a"],
    ["pulse scale 1", { target: "a", effect: "pulse", scale: 1 }, "MOTION_PARAM_INVALID", "a"],
    ["pulse scale below 1", { target: "a", effect: "pulse", scale: 0.9 }, "MOTION_PARAM_INVALID", "a"],
    ["pulse scale too large", { target: "a", effect: "pulse", scale: 4.5 }, "MOTION_PARAM_INVALID", "a"],
    ["pulse scale NaN", { target: "a", effect: "pulse", scale: Number.NaN }, "MOTION_PARAM_INVALID", "a"],
    ["grow scale 0", { target: "a", effect: "grow", scale: 0 }, "MOTION_PARAM_INVALID", "a"],
    ["grow scale 1", { target: "a", effect: "grow", scale: 1 }, "MOTION_PARAM_INVALID", "a"],
    ["grow scale too large", { target: "a", effect: "grow", scale: 11 }, "MOTION_PARAM_INVALID", "a"],
    ["spin degrees 0", { target: "a", effect: "spin", degrees: 0 }, "MOTION_PARAM_INVALID", "a"],
    ["spin degrees too large", { target: "a", effect: "spin", degrees: 3601 }, "MOTION_PARAM_INVALID", "a"],
    ["irrelevant path on fadeIn", { target: "a", effect: "fadeIn", path: { segments: [] } }, "MOTION_PARAM_INVALID", "a"],
    ["irrelevant from on wipe", { target: "a", effect: "wipe", from: "top" }, "MOTION_PARAM_INVALID", "a"],
    ["irrelevant scale on flyIn", { target: "a", effect: "flyIn", scale: 1.2 }, "MOTION_PARAM_INVALID", "a"],
    ["typo field", { target: "a", effect: "fadeIn", duraton: 500 }, "MOTION_PARAM_INVALID", "a"],
    ["unknown base field", { target: "a", effect: "fadeIn", repeat: 2 }, "MOTION_PARAM_INVALID", "a"],
  ])("reports %s", (_name, spec, code, nodeId) => {
    if (_name === "non-array animations") {
      const result = resolveSlideMotion(spec, RESOLVE_CTX);
      expect(result.animations).toEqual([]);
      expect(result.diagnostics[0]).toMatchObject({ severity: "error", code, pageId: "p1" });
      return;
    }
    const diag = onlyDiagnostic(spec);
    expect(diag).toMatchObject({ severity: "error", code, pageId: "p1" });
    if (nodeId) expect(diag.nodeId).toBe(nodeId);
    expect(diag.message).toContain("动画[0]");
  });

  it.each([
    ["missing path", { target: "a", effect: "motionPath" }],
    ["null path", { target: "a", effect: "motionPath", path: null }],
    ["array path", { target: "a", effect: "motionPath", path: [] }],
    ["empty segments", { target: "a", effect: "motionPath", path: { segments: [] } }],
    ["segments not array", { target: "a", effect: "motionPath", path: { segments: "L 0.1 0" } }],
    ["path extra key", { target: "a", effect: "motionPath", path: { segments: [{ type: "L", x: 0.1, y: 0 }], closed: true } }],
    ["bad origin type", { target: "a", effect: "motionPath", path: { origin: [0, 0], segments: [{ type: "L", x: 0.1, y: 0 }] } }],
    ["origin extra key", { target: "a", effect: "motionPath", path: { origin: { x: 0, y: 0, z: 0 }, segments: [{ type: "L", x: 0.1, y: 0 }] } }],
    ["origin out of range", { target: "a", effect: "motionPath", path: { origin: { x: 5, y: 0 }, segments: [{ type: "L", x: 0.1, y: 0 }] } }],
    ["segment null", { target: "a", effect: "motionPath", path: { segments: [null] } }],
    ["unsupported segment Q", { target: "a", effect: "motionPath", path: { segments: [{ type: "Q", x: 0.1, y: 0 }] } }],
    ["L with missing x", { target: "a", effect: "motionPath", path: { segments: [{ type: "L", y: 0.1 }] } }],
    ["L with curve fields", { target: "a", effect: "motionPath", path: { segments: [{ type: "L", x: 0.1, y: 0, c1x: 0.2 }] } }],
    ["C missing control point", { target: "a", effect: "motionPath", path: { segments: [{ type: "C", c1x: 0.1, c1y: 0, c2x: 0.2, c2y: 0, x: 0.3 }] } }],
    ["coordinate out of range", { target: "a", effect: "motionPath", path: { segments: [{ type: "L", x: 4.5, y: 0 }] } }],
    ["coordinate NaN", { target: "a", effect: "motionPath", path: { segments: [{ type: "L", x: Number.NaN, y: 0 }] } }],
    ["coordinate Infinity", { target: "a", effect: "motionPath", path: { segments: [{ type: "C", c1x: Infinity, c1y: 0, c2x: 0.1, c2y: 0, x: 0.2, y: 0 }] } }],
    ["too many segments", { target: "a", effect: "motionPath", path: { segments: Array.from({ length: 33 }, () => ({ type: "L", x: 0.1, y: 0 })) } }],
  ])("rejects invalid motionPath: %s", (_name, spec) => {
    const diag = onlyDiagnostic(spec);
    expect(diag).toMatchObject({ severity: "error", code: "MOTION_PARAM_INVALID", pageId: "p1", nodeId: "a" });
  });

  it("accepts inclusive boundaries and keeps valid entries while skipping invalid ones", () => {
    const valid: unknown[] = [
      { target: "a", effect: "fadeIn", duration: 600000, delay: 0 },
      { target: "a", effect: "fadeIn", duration: 1 },
      { target: "a", effect: "pulse", scale: 1.0001 },
      { target: "a", effect: "grow", scale: 0.01 },
      { target: "a", effect: "spin", degrees: 3600 },
      { target: "b", effect: "motionPath", path: { origin: { x: -4, y: 4 }, segments: [{ type: "L", x: 4, y: -4 }] } },
      { target: "b", effect: "motionPath", path: { segments: Array.from({ length: 32 }, (_, i) => ({ type: "L", x: 0.01 * (i + 1), y: 0 })) } },
    ];
    const mixed = [valid[0], { target: "a", effect: "fadeIn", duration: 0 }, { target: "a", effect: "fadeIn", delay: 50 }, { target: "ghost", effect: "zoom" }];
    const result = resolveSlideMotion(mixed, RESOLVE_CTX);
    // Entries 1 and 3 are invalid; 0 and 2 survive in authored order.
    expect(result.animations.map((item) => [item.target, item.effect, item.duration, item.delay])).toEqual([
      ["a", "fadeIn", 600000, 0],
      ["a", "fadeIn", 500, 50],
    ]);
    expect(result.diagnostics.map((d) => d.code).sort()).toEqual(["MOTION_PARAM_INVALID", "MOTION_TARGET_MISSING"]);

    // Individually confirm the boundary values that should be accepted.
    const accepted = [
      valid[0],
      valid[1],
      valid[2],
      valid[3],
      valid[4],
      valid[5],
      valid[6],
    ];
    for (const spec of accepted) {
      const one = resolveOne(spec);
      expect(one.diagnostics, JSON.stringify(spec)).toEqual([]);
      expect(one.animations).toHaveLength(1);
    }
  });

  it("integrates diagnostics into compileDeck and skips invalid entries in ScenePage.motion", async () => {
    const doc = defineDeck({ title: "非法动效", theme: atelierTheme, language: "zh-CN" }, [
      section("s", {}, [
        slide({ id: "bad-motion", transition: "spin" as never, animations: [
          { target: "a", effect: "fadeIn", duration: 600 },
          { target: "ghost", effect: "zoom" },
          { target: "a", effect: "wipe", direction: "sideways" as never },
          { target: "a", effect: "fadeIn", duration: -1, delay: 10 },
        ] }, [roundRect({ id: "a", box: [72, 72, 320, 180], radius: 16, fill: "accent.base" })]),
      ]),
    ]);
    // Cast through unknown to exercise runtime validation of untyped/JS input.
    (doc.sections[0]!.slides[0] as unknown as { animations: unknown }).animations = [
      { target: "a", effect: "fadeIn", duration: 600 },
      { target: "ghost", effect: "zoom" },
      { target: "a", effect: "wipe", direction: "sideways" },
      { target: "a", effect: "fadeIn", duration: -1, delay: 10 },
      null,
    ];
    const result = await compileOnly(doc);
    const errors = result.diagnostics.filter((d) => d.severity === "error");
    expect(errors.map((d) => d.code).sort()).toEqual([
      "MOTION_INVALID",
      "MOTION_PARAM_INVALID",
      "MOTION_PARAM_INVALID",
      "MOTION_TARGET_MISSING",
      "TRANSITION_UNSUPPORTED",
    ].sort());
    expect(errors.every((d) => d.pageId === "bad-motion")).toBe(true);
    const missing = errors.find((d) => d.code === "MOTION_TARGET_MISSING")!;
    expect(missing.nodeId).toBe("ghost");
    expect(missing.message).toContain("ghost");
    const page = result.scene.pages[0]!;
    expect(page.transition).toBeUndefined();
    expect(page.motion?.animations).toHaveLength(1);
    expect(page.motion?.animations[0]).toMatchObject({ target: "a", effect: "fadeIn", duration: 600, start: "onClick", span: 600 });
  });

  it("rejects targeting a layout container id and resolves nested visual ids", () => {
    const doc = defineDeck({ title: "动效测试", theme: atelierTheme, language: "zh-CN" }, [
      section("s", {}, [slide({ id: "p1" }, [roundRect({ id: "a", box: [72, 72, 320, 180], radius: 16, fill: "accent.base" })])]),
    ]);
    const sdoc = doc.sections[0]!.slides[0]!;
    sdoc.nodes = [
      {
        kind: "stack",
        id: "stack",
        frame: { x: 72, y: 72, width: 500, height: 300 },
        gap: 16,
        children: [
          roundRect({ id: "nested-card", box: [0, 0, 300, 120], radius: 12, fill: "accent.base" }),
          roundRect({ id: "nested-pill", box: [0, 0, 200, 60], radius: 10, fill: "accent.soft" }),
        ],
      },
    ];
    sdoc.animations = [
      { target: "stack", effect: "fadeIn" },
      { target: "nested-card", effect: "zoom" },
    ];
    return compileOnly(doc).then((result) => {
      const errors = result.diagnostics.filter((d) => d.severity === "error");
      expect(errors.map((d) => d.code)).toEqual(["MOTION_TARGET_UNSUPPORTED"]);
      expect(errors[0]!.nodeId).toBe("stack");
      expect(result.scene.pages[0]!.motion?.animations).toEqual([
        expect.objectContaining({ target: "nested-card", effect: "zoom", duration: 500 }),
      ]);
    });
  });
});

describe("Scene · motion data is plain JSON and deterministic", () => {
  it("round-trips the complete animated Scene through JSON and exposes resolved motion", async () => {
    const doc = buildMotionDeck();
    const result = await compileOnly(doc);
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    const scene: Scene = result.scene;
    expect(JSON.parse(JSON.stringify(scene))).toStrictEqual(scene);
    const clone = JSON.parse(JSON.stringify(scene)) as Scene;
    expect(clone.pages.map((page) => page.transition)).toEqual(["fade", "push", "dissolve", "wipe", "cover", "zoom"]);
    expect(clone.pages.map((page) => page.motion?.animations.length)).toEqual([6, 8, 2, 3, 7, 3]);
    const intro = clone.pages[0]!.motion!.animations;
    expect(intro[0]).toMatchObject({ target: "title", effect: "fadeIn", duration: 600, start: "onClick" });
    expect(intro[1]).toMatchObject({ target: "subtitle", effect: "appear", start: "withPrevious", delay: 200, duration: 1, span: 1 });
    expect(intro[2]).toMatchObject({ target: "card-left", effect: "flyIn", start: "afterPrevious", from: "left", delay: 100 });
    expect(intro[5]).toMatchObject({ target: "badge", effect: "zoom", start: "onClick" });
    const emphasis = clone.pages[1]!.motion!.animations;
    expect(emphasis[0]).toMatchObject({ effect: "pulse", scale: 1.12, duration: 400, span: 800 });
    expect(emphasis[2]).toMatchObject({ effect: "spin", degrees: 180, duration: 500, start: "withPrevious" });
    const paths = clone.pages[2]!.motion!.animations;
    expect(paths[1]).toMatchObject({
      effect: "motionPath",
      start: "afterPrevious",
      pathData: "M 0 0 C 0.1 -0.15 0.3 -0.15 0.4 0 L 0.45 0.1 E",
      duration: 1500,
    });
    // Static pages carry neither transition nor motion unless authored.
    const again = await compileDeck(doc);
    expect(JSON.stringify(again.scene)).toBe(JSON.stringify(scene));
    expect(again.pageHashes).toEqual(result.pageHashes);
  });
});

function spidByName(slideXml: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const match of slideXml.matchAll(/<p:cNvPr id="(\d+)" name="([^"]+)"/g)) map.set(match[2]!, Number(match[1]));
  return map;
}

function timingOf(slideXml: string): string {
  const match = /<p:timing>[\s\S]*?<\/p:timing>/.exec(slideXml);
  return match ? match[0] : "";
}

function countOf(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

/** Innermost beat wrapper delay preceding a given target's first `spTgt`. */
function beatDelayFor(timing: string, spid: number): number {
  const index = timing.indexOf(`<p:spTgt spid="${spid}"/>`);
  expect(index).toBeGreaterThanOrEqual(0);
  const before = timing.slice(0, index);
  const wrappers = [...before.matchAll(/<p:cTn id="\d+" fill="hold"><p:stCondLst><p:cond delay="(\d+)"\/><\/p:stCondLst>/g)];
  expect(wrappers.length).toBeGreaterThan(0);
  return Number(wrappers[wrappers.length - 1]![1]);
}

function effectBlockFor(timing: string, spid: number): string {
  const marker = `<p:spTgt spid="${spid}"/>`;
  const targetIndex = timing.indexOf(marker);
  expect(targetIndex).toBeGreaterThanOrEqual(0);
  const start = timing.lastIndexOf("<p:par><p:cTn id=", targetIndex);
  const end = timing.indexOf("</p:cTn></p:par>", targetIndex);
  return timing.slice(start, end);
}

describe("PPTX writer · native p:transition", () => {
  let built: BuiltMotionFixture;
  beforeAll(async () => {
    built = await compileToPptx(buildMotionDeck());
  });

  const fragments: Record<string, string> = {
    fade: '<p:transition spd="med"><p:fade/></p:transition>',
    push: '<p:transition spd="med"><p:push dir="l"/></p:transition>',
    wipe: '<p:transition spd="med"><p:wipe dir="l"/></p:transition>',
    cover: '<p:transition spd="med"><p:cover dir="l"/></p:transition>',
    dissolve: '<p:transition spd="med"><p:dissolve/></p:transition>',
    zoom: '<p:transition spd="med"><p:zoom dir="in"/></p:transition>',
  };

  it("emits all six native transitions exactly once per slide after clrMapOvr and before timing", () => {
    expect(SLIDE_TRANSITIONS).toEqual(["fade", "push", "wipe", "cover", "dissolve", "zoom"]);
    const expected = ["fade", "push", "dissolve", "wipe", "cover", "zoom"];
    expected.forEach((type, index) => {
      const slideXml = built.slideXml(index + 1);
      expect(countOf(slideXml, "<p:transition ")).toBe(1);
      expect(slideXml).toContain(fragments[type]!);
      for (const other of expected) if (other !== type) expect(slideXml).not.toContain(fragments[other]!);
      const order = ["</p:cSld>", "<p:clrMapOvr>", "</p:clrMapOvr>", "<p:transition ", "<p:timing>", "</p:sld>"].map((marker) => slideXml.indexOf(marker));
      expect(order.every((value) => value >= 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    });
  });

  it("omits transition and timing on static pages", async () => {
    const doc = defineDeck({ title: "静态页", theme: atelierTheme, language: "zh-CN" }, [
      section("s", {}, [defineSlide({ id: "static" }, [roundRect({ id: "box", box: [72, 72, 240, 120], radius: 12, fill: "accent.base" })])]),
    ]);
    const staticBuilt = await compileToPptx(doc);
    expect(staticBuilt.slideXml(1)).not.toContain("<p:transition");
    expect(staticBuilt.slideXml(1)).not.toContain("<p:timing");
    expect(staticBuilt.scene.pages[0]!.transition).toBeUndefined();
    expect(staticBuilt.scene.pages[0]!.motion).toBeUndefined();
  });

  it("keeps transition-only pages free of p:timing", async () => {
    const doc = defineDeck({ title: "仅切换", theme: atelierTheme, language: "zh-CN" }, [
      section("s", {}, [
        slide({ id: "only-transition", transition: "zoom" }, [roundRect({ id: "box", box: [72, 72, 240, 120], radius: 12, fill: "accent.base" })]),
      ]),
    ]);
    const built2 = await compileToPptx(doc);
    expect(built2.slideXml(1)).toContain(fragments.zoom!);
    expect(built2.slideXml(1)).not.toContain("<p:timing");
  });

  it("rejects unknown transitions instead of emitting malformed XML", () => {
    // Write a minimal hand-crafted scene through the public helper path using a shallow clone.
    const scene = { ...built.scene, pages: [{ ...built.scene.pages[0]!, transition: "explode" as never }] };
    return expect(writePptx(scene, { fonts: { has: () => false } as never, images: new Map() }, { embedFonts: false })).rejects.toBeInstanceOf(
      PptxUnsupportedError,
    );
  });
});

describe("PPTX writer · native p:timing", () => {
  let built: BuiltMotionFixture;
  beforeAll(async () => {
    built = await compileToPptx(buildMotionDeck());
  });

  it("references the native shape ids allocated in the slide spTree, not node ids", () => {
    const slide1 = built.slideXml(1);
    const map = spidByName(slide1);
    const timing = timingOf(slide1);
    expect(timing).not.toBe("");
    for (const name of ["title", "subtitle", "card-left", "card-mid", "card-right", "badge"]) {
      const spid = map.get(name);
      expect(spid, name).toBeTypeOf("number");
      expect(timing).toContain(`<p:spTgt spid="${spid}"/>`);
    }
    // Shape ids include the group root (id 1), so node ids and shape ids cannot be conflated.
    const referenced = new Set([...timing.matchAll(/<p:spTgt spid="(\d+)"\/>/g)].map((match) => Number(match[1])));
    expect([...referenced].sort((a, b) => a - b)).toEqual(
      ["title", "subtitle", "card-left", "card-mid", "card-right", "badge"].map((name) => map.get(name)!).sort((a, b) => a - b),
    );
    expect(referenced.has(1)).toBe(false);
    expect(timing).not.toContain('spid="0"');
  });

  it("writes unique sequential cTn ids and the native tmRoot/mainSeq skeleton", () => {
    for (let i = 1; i <= 6; i++) {
      const timing = timingOf(built.slideXml(i));
      expect(timing).toContain('<p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot">');
      expect(timing).toContain('<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq">');
      expect(timing).toContain('<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>');
      expect(timing).toContain('<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst>');
      const allIds = [...timing.matchAll(/<p:cTn id="(\d+)"/g)].map((m) => Number(m[1]));
      expect(countOf(timing, "<p:cTn")).toBe(allIds.length);
      expect(allIds).toEqual(Array.from({ length: allIds.length }, (_, idx) => idx + 1));
    }
  });

  it("writes entrance effect nodes, filters, keyframes and durations", () => {
    const slide1 = built.slideXml(1);
    const map = spidByName(slide1);
    const timing = timingOf(slide1);

    // fadeIn title: preset 10 entr, visible set + fade filter for 600ms.
    const title = effectBlockFor(timing, map.get("title")!);
    expect(title).toContain('presetID="10" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="clickEffect"');
    expect(title).toContain('<p:set><p:cBhvr><p:cTn id="6" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>');
    expect(title).toContain('<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="7" dur="600"/>');
    expect(title).toContain('<p:strVal val="visible"/>');
    expect(title).toContain('<p:cond delay="0"/></p:stCondLst><p:childTnLst><p:set>');

    // appear subtitle: preset 1, only visibility set, no animation filter; withPrevious + 200ms delay.
    const subtitle = effectBlockFor(timing, map.get("subtitle")!);
    expect(subtitle).toContain('presetID="1" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="withEffect"');
    expect(subtitle).not.toContain("<p:animEffect");
    expect(subtitle).toContain('<p:cond delay="200"/></p:stCondLst><p:childTnLst><p:set>');

    // flyIn card-left from left: preset 2 entr subtype 8, x keyframes from off left edge; afterPrevious + 100ms.
    const left = effectBlockFor(timing, map.get("card-left")!);
    expect(left).toContain('presetID="2" presetClass="entr" presetSubtype="8" fill="hold" grpId="0" nodeType="afterEffect"');
    expect(left).toContain('<p:cond delay="100"/></p:stCondLst><p:childTnLst><p:set>');
    expect(left).toContain("<p:attrName>ppt_x</p:attrName>");
    expect(left).toContain('<p:tav tm="0"><p:val><p:strVal val="0-#ppt_w/2"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_x"/></p:val></p:tav>');
    expect(left).toContain('<p:tav tm="0"><p:val><p:strVal val="#ppt_y"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_y"/></p:val></p:tav>');
    expect(countOf(left, '<p:cBhvr additive="base">')).toBe(2);
    expect(countOf(left, 'dur="600" fill="hold"')).toBe(2);

    // flyIn card-mid from bottom: subtype 4, y from 1+#ppt_h/2.
    const bottom = effectBlockFor(timing, map.get("card-mid")!);
    expect(bottom).toContain('presetID="2" presetClass="entr" presetSubtype="4" fill="hold" grpId="0" nodeType="withEffect"');
    expect(bottom).toContain('<p:strVal val="1+#ppt_h/2"/>');
    expect(bottom).toContain('<p:cond delay="100"/></p:stCondLst><p:childTnLst><p:set>');

    // wipe card-right to the right boundary, 700ms.
    const wipe = effectBlockFor(timing, map.get("card-right")!);
    expect(wipe).toContain('presetID="22" presetClass="entr" presetSubtype="2" fill="hold" grpId="0" nodeType="afterEffect"');
    expect(wipe).toContain('<p:animEffect transition="in" filter="wipe(right)"><p:cBhvr><p:cTn id="');
    expect(wipe).toContain('dur="700"/>');
    expect(wipe).toContain('<p:strVal val="visible"/>');

    // zoom badge: preset 23 entr subtype 16, width/height animate from 0 to full size; clickEffect in second group.
    const zoom = effectBlockFor(timing, map.get("badge")!);
    expect(zoom).toContain('presetID="23" presetClass="entr" presetSubtype="16" fill="hold" grpId="0" nodeType="clickEffect"');
    expect(zoom).toContain('<p:tav tm="0"><p:val><p:fltVal val="0"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_w"/></p:val></p:tav>');
    expect(zoom).toContain('<p:tav tm="0"><p:val><p:fltVal val="0"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_h"/></p:val></p:tav>');
    expect(countOf(timing, 'nodeType="clickEffect"')).toBe(2);
    expect(countOf(timing, 'nodeType="withEffect"')).toBe(2);
    expect(countOf(timing, 'nodeType="afterEffect"')).toBe(2);
  });

  it("schedules click / with previous / after previous beats using full playback spans", () => {
    const slide1 = built.slideXml(1);
    const map = spidByName(slide1);
    const timing = timingOf(slide1);
    // Beat wrappers: group 1 beat at 0 holds title+subtitle; afterPrevious starts at title end (600);
    // card-mid joins that beat (withPrevious); card-right starts when the beat's longest chain ends (1300).
    expect(beatDelayFor(timing, map.get("title")!)).toBe(0);
    expect(beatDelayFor(timing, map.get("subtitle")!)).toBe(0);
    expect(beatDelayFor(timing, map.get("card-left")!)).toBe(600);
    expect(beatDelayFor(timing, map.get("card-mid")!)).toBe(600);
    expect(beatDelayFor(timing, map.get("card-right")!)).toBe(1300);
    // badge opens a fresh click group: its beat restarts at 0.
    expect(beatDelayFor(timing, map.get("badge")!)).toBe(0);
    // Two top-level click groups wait for indefinite click conditions; each beat wrapper is a p:par.
    expect(countOf(timing, '<p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par>')).toBe(2);
    expect(timing).not.toContain('evt="onBegin"');
  });

  it("writes emphasis, exit and motion-path behavior trees with native attributes", () => {
    const slide2 = built.slideXml(2);
    const map2 = spidByName(slide2);
    const t2 = timingOf(slide2);

    const pulse = effectBlockFor(t2, map2.get("pulse-box")!);
    expect(pulse).toContain('presetID="6" presetClass="emph" presetSubtype="0" autoRev="1" fill="hold" grpId="0" nodeType="clickEffect"');
    expect(pulse).toContain('<p:animScale><p:cBhvr><p:cTn id="6" dur="400" fill="hold"/>');
    expect(pulse).toContain('<p:by x="112000" y="112000"/>');

    // grow follows the 800ms pulse playback span (500ms is not enough because autoRev doubles it).
    const grow = effectBlockFor(t2, map2.get("grow-box")!);
    expect(grow).toContain('presetID="6" presetClass="emph" presetSubtype="0" fill="hold" grpId="0" nodeType="afterEffect"');
    expect(grow).not.toContain("autoRev");
    expect(grow).toContain('<p:by x="125000" y="125000"/>');
    expect(grow).toContain('<p:cond delay="100"/></p:stCondLst><p:childTnLst><p:animScale>');
    expect(beatDelayFor(t2, map2.get("grow-box")!)).toBe(800);

    // spin joins grow's beat with its own 50ms delay; 180 degrees = 180 * 60000.
    const spin = effectBlockFor(t2, map2.get("spin-box")!);
    expect(spin).toContain('presetID="8" presetClass="emph" presetSubtype="0" fill="hold" grpId="0" nodeType="withEffect"');
    expect(spin).toContain('<p:animRot by="10800000"><p:cBhvr><p:cTn id="');
    expect(spin).toContain('<p:attrName>r</p:attrName>');
    expect(beatDelayFor(t2, map2.get("spin-box")!)).toBe(800);
    expect(spin).toContain('<p:cond delay="50"/></p:stCondLst><p:childTnLst><p:animRot');

    // fadeOut: filter out first, then hidden set delayed by duration-1.
    const fadeOut = effectBlockFor(t2, map2.get("fade-out-box")!);
    expect(fadeOut).toContain('presetID="10" presetClass="exit" presetSubtype="0" fill="hold" grpId="0" nodeType="clickEffect"');
    expect(fadeOut).toContain('<p:animEffect transition="out" filter="fade"><p:cBhvr><p:cTn id="');
    expect(fadeOut).toContain('dur="500"/>');
    expect(fadeOut).toContain('<p:cTn id="');
    expect(fadeOut).toMatch(/<p:set><p:cBhvr><p:cTn id="\d+" dur="1" fill="hold"><p:stCondLst><p:cond delay="499"\/><\/p:stCondLst><\/p:cTn>/);
    expect(fadeOut).toContain('<p:strVal val="hidden"/>');
    expect(fadeOut.indexOf("<p:animEffect")).toBeLessThan(fadeOut.indexOf("<p:set>"));
    expect(fadeOut).not.toContain('<p:strVal val="visible"/>');

    // flyOut to the right: keyframes move to 1+ppt_w/2, then hide; same beat as fadeOut (withPrevious).
    const flyOut = effectBlockFor(t2, map2.get("fly-out-box")!);
    expect(flyOut).toContain('presetID="2" presetClass="exit" presetSubtype="2" fill="hold" grpId="0" nodeType="withEffect"');
    expect(flyOut).toContain('<p:tav tm="0"><p:val><p:strVal val="ppt_x"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="1+ppt_w/2"/></p:val></p:tav>');
    expect(flyOut).toContain('<p:cond delay="499"/></p:stCondLst>');
    expect(beatDelayFor(t2, map2.get("fly-out-box")!)).toBe(0);

    // wipeOut direction up: filter wipe(up), presetSubtype 1, hide delayed 450-1.
    const wipeOut = effectBlockFor(t2, map2.get("wipe-out-box")!);
    expect(wipeOut).toContain('presetID="22" presetClass="exit" presetSubtype="1" fill="hold" grpId="0" nodeType="afterEffect"');
    expect(wipeOut).toContain('<p:animEffect transition="out" filter="wipe(up)">');
    expect(wipeOut).toContain('<p:cond delay="449"/></p:stCondLst>');
    // fadeOut(500) and flyOut(500) both end at 500, so wipeOut's beat starts at 500 (not 1000).
    expect(beatDelayFor(t2, map2.get("wipe-out-box")!)).toBe(500);

    // zoomOut: native zoom exit expands to 4x then hides.
    const zoomOut = effectBlockFor(t2, map2.get("zoom-out-box")!);
    expect(zoomOut).toContain('presetID="23" presetClass="exit" presetSubtype="16" fill="hold" grpId="0" nodeType="clickEffect"');
    expect(zoomOut).toContain('<p:tav tm="0"><p:val><p:strVal val="ppt_w"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="4*ppt_w"/></p:val></p:tav>');
    expect(zoomOut).toContain('<p:tav tm="0"><p:val><p:strVal val="ppt_h"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="4*ppt_h"/></p:val></p:tav>');
    expect(zoomOut).toContain('<p:cond delay="499"/></p:stCondLst>');

    // disappear: only hidden visibility, instant.
    const disappear = effectBlockFor(t2, map2.get("disappear-box")!);
    expect(disappear).toContain('presetID="1" presetClass="exit" presetSubtype="0" fill="hold" grpId="0" nodeType="withEffect"');
    expect(disappear).toContain('<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:set>');
    expect(disappear).toContain('<p:strVal val="hidden"/>');
    expect(disappear).not.toContain("<p:animEffect");
    expect(beatDelayFor(t2, map2.get("disappear-box")!)).toBe(0);

    // Custom motion paths: presetClass path, presetID 0 (custom), layout-relative animMotion.
    const slide3 = built.slideXml(3);
    const map3 = spidByName(slide3);
    const t3 = timingOf(slide3);
    const line = effectBlockFor(t3, map3.get("mover-line")!);
    expect(line).toContain('presetID="0" presetClass="path" presetSubtype="0" accel="50000" decel="50000" fill="hold" grpId="0" nodeType="clickEffect"');
    expect(line).toContain('<p:animMotion origin="layout" path="M 0 0 L 0.5 0 E" pathEditMode="relative" ptsTypes="">');
    expect(line).toContain('<p:attrName>ppt_x</p:attrName><p:attrName>ppt_y</p:attrName>');
    expect(line).toContain('dur="1200" fill="hold"');
    const curve = effectBlockFor(t3, map3.get("mover-curve")!);
    expect(curve).toContain('presetID="0" presetClass="path" presetSubtype="0" accel="50000" decel="50000" fill="hold" grpId="0" nodeType="afterEffect"');
    expect(curve).toContain('path="M 0 0 C 0.1 -0.15 0.3 -0.15 0.4 0 L 0.45 0.1 E"');
    expect(curve).toContain('dur="1500" fill="hold"');
    expect(beatDelayFor(t3, map3.get("mover-curve")!)).toBe(1200);
  });

  it("auto-starts a leading withPrevious/afterPrevious group via mainSeq onBegin and chains following beats", () => {
    const slide4 = built.slideXml(4);
    const map = spidByName(slide4);
    const timing = timingOf(slide4);
    expect(timing).toContain('<p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>');
    expect(countOf(timing, 'evt="onBegin" delay="0"><p:tn val="2"/>')).toBe(1);
    expect(countOf(timing, 'nodeType="clickEffect"')).toBe(0);
    expect(countOf(timing, 'nodeType="afterEffect"')).toBe(2);
    expect(countOf(timing, 'nodeType="withEffect"')).toBe(1);
    const title = effectBlockFor(timing, map.get("auto-title")!);
    expect(title).toContain('presetID="10" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="afterEffect"');
    expect(beatDelayFor(timing, map.get("auto-title")!)).toBe(0);
    const lead = effectBlockFor(timing, map.get("auto-lead")!);
    expect(lead).toContain('presetID="2" presetClass="entr" presetSubtype="2" fill="hold" grpId="0" nodeType="afterEffect"');
    expect(lead).toContain('<p:strVal val="1+#ppt_w/2"/>');
    expect(beatDelayFor(timing, map.get("auto-lead")!)).toBe(500);
    const note = effectBlockFor(timing, map.get("auto-note")!);
    expect(note).toContain('presetID="6" presetClass="emph" presetSubtype="0" autoRev="1" fill="hold" grpId="0" nodeType="withEffect"');
    // withPrevious after an afterPrevious joins that new beat (start 500), not the previous beat.
    expect(beatDelayFor(timing, map.get("auto-note")!)).toBe(500);
    expect(note).toContain('<p:by x="106000" y="106000"/>');
  });

  it("emits direction variants and default grow/flyOut presets", () => {
    const slide5 = built.slideXml(5);
    const map5 = spidByName(slide5);
    const t5 = timingOf(slide5);
    const top = effectBlockFor(t5, map5.get("fly-top")!);
    expect(top).toContain('presetID="2" presetClass="entr" presetSubtype="1"');
    expect(top).toContain('<p:strVal val="0-#ppt_h/2"/>');
    const right = effectBlockFor(t5, map5.get("fly-right")!);
    expect(right).toContain('presetID="2" presetClass="entr" presetSubtype="2"');
    expect(right).toContain('<p:strVal val="1+#ppt_w/2"/>');
    for (const [name, sub, filter] of [
      ["wipe-up", 1, "wipe(up)"],
      ["wipe-down", 4, "wipe(down)"],
      ["wipe-left", 8, "wipe(left)"],
    ] as const) {
      const block = effectBlockFor(t5, map5.get(name)!);
      expect(block).toContain(`presetID="22" presetClass="entr" presetSubtype="${sub}"`);
      expect(block).toContain(`<p:animEffect transition="in" filter="${filter}">`);
    }
    const exitTop = effectBlockFor(t5, map5.get("fly-out-top")!);
    expect(exitTop).toContain('presetID="2" presetClass="exit" presetSubtype="1"');
    expect(exitTop).toContain('<p:tav tm="100000"><p:val><p:strVal val="0-ppt_h/2"/></p:val></p:tav>');
    const exitLeft = effectBlockFor(t5, map5.get("fly-out-left")!);
    expect(exitLeft).toContain('presetID="2" presetClass="exit" presetSubtype="8"');
    expect(exitLeft).toContain('<p:tav tm="100000"><p:val><p:strVal val="0-ppt_w/2"/></p:val></p:tav>');

    const slide6 = built.slideXml(6);
    const map6 = spidByName(slide6);
    const t6 = timingOf(slide6);
    const growDefault = effectBlockFor(t6, map6.get("grow-default")!);
    expect(growDefault).toContain('presetID="6" presetClass="emph" presetSubtype="0" fill="hold" grpId="0" nodeType="clickEffect"');
    expect(growDefault).toContain('<p:by x="150000" y="150000"/>');
    expect(growDefault).toContain('dur="2000" fill="hold"');
    const flyDefault = effectBlockFor(t6, map6.get("fly-bottom")!);
    expect(flyDefault).toContain('presetID="2" presetClass="entr" presetSubtype="4" fill="hold" grpId="0" nodeType="afterEffect"');
    expect(flyDefault).toContain('<p:strVal val="1+#ppt_h/2"/>');
    const exitBottom = effectBlockFor(t6, map6.get("exit-bottom")!);
    expect(exitBottom).toContain('presetID="2" presetClass="exit" presetSubtype="4" fill="hold" grpId="0" nodeType="clickEffect"');
    expect(exitBottom).toContain('<p:tav tm="100000"><p:val><p:strVal val="1+ppt_h/2"/></p:val></p:tav>');
  });

  it("writes p:bldP only for shape targets (never tables/charts/groups)", async () => {
    const slide1 = built.slideXml(1);
    const map1 = spidByName(slide1);
    const bld1 = /<p:bldLst>[\s\S]*?<\/p:bldLst>/.exec(slide1)![0];
    const expected = ["title", "subtitle", "card-left", "card-mid", "card-right", "badge"].map((name) => map1.get(name)!);
    expect([...bld1.matchAll(/<p:bldP spid="(\d+)" grpId="0" animBg="1"\/>/g)].map((m) => Number(m[1]))).toEqual(expected);
    expect(bld1).toContain("</p:bldLst>");

    const doc = defineDeck({ title: "多类型目标", theme: atelierTheme, language: "zh-CN" }, [
      section("s", {}, [
        slide({ id: "types", animations: [
          motion("s-card", "fadeIn"),
          motion("tbl", "wipe", { start: "afterPrevious" }),
          motion("cht", "grow", { start: "afterPrevious" }),
          motion("s-card", "pulse", { start: "onClick" }),
        ] }, [
          roundRect({ id: "s-card", box: [72, 56, 360, 120], radius: 16, fill: "accent.base" }),
          table([160, 160], [[cell("指标"), cell("值")], [cell("收入"), cell("42")]], { id: "tbl", box: [72, 220, 360, 110], headerRows: 1 }),
          chart({ type: "column", categories: ["Q1", "Q2"], series: [{ name: "增长", values: [3, 5] }] }, { id: "cht", box: [480, 56, 520, 260] }),
        ]),
      ]),
    ]);
    const targetBuilt = await compileToPptx(doc);
    expect(targetBuilt.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    const xml = targetBuilt.slideXml(1);
    const map = spidByName(xml);
    for (const name of ["s-card", "tbl", "cht"]) {
      expect(map.get(name), name).toBeTypeOf("number");
    }
    // Native ids are not consecutive 2..5 when formula AlternateContent/table etc. are involved.
    expect(new Set([map.get("s-card"), map.get("tbl"), map.get("cht")]).size).toBe(3);
    const timing = timingOf(xml);
    for (const name of ["s-card", "tbl", "cht"]) {
      expect(timing).toContain(`<p:spTgt spid="${map.get(name)}"/>`);
      expect(timing).not.toContain(`<p:spTgt spid="${name}"/>`);
    }
    const bld = /<p:bldLst>[\s\S]*?<\/p:bldLst>/.exec(xml);
    expect(bld).not.toBeNull();
    expect(bld![0]).toBe(`<p:bldLst><p:bldP spid="${map.get("s-card")}" grpId="0" animBg="1"/></p:bldLst>`);
    const t = timing;
    expect(t).toContain('presetID="6" presetClass="emph"'); // grow
    expect(t).not.toContain("<p:animMotion");
  });
});

describe("PPTX writer · timing boundary validation and determinism", () => {
  const base: ResolvedMotion = { target: "a", effect: "fadeIn", start: "onClick", duration: 500, delay: 0, span: 500 };
  const targets = new Map<string, MotionTargetInfo>([["a", { shapeId: 2, buildable: true }]]);

  it("returns an empty string for no animations and is deterministic", () => {
    expect(timingXml([], targets)).toBe("");
    const once = timingXml([base, { ...base, effect: "wipe", start: "afterPrevious", duration: 700, span: 700, direction: "up" }], targets);
    const twice = timingXml([base, { ...base, effect: "wipe", start: "afterPrevious", duration: 700, span: 700, direction: "up" }], targets);
    expect(once).toBe(twice);
    expect(once).toContain('filter="wipe(up)"');
  });

  it("throws PptxUnsupportedError for unresolved targets, unknown effects or malformed parameters", () => {
    const cases: Array<[string, ResolvedMotion[], Map<string, MotionTargetInfo>]> = [
      ["missing target", [{ ...base, target: "gone" }], targets],
      ["empty target", [{ ...base, target: "" }], targets],
      ["unknown effect", [{ ...base, effect: "explode" as never }], targets],
      ["zero duration", [{ ...base, duration: 0 }], targets],
      ["NaN delay", [{ ...base, delay: Number.NaN }], targets],
      ["bad direction", [{ ...base, effect: "wipe", direction: "sideways" as never }], targets],
      ["bad pulse scale", [{ ...base, effect: "pulse", scale: 1 }], targets],
      ["grow scale 1", [{ ...base, effect: "grow", scale: 1 }], targets],
      ["zero spin", [{ ...base, effect: "spin", degrees: 0 }], targets],
      ["missing pathData", [{ ...base, effect: "motionPath" }], targets],
      ["malformed pathData", [{ ...base, effect: "motionPath", pathData: 'M 0 0 L 0.2 0"/><x E' }], targets],
    ];
    for (const [name, animations, map] of cases) {
      expect(() => timingXml(animations, map), name).toThrow(PptxUnsupportedError);
    }
  });
});
