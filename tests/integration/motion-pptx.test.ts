import { beforeAll, describe, expect, it } from "vitest";
import * as S from "@faslide/sdk";
import { compileDeck } from "@faslide/compiler";
import type { FontRegistry } from "@faslide/fonts";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts, deckOf } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = S.defineTheme({
  id: "motion-pptx-test",
  colors: { ...COLORS, blue: "#1D4ED8" },
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
});

async function slideXml(children: S.AuthorChild): Promise<string> {
  const result = await compileOk(theme, children, { fonts });
  const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
  return strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
}

function rect(id: string, animation?: S.AnimationSpec | S.AnimationSpec[], text?: string) {
  return S.rect({
    id,
    frame: [100, 100, 200, 80],
    style: { fill: theme.colors.primary },
    ...(text ? { textFrame: { text } } : {}),
    ...(animation ? { animation } : {}),
  });
}

describe("object animation XML", () => {
  it("writes PowerPoint preset metadata and behaviors for entrance and exit presets", async () => {
    const xml = await slideXml([
      rect("appear", { effect: "appear" }),
      rect("disappear", { effect: "disappear" }),
      rect("fade-in", { effect: "fade" }),
      rect("fade-out", { effect: "fade", category: "exit" }),
      rect("fly-top", { effect: "flyIn", from: "top" }),
      rect("fly-out", { effect: "flyOut", to: "left" }),
      rect("float-in", { effect: "floatIn" }),
      rect("split", { effect: "split", orientation: "horizontal", variant: "out" }),
      rect("split-out", { effect: "split", category: "exit" }),
      rect("wipe", { effect: "wipe" }),
      rect("wipe-out", { effect: "wipe", category: "exit", from: "right" }),
      rect("wheel", { effect: "wheel", spokes: 4 }),
      rect("zoom", { effect: "zoom" }),
      rect("zoom-out", { effect: "zoom", category: "exit" }),
    ]);
    expect(xml).toContain('presetID="1" presetClass="entr" presetSubtype="0"');
    expect(xml).toContain('presetID="1" presetClass="exit" presetSubtype="0"');
    expect(xml).toContain('presetID="10" presetClass="entr" presetSubtype="0"');
    expect(xml).toContain('presetID="10" presetClass="exit" presetSubtype="0"');
    expect(xml).toContain('presetID="2" presetClass="entr" presetSubtype="1"');
    expect(xml).toContain('presetID="2" presetClass="exit" presetSubtype="8"');
    expect(xml).toContain('presetID="30" presetClass="entr" presetSubtype="0"');
    expect(xml).toContain('presetID="16" presetClass="entr" presetSubtype="42"');
    expect(xml).toContain('presetID="16" presetClass="exit" presetSubtype="21"');
    expect(xml).toContain('presetID="22" presetClass="entr" presetSubtype="4"');
    expect(xml).toContain('presetID="22" presetClass="exit" presetSubtype="2"');
    expect(xml).toContain('presetID="21" presetClass="entr" presetSubtype="4"');
    expect(xml).toContain('presetID="23" presetClass="entr" presetSubtype="16"');
    expect(xml).toContain('presetID="23" presetClass="exit" presetSubtype="16"');
    expect(xml).toContain('<p:animEffect transition="in" filter="fade">');
    expect(xml).toContain('<p:animEffect transition="out" filter="fade">');
    expect(xml).toContain('val="0-#ppt_h/2"');
    expect(xml).toContain('val="0-ppt_w/2"');
    expect(xml).toContain('val="#ppt_y+0.1"');
    expect(xml).toContain('filter="barn(outHorizontal)"');
    expect(xml).toContain('filter="barn(inVertical)"');
    expect(xml).toContain('filter="wipe(down)"');
    expect(xml).toContain('filter="wipe(right)"');
    expect(xml).toContain('filter="wheel(4)"');
    expect(xml).toContain('<p:fltVal val="0"/>');
    expect(xml).toContain('val="4*ppt_w"');
    // exit effects hide the shape one millisecond before the effect ends
    expect(xml).toContain('<p:cond delay="499"/>');
  });

  it("writes emphasis presets with PowerPoint preset metadata and behaviors", async () => {
    const xml = await slideXml([
      rect("pulse", { effect: "pulse" }),
      rect("teeter", { effect: "teeter" }),
      rect("spin", { effect: "spin" }),
      rect("grow", { effect: "growShrink", scale: 2 }),
      rect("transparency", { effect: "transparency" }),
      rect("fill", { effect: "fillColor", color: theme.colors.primary }),
      rect("font", { effect: "fontColor", color: theme.colors.accent }, "Hello"),
      rect("blink", { effect: "blink" }),
    ]);
    expect(xml).toContain('presetID="6" presetClass="emph" presetSubtype="0" autoRev="1"');
    expect(xml).toContain('by x="108000" y="108000"');
    expect(xml).toContain('by x="200000" y="200000"');
    expect(xml).toContain('presetID="32" presetClass="emph" presetSubtype="0"');
    expect(xml).toContain('<p:animRot by="120000">');
    expect(xml).toContain('<p:cond delay="200"/>');
    expect(xml).toContain('presetID="8" presetClass="emph" presetSubtype="0"');
    expect(xml).toContain('by="21600000"');
    expect(xml).toContain('presetID="9" presetClass="emph" presetSubtype="0"');
    expect(xml).toContain("<p:attrName>style.opacity</p:attrName>");
    expect(xml).toContain('<p:strVal val="0.5"/>');
    expect(xml).toContain('presetID="1" presetClass="emph" presetSubtype="2"');
    expect(xml).toContain('<a:srgbClr val="1F3A93"/>');
    expect(xml).toContain("<p:attrName>fill.type</p:attrName>");
    expect(xml).toContain("<p:attrName>fill.on</p:attrName>");
    expect(xml).toContain('presetID="3" presetClass="emph" presetSubtype="2"');
    expect(xml).toContain('<p:attrName>style.color</p:attrName>');
    expect(xml).toContain('<a:srgbClr val="8A4B0F"/>');
    expect(xml).toContain('override="childStyle"');
    expect(xml).toContain('presetID="11" presetClass="emph" presetSubtype="0"');
    expect(xml).toContain('calcmode="discrete" valueType="str"');
  });

  it("writes motion path presets, timing options and repeat counts", async () => {
    const xml = await slideXml([
      rect("custom", { effect: "motionPath", path: { type: "custom", segments: [{ type: "L", x: 320, y: 0 }] } }),
      rect("line", { effect: "motionPath", path: { type: "line", direction: "right", distance: 320 }, duration: 800, easing: { accel: 0.3, decel: 0.2 } }),
      rect("loop", { effect: "motionPath", path: { type: "circle", radius: 80 }, repeat: 2, autoReverse: true, rewind: true, delay: 250 }),
      rect("repeat", { effect: "spin", repeat: "untilEndOfSlide" }),
    ]);
    expect(xml).toContain('presetID="0" presetClass="path" presetSubtype="0"');
    expect(xml).toContain('path="M 0 0 L 0.25 0 E"');
    expect(xml).toContain('accel="30000" decel="20000"');
    expect(xml).toContain('repeatCount="2000"');
    expect(xml).toContain('repeatCount="indefinite"');
    expect(xml).toContain('autoRev="1"');
    expect(xml).toContain('fill="remove"');
    expect(xml).toContain('<p:cond delay="250"/>');
  });

  it("schedules click groups, withPrevious beats and afterPrevious chains", async () => {
    const xml = await slideXml([
      rect("a", { effect: "fade", duration: 500 }),
      rect("b", { effect: "flyIn", start: "withPrevious" }),
      rect("c", { effect: "spin", start: "afterPrevious", duration: 300 }),
    ]);
    expect(xml).toContain('nodeType="clickEffect"');
    expect(xml).toContain('nodeType="withEffect"');
    expect(xml).toContain('nodeType="afterEffect"');
    expect(xml).toContain('<p:stCondLst><p:cond delay="500"/></p:stCondLst>');
    expect(xml).not.toContain('evt="onBegin"');
    expect(xml.match(/<p:bldP /g)).toHaveLength(3);
  });

  it("writes grpId only on the first effect of each shape", async () => {
    const xml = await slideXml([
      rect("two", [
        { effect: "motionPath", path: { type: "line", direction: "right", distance: 200 }, duration: 800, start: "withPrevious" },
        { effect: "fillColor", color: theme.colors.accent!, duration: 500, start: "withPrevious" },
      ]),
    ]);
    const effectTags = [...xml.matchAll(/<p:cTn id="\d+" presetID="[^"]+"[^>]*>/g)].map((match) => match[0]);
    expect(effectTags).toHaveLength(2);
    expect(effectTags[0]).toContain('grpId="0"');
    expect(effectTags[1]).not.toContain("grpId");
  });

  it("starts a leading withPrevious effect automatically", async () => {
    const xml = await slideXml([rect("a", { effect: "fade", start: "withPrevious" })]);
    expect(xml).toContain('<p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>');
    expect(xml).toContain('nodeType="withEffect"');
  });

  it("resolves theme colors, defaults and spans into the Scene timeline", async () => {
    const result = await compileOk(theme, [
      rect("a", { effect: "fillColor", color: theme.colors.accent }),
      rect("b", { effect: "wipe", start: "withPrevious", repeat: 2, autoReverse: true, easing: { accel: 0.25 } }),
    ], { fonts });
    const effects = result.scene.pages[0]!.motion!.groups[0]!.beats[0]!.effects;
    expect(effects[0]!.motion).toMatchObject({
      effect: "fillColor",
      params: { color: "#8a4b0f" },
      duration: 2000,
      repeat: 1,
      autoReverse: false,
      span: 2000,
    });
    expect(effects[1]!.motion).toMatchObject({
      effect: "wipe",
      params: { category: "entrance", from: "bottom" },
      duration: 500,
      repeat: 2,
      autoReverse: true,
      span: 2000,
      easing: { accel: 0.25, decel: 0 },
    });
  });

  it("reports structured diagnostics for invalid animations and targets", async () => {
    const codes = async (children: S.AuthorChild): Promise<string[]> =>
      (await compileDeck(deckOf(theme, children), { fonts })).diagnostics.map((item) => item.code);
    expect(await codes([rect("x", { effect: "wobble" } as any)])).toContain("MOTION_EFFECT_UNSUPPORTED");
    expect(await codes([rect("x", { effect: "wheel", spokes: 12 } as any)])).toContain("MOTION_PARAM_INVALID");
    expect(await codes([rect("x", { effect: "fade", category: "sideways" } as any)])).toContain("MOTION_PARAM_INVALID");
    expect(await codes([rect("x", { effect: "appear", duration: 300 } as any)])).toContain("MOTION_PARAM_INVALID");
    expect(await codes([rect("x", { effect: "pulse", autoReverse: true } as any)])).toContain("MOTION_PARAM_INVALID");
    expect(await codes([rect("x", { effect: "motionPath", path: { type: "line", direction: "up", distance: 0 } } as any)])).toContain("MOTION_PARAM_INVALID");
    expect(await codes([rect("x", { effect: "fontColor", color: "#FF0000" })])).toContain("MOTION_TARGET_UNSUPPORTED");
    expect(
      await codes([
        S.group({
          id: "g",
          frame: [0, 0, 100, 100],
          animation: { effect: "fade" },
          children: [S.rect({ id: "kid", frame: [0, 0, 20, 20], style: { fill: theme.colors.primary }, animation: { effect: "fade" } })],
        }),
      ]),
    ).toContain("MOTION_TARGET_UNSUPPORTED");
    expect(await codes([S.container({ frame: [0, 0, 100, 80], display: "flex", animation: { effect: "fade" }, children: [] } as any)])).toContain("MOTION_TARGET_UNSUPPORTED");
    expect(await codes([S.equation({ frame: [0, 0, 160, 60], latex: "x^2", animation: { effect: "fade" } } as any)])).toContain("MOTION_TARGET_UNSUPPORTED");
  });
});
