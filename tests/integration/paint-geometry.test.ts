import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { compileDeck } from "@faslide/compiler";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import type { FontRegistry } from "@faslide/fonts";
import type { AssetTable } from "@faslide/ir";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = SDK.defineTheme({
  id: "paint-geometry-test",
  colors: { ...COLORS },
  textStyles: { body: { fontFamily: "body", fontSize: 16, lineHeight: 1.4, color: "text" } },
});

describe("PowerPoint paint / geometry parity (compiler + pptx)", () => {
  it("distributes group opacity into descendants and keeps the group itself opaque", async () => {
    const result = await compileOk(theme, [
      SDK.group({
        id: "g",
        frame: [0, 0, 200, 200],
        opacity: 0.5,
        children: [
          SDK.rect({ id: "a", frame: [0, 0, 100, 100], opacity: 0.8, style: { fill: COLORS.primary } }),
          SDK.group({ id: "inner", frame: [0, 0, 100, 100], opacity: 0.5, children: [
            SDK.rect({ id: "b", frame: [0, 0, 50, 50], style: { fill: COLORS.accent } }),
          ] }),
        ],
      }),
    ], { fonts });
    const group = result.scene.pages[0]!.nodes[0] as any;
    expect(group.opacity).toBe(1);
    expect(group.children[0].opacity).toBeCloseTo(0.4, 6);
    expect(group.children[1].opacity).toBe(1);
    expect(group.children[1].children[0].opacity).toBeCloseTo(0.25, 6);
  });

  it("resolves background image cover/contain once and writes background opacity without squaring it", async () => {
    const assetId = "bg";
    const assets: AssetTable = new Map([[assetId, { id: assetId, kind: "image", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), mime: "image/png", width: 2000, height: 1000, hash: "bg" }]]);
    const deck = SDK.definePresentation({
      title: "bg",
      theme,
      sections: [SDK.defineSection({
        id: "main",
        slides: [
          SDK.defineSlide({ id: "cover", background: { src: assetId, objectFit: "cover" }, children: [SDK.rect({ frame: [0, 0, 10, 10], style: { fill: COLORS.primary } })] }),
          SDK.defineSlide({ id: "contain", background: { src: assetId, objectFit: "contain" }, children: [SDK.rect({ frame: [0, 0, 10, 10], style: { fill: COLORS.primary } })] }),
          SDK.defineSlide({ id: "opacity", background: { color: "#000000", opacity: 0.5 }, children: [SDK.rect({ frame: [0, 0, 10, 10], style: { fill: COLORS.primary } })] }),
        ],
      })],
    });
    const compiled = await compileDeck(deck, { fonts, assets });
    const [coverLayer, containLayer] = compiled.scene.pages.map((page) => page.background[0] as any);
    expect(coverLayer.frame).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
    expect(coverLayer.crop.left).toBeCloseTo((1 - 1280 / 720 / 2) / 2, 6);
    expect(coverLayer.crop.right).toBeCloseTo((1 - 1280 / 720 / 2) / 2, 6);
    expect(containLayer.frame).toEqual({ x: 0, y: 40, width: 1280, height: 640 });
    expect(containLayer.crop).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });

    const { bytes } = await writePptx({ scene: compiled.scene, assets: compiled.assets, fonts }, { deterministic: true });
    const zip = unzipSync(bytes);
    const slide3 = strFromU8(zip["ppt/slides/slide3.xml"]!);
    expect(slide3).toContain('<a:srgbClr val="000000"><a:alpha val="50000"/></a:srgbClr>');
  });

  it("keeps custom dash units as 1/1000 % of the line width", async () => {
    const result = await compileOk(theme, [
      SDK.rect({ id: "dash", frame: [0, 0, 100, 100], style: { fill: "none", stroke: { color: COLORS.primary, width: 2, dasharray: "8 5" } } }),
    ], { fonts });
    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const slide = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(slide).toContain('<a:custDash><a:ds d="400000" sp="250000"/></a:custDash>');
  });
});
