import { beforeAll, describe, expect, it } from "vitest";
import * as S from "@faslide/sdk";
import { compileDeck } from "@faslide/compiler";
import type { FontRegistry } from "@faslide/fonts";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { writePptx } from "@faslide/pptx";
import { COLORS, createTestFonts } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = S.defineTheme({
  id: "transition-pptx-test", colors: { ...COLORS }, fonts: { heading: "Source Han Serif CN", body: "MiSans" } });

function deckOfTransition(transition: unknown) {
  return S.definePresentation({
    title: "Transition",
    theme,
    sections: [
      S.defineSection({
        slides: [
          S.defineSlide({
            id: "page",
            transition: transition as any,
            children: [S.rect({ id: "r", frame: [0, 0, 100, 100], style: { fill: theme.colors.primary } })],
          }),
        ],
      }),
    ],
  });
}

async function compileTransition(transition: unknown) {
  const result = await compileDeck(deckOfTransition(transition), { fonts });
  const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
  return { result, xml: strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!) };
}

const P14 = "http://schemas.microsoft.com/office/powerpoint/2010/main";
const P159 = "http://schemas.microsoft.com/office/powerpoint/2015/09/main";

describe("slide transitions", () => {
  it("writes classic transitions with the default 500 ms duration", async () => {
    const { result, xml } = await compileTransition({ effect: "fade" });
    expect(result.diagnostics).toEqual([]);
    expect(result.scene.pages[0]!.transition).toEqual({ effect: "fade", duration: 500 });
    expect(xml).toContain(`<p:transition p14:dur="500" xmlns:p14="${P14}"><p:fade/></p:transition>`);
  });

  it("writes explicit duration and auto-advance delay", async () => {
    const { xml } = await compileTransition({ effect: "push", duration: 1200, advanceAfter: 2500 });
    expect(xml).toContain(`<p:transition p14:dur="1200" advTm="2500" xmlns:p14="${P14}"><p:push dir="l"/></p:transition>`);
  });

  it("writes morph as an Office 2015 extension with a fade fallback", async () => {
    const { result, xml } = await compileTransition({ effect: "morph", duration: 850, advanceAfter: 900 });
    expect(result.diagnostics).toEqual([]);
    expect(xml).toContain(
      `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">` +
        `<mc:Choice xmlns:p159="${P159}" Requires="p159">` +
        `<p:transition p14:dur="850" advTm="900" xmlns:p14="${P14}"><p159:morph option="byObject"/></p:transition>` +
        `</mc:Choice>` +
        `<mc:Fallback><p:transition spd="med" advTm="900"><p:fade/></p:transition></mc:Fallback>` +
        `</mc:AlternateContent>`,
    );
    expect(result.capabilities.items).toContainEqual({
      id: "transition.morph",
      level: "native",
      pageId: "page",
      minimumPowerPoint: "2019",
      fallback: "fade",
    });
  });

  it("defaults morph to 2000 ms and supports word matching", async () => {
    const { result, xml } = await compileTransition({ effect: "morph", by: "word" });
    expect(result.scene.pages[0]!.transition).toEqual({ effect: "morph", duration: 2000, by: "word" });
    expect(xml).toContain('p14:dur="2000"');
    expect(xml).toContain('<p159:morph option="byWord"/>');
  });

  it("rejects invalid transitions with structured diagnostics", async () => {
    const cases: Array<[unknown, string]> = [
      ["fade", "TRANSITION_UNSUPPORTED"],
      [{ effect: "spin" }, "TRANSITION_UNSUPPORTED"],
      [{ effect: "fade", duration: 0 }, "TRANSITION_PARAM_INVALID"],
      [{ effect: "fade", advanceAfter: -5 }, "TRANSITION_PARAM_INVALID"],
      [{ effect: "fade", by: "word" }, "TRANSITION_PARAM_INVALID"],
      [{ effect: "morph", by: "line" }, "TRANSITION_PARAM_INVALID"],
    ];
    for (const [transition, code] of cases) {
      const result = await compileDeck(deckOfTransition(transition), { fonts });
      expect(result.diagnostics.map((item) => item.code), JSON.stringify(transition)).toContain(code);
    }
  });
});
