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
  id: "font-embedding-test",
  name: "Embedding",
  colors: { ...COLORS },
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
  textStyles: {
    title: { fontFamily: "heading", fontSize: 40, lineHeight: 1.2, color: "text" },
    note: { fontFamily: "body", fontSize: 20, lineHeight: 1.4, color: "text" },
  },
});

async function exportDeck(mode?: "none" | "subset" | "full") {
  const spec = S.definePresentation({
    title: "Embedding",
    theme,
    ...(mode ? { fontEmbedding: mode } : {}),
    sections: [S.defineSection({ id: "s", slides: [S.defineSlide({ id: "p", children: [
      S.text({ id: "title", frame: [80, 80, 900, 100], text: "Embedded fonts", textStyle: theme.textStyles.title }),
    ] })] })],
  });
  const result = await compileDeck(spec, { fonts, assets: new Map() });
  expect(result.diagnostics).toEqual([]);
  const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
  return { scene: result.scene, zip: unzipSync(bytes) };
}

function fontParts(zip: Record<string, Uint8Array>): string[] {
  return Object.keys(zip).filter((name) => name.startsWith("ppt/fonts/"));
}

function eotFlags(bytes: Uint8Array): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(12, true);
}

describe("deck-level font embedding", () => {
  it("defaults to subsetting only the faces used by Scene and accepts explicit subset", async () => {
    for (const mode of [undefined, "subset"] as const) {
      const { scene, zip } = await exportDeck(mode);
      expect(scene.fontEmbedding).toBe("subset");
      expect(fontParts(zip)).toEqual(["ppt/fonts/font1.fntdata"]);
      const payload = zip["ppt/fonts/font1.fntdata"]!;
      expect(eotFlags(payload)).toBe(0x5);
      const presentation = strFromU8(zip["ppt/presentation.xml"]!);
      expect(presentation).toContain('embedTrueTypeFonts="1"');
      expect(presentation).toContain('saveSubsetFonts="1"');
    }
  });

  it("omits embedding for none, embeds full faces for full, and rejects unknown modes", async () => {
    const none = await exportDeck("none");
    expect(fontParts(none.zip)).toEqual([]);
    expect(strFromU8(none.zip["ppt/presentation.xml"]!)).not.toContain("embeddedFontLst");

    const full = await exportDeck("full");
    expect(fontParts(full.zip)).toEqual(["ppt/fonts/font1.fntdata"]);
    expect(eotFlags(full.zip["ppt/fonts/font1.fntdata"]!)).toBe(0x4);

    const invalid = await compileDeck(S.definePresentation({ title: "Invalid", theme, fontEmbedding: "all" as any, sections: [] }), { fonts });
    expect(invalid.diagnostics.map((item) => item.code)).toContain("DOC_INVALID");
  });
});
