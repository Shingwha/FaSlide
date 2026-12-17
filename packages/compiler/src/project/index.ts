import { sortDiagnostics, type AssetTable, type CompileResult, type DeckDoc, type LoadedAsset } from "@faslide/core";
import type { FontRegistry } from "@faslide/fonts";
import { compileNormalizedDeck } from "../compile";
import { normalizeAuthorDeck } from "../authoring/normalize";
import { loadAssets } from "./assets";
import { loadDeckEntry } from "./load";

interface CompiledDocument {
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
 * Single project pipeline: load code module graph, normalize author
 * values, load project-root assets/fonts, compile one final Scene. No persistence or UI concerns.
 */
export async function compileProject(entry: string, options: { assets?: Map<string, LoadedAsset>; entryPath?: string; allowFontDownload?: boolean } = {}): Promise<CompiledProject> {
  const loaded = await loadDeckEntry(options.entryPath ?? entry);
  const normalized = normalizeAuthorDeck(loaded.source);
  const doc = normalized.doc;
  const assets = options.assets ?? loadAssets(doc, loaded.rootDir);
  const compiled = await compileNormalizedDeck(doc, { assets, allowFontDownload: options.allowFontDownload });
  const merged: CompileResult = {
    ...compiled.result,
    diagnostics: sortDiagnostics([...normalized.diagnostics, ...compiled.result.diagnostics]),
  };
  return { doc, baseDir: loaded.rootDir, assets, fonts: compiled.fonts as FontRegistry, result: merged, entryPath: loaded.entryPath };
}
