import { describe, expect, it } from "vitest";
import { loadFontRegistry } from "@faslide/fonts";
import {
  FACES,
  sha256Hex,
  TINY_DISPLAY_TTF,
  TINY_FACE_BYTES,
  TINY_TTF,
} from "../../support/fonts";

describe("font registry loading", () => {
  it("loads caller-supplied faces with parsed metadata and honors custom sources", async () => {
    const registry = await loadFontRegistry(FACES, async (source) => TINY_FACE_BYTES[source]);
    expect(registry.faceIds()).toEqual(["display", "body"]);
    expect(registry.has("display")).toBe(true);
    expect(registry.has("missing")).toBe(false);
    expect(() => registry.get("missing")).toThrow();
    const display = registry.get("display");
    expect(display).toMatchObject({
      familyName: "Tiny Display",
      subfamilyName: "Regular",
      unitsPerEm: 1000,
      ascent: 800,
      descent: -200,
      lineGap: 100,
      opticalCenterRatio: 0.35,
      legacyKern: false,
      fsType: 8,
      embeddable: true,
    });
    expect(display.def).toMatchObject({ id: "display", weight: 700, source: FACES[0]!.source });
    expect(display.hash).toBe(sha256Hex(display.bytes));
    expect(display.bytes).toEqual(TINY_DISPLAY_TTF);
    const body = registry.get("body");
    expect(body).toMatchObject({ familyName: "Tiny Sans", fsType: 0, embeddable: true });
    expect(body.hash).toBe(sha256Hex(TINY_TTF));

    const seen: string[] = [];
    const custom = await loadFontRegistry(
      [{ ...FACES[0]!, id: "custom", source: "fonts/Display.ttf" }],
      async (source) => {
        seen.push(source);
        return TINY_DISPLAY_TTF;
      },
    );
    expect(seen).toEqual(["fonts/Display.ttf"]);
    expect(custom.get("custom").familyName).toBe("Tiny Display");
  });

  it("rejects missing loaders, failed loads, malformed faces and corrupt font bytes", async () => {
    await expect(loadFontRegistry(FACES)).rejects.toThrow();
    await expect(
      loadFontRegistry([{ ...FACES[0]!, id: "missing", source: "fonts/missing.ttf" }], async () => null),
    ).rejects.toThrow();
    await expect(loadFontRegistry({ alias: FACES[0]! })).rejects.toThrow();
    await expect(loadFontRegistry([FACES[0]!, { ...FACES[1]!, id: "display" }])).rejects.toThrow();
    await expect(
      loadFontRegistry([{ ...FACES[0]!, format: "woff2" as "ttf" }], async () => TINY_TTF),
    ).rejects.toThrow();

    // One failing face rejects the whole registry; it is never silently skipped.
    const loader = async (source: string) => (source === FACES[1]!.source ? TINY_TTF : null);
    await expect(
      loadFontRegistry([FACES[1]!, { ...FACES[0]!, id: "second", source: "fonts/second.ttf" }], loader),
    ).rejects.toThrow();

    const ttcf = new Uint8Array(16);
    ttcf.set([0x74, 0x74, 0x63, 0x66], 0);
    for (const bytes of [new Uint8Array(), TINY_TTF.slice(0, 200), ttcf]) {
      await expect(
        loadFontRegistry([{ ...FACES[0]!, id: "bad", source: "fonts/bad.ttf" }], async () => bytes),
      ).rejects.toThrow();
    }
  });
});
