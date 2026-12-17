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
  name: "Embedding",
  colors: { ...COLORS },
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
  textStyles: {
    title: { font: "heading", size: 40, lineHeight: 1.2, color: "text" },
    note: { font: "body", size: 20, lineHeight: 1.4, color: "text" },
  },
});

async function exportDeck(mode?: "none" | "subset" | "full") {
  const spec = S.defineDeck({
    title: "Embedding",
    theme,
    ...(mode ? { fontEmbedding: mode } : {}),
    sections: [S.section({ id: "s", slides: [S.slide({ id: "p", children: [
      S.text({ id: "title", box: [80, 80, 900, 100], text: "Embedded fonts", style: theme.textStyles.title }),
    ] })] })],
  });
  const result = await compileDeck(spec, { fonts, assets: new Map() });
  expect(result.diagnostics).toEqual([]);
  const bytes = await writePptx(result.scene, { fonts, images: new Map() }, { deterministic: true });
  return { scene: result.scene, zip: unzipSync(bytes) };
}

function fontParts(zip: Record<string, Uint8Array>): string[] {
  return Object.keys(zip).filter((name) => name.startsWith("ppt/fonts/"));
}

function eotFlags(bytes: Uint8Array): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(12, true);
}

describe("deck-level font embedding", () => {
  it("defaults to subsetting only the faces used by Scene and accepts an explicit subset", async () => {
    for (const mode of [undefined, "subset"] as const) {
      const { scene, zip } = await exportDeck(mode);
      expect(scene.fontEmbedding).toBe("subset");
      expect(fontParts(zip)).toEqual(["ppt/fonts/font1.fntdata"]);
      const payload = zip["ppt/fonts/font1.fntdata"]!;
      expect(eotFlags(payload)).toBe(0x5);
      expect(payload[payload.length - new DataView(payload.buffer, payload.byteOffset, payload.byteLength).getUint32(4, true)]).toBe(3);
      const presentation = strFromU8(zip["ppt/presentation.xml"]!);
      expect(presentation).toContain('embedTrueTypeFonts="1"');
      expect(presentation).toContain('saveSubsetFonts="1"');
    }
  });

  it("omits embedding for none, embeds full faces for full, and rejects unknown modes", async () => {
    const none = await exportDeck("none");
    expect(fontParts(none.zip)).toEqual([]);
    const nonePresentation = strFromU8(none.zip["ppt/presentation.xml"]!);
    expect(nonePresentation).not.toContain("embeddedFontLst");
    expect(nonePresentation).not.toContain("embedTrueTypeFonts");

    const full = await exportDeck("full");
    expect(fontParts(full.zip)).toEqual(["ppt/fonts/font1.fntdata"]);
    expect(eotFlags(full.zip["ppt/fonts/font1.fntdata"]!)).toBe(0x4);
    expect(strFromU8(full.zip["ppt/presentation.xml"]!)).toContain("embeddedFontLst");

    const invalid = await compileDeck(S.defineDeck({ title: "Invalid", theme, fontEmbedding: "all" as any, sections: [] }), { fonts });
    expect(invalid.diagnostics.map((item) => item.code)).toContain("DOC_INVALID");
    expect(invalid.diagnostics.some((item) => item.message.includes("fontEmbedding"))).toBe(true);
  });
});
