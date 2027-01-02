import { resolve } from "node:path";
import * as SDK from "@faslide/sdk";
import { compileDeck, type Compilation } from "@faslide/compiler";
import { loadFontRegistry, type FontFaceDef, type FontRegistry } from "@faslide/fonts";
import type { AssetTable } from "@faslide/ir";

import { TINY_DISPLAY_TTF, TINY_TTF } from "./fonts";

export const FIXTURE = resolve("tests/fixtures/projects/multifile-deck");
export const FUNCTION_FIXTURE = resolve("tests/fixtures/projects/function-deck");
export const BROKEN_FIXTURE = resolve("tests/fixtures/projects/overflow-deck");
export const INVALID_FIXTURE = resolve("tests/fixtures/projects/invalid-deck");

export const COLORS = {
  background: "#FFFFFF",
  surface: "#FFFFFF",
  text: "#111827",
  muted: "#52606D",
  primary: "#1F3A93",
  onPrimary: "#FFFFFF",
  border: "#D7DDE8",
  accent: "#8A4B0F",
  positive: "#15803D",
  warning: "#B45309",
  danger: "#B42318",
  info: "#1D4ED8",
} as const;

/**
 * The compiler's neutral baseline always resolves to `lib.MiSans-Regular`; the fixture theme
 * also uses Source Han Serif CN. Serve both from in-memory TTF fixtures so tests never depend
 * on the developer's font cache or the network.
 */
const LIBRARY_FACES: Record<string, FontFaceDef> = {
  "lib.MiSans-Regular": {
    id: "lib.MiSans-Regular",
    family: "MiSans",
    weight: 330,
    style: "normal",
    format: "ttf",
    source: "builtin:MiSans-Regular.ttf",
    embed: true,
  },
  "lib.SourceHanSerifCN": {
    id: "lib.SourceHanSerifCN",
    family: "Source Han Serif CN",
    weight: 400,
    style: "normal",
    format: "ttf",
    source: "builtin:SourceHanSerifCN.ttf",
    embed: true,
  },
};

export async function createTestFonts(): Promise<FontRegistry> {
  return loadFontRegistry(Object.values(LIBRARY_FACES), async (source) =>
    source === LIBRARY_FACES["lib.SourceHanSerifCN"]!.source ? TINY_DISPLAY_TTF : TINY_TTF,
  );
}

export function deckOf(theme: SDK.Theme, children: SDK.AuthorChild, title = "Test deck") {
  return SDK.definePresentation({
    title,
    theme,
    sections: [SDK.defineSection({ id: "main", slides: [SDK.defineSlide({ id: "page", children })] })],
  });
}

export async function compileOk(
  theme: SDK.Theme,
  children: SDK.AuthorChild,
  dependencies: { fonts: FontRegistry; assets?: AssetTable },
): Promise<Compilation> {
  const result = await compileDeck(deckOf(theme, children), dependencies);
  const blocking = result.diagnostics.filter((item) => item.severity === "error" || !item.code.startsWith("CAPABILITY_"));
  if (blocking.length) {
    throw new Error(blocking.map((item) => `${item.code}: ${item.message}`).join("\n"));
  }
  return result;
}
