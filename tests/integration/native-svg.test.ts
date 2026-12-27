import { beforeAll, describe, expect, it } from "vitest";
import * as SDK from "@faslide/sdk";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import type { FontRegistry } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = SDK.Theme({ colors: { ...COLORS } });
const SVG = new TextEncoder().encode(
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">' +
  '<defs><linearGradient id="g"><stop stop-color="#1F3A93"/><stop offset="1" stop-color="#8A4B0F"/></linearGradient></defs>' +
  '<path d="M0 180L160 0l160 180z" fill="url(#g)"/></svg>',
);

describe("native SVG pictures", () => {
  it("embeds SVG-only media with the canonical svgBlip extension", async () => {
    const assetId = "assets/vector.svg";
    const asset = { id: assetId, kind: "image" as const, bytes: SVG, mime: "image/svg+xml", width: 320, height: 180, hash: "svg" };
    const result = await compileOk(theme, [
      SDK.picture({ id: "vector", src: assetId, frame: [40, 40, 320, 180], opacity: 0.5, alt: "Vector triangle" }),
    ], { fonts, assets: new Map([[assetId, asset]]) });

    expect(result.scene.assets.images[assetId]).toMatchObject({ mime: "image/svg+xml", width: 320, height: 180 });
    expect(result.capabilities.items.map((item) => item.id)).toContain("image.svg");

    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const files = unzipSync(bytes);
    expect(Object.keys(files).filter((path) => path.startsWith("ppt/media/"))).toEqual(["ppt/media/image1.svg"]);
    expect(strFromU8(files["[Content_Types].xml"]!)).toContain('Extension="svg" ContentType="image/svg+xml"');
    expect(strFromU8(files["ppt/slides/_rels/slide1.xml.rels"]!)).toContain('Target="../media/image1.svg"');

    const slide = strFromU8(files["ppt/slides/slide1.xml"]!);
    expect(slide).toContain("<asvg:svgBlip");
    expect(slide).toContain('uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"');
    expect(slide).toContain('<a:alphaModFix amt="50000"/>');
    expect(slide).not.toMatch(/<a:blip[^>]*r:embed=/);
  });
});
