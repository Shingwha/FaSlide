import type { AssetTable, CompileResult, DeckDoc, LoadedAsset } from "@faslide/core";
import type { FontRegistry } from "@faslide/fonts";
import { compileDeck, loadThemeFonts } from "../index";
import { loadDeckEntry } from "./load";
import { loadAssets } from "./assets";

export * from "./assets";
export * from "./load";
export * from "./document";

export interface CompiledDocument {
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
 * Single project-loading pipeline shared by the CLI and Studio server:
 * entry module -> DeckDoc + local assets -> theme fonts -> compiled Scene/diagnostics.
 * No file writes, no watcher/server concerns. Pure compile with deterministic output.
 */
export async function compileProject(entry: string, options: { assets?: Map<string, LoadedAsset>; entryPath?: string } = {}): Promise<CompiledProject> {
  const loaded = await loadDeckEntry(options.entryPath ?? entry);
  const compiled = await compileDocument(loaded.doc, { baseDir: loaded.baseDir, assets: options.assets });
  return { ...compiled, entryPath: loaded.entryPath };
}

/** Compile an in-memory DeckDoc (used for managed-document preflight before saving). */
export async function compileDocument(doc: DeckDoc, options: { baseDir: string; assets?: Map<string, LoadedAsset> }): Promise<CompiledDocument> {
  const assets = options.assets ?? loadAssets(doc, options.baseDir);
  const fonts = await loadThemeFonts(doc.theme, assets);
  const result = await compileDeck(doc, { assets, fonts });
  return { doc, baseDir: options.baseDir, assets, fonts, result };
}
