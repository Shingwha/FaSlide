import { sortDiagnostics, type AssetTable, type CompileResult, type DeckDoc, type LoadedAsset } from "@faslide/core";
import type { FontRegistry } from "@faslide/fonts";
import { compileNormalizedDeck, loadThemeFonts } from "../index";
import { normalizeAuthorDeck } from "../authoring/normalize";
import { loadAssets } from "./assets";
import { loadDeckEntry } from "./load";

export * from "./assets";
export * from "./load";

export interface CompiledDocument {
  /** Normalized internal document. Not an authoring/persistence API. */
  doc: DeckDoc;
  baseDir: string;
  assets: AssetTable;
  fonts: FontRegistry;
  result: CompileResult;
}

export interface CompiledProject extends CompiledDocument {
  entryPath: string;
}

/**
 * Single project pipeline shared by CLI and Studio: load code module graph, normalize author
 * values, load project-root assets/fonts, compile one final Scene. No persistence or UI concerns.
 */
export async function compileProject(entry: string, options: { assets?: Map<string, LoadedAsset>; entryPath?: string } = {}): Promise<CompiledProject> {
  const loaded = await loadDeckEntry(options.entryPath ?? entry);
  const normalized = normalizeAuthorDeck(loaded.source);
  const doc = normalized.doc;
  const assets = options.assets ?? loadAssets(doc, loaded.rootDir);
  let fonts: FontRegistry | undefined;
  if (normalized.diagnostics.every((item) => item.severity !== "error")) {
    try {
      fonts = await loadThemeFonts(doc.theme, assets);
    } catch {
      // compileNormalizedDeck reports the structured FONT_MISSING diagnostic with the same context.
    }
  }
  const result = await compileNormalizedDeck(doc, { assets, ...(fonts ? { fonts } : {}) });
  const merged: CompileResult = {
    ...result,
    diagnostics: sortDiagnostics([...normalized.diagnostics, ...result.diagnostics]),
  };
  return { doc, baseDir: loaded.rootDir, assets, fonts: fonts as FontRegistry, result: merged, entryPath: loaded.entryPath };
}
