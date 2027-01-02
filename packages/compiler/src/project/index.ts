import { sortDiagnostics } from "@faslide/contracts";
import { type AssetTable, type LoadedAsset } from "@faslide/ir";
import { statSync } from "node:fs";
import { basename, extname, resolve } from "node:path";

import { collectCapabilityReport, compileNormalizedDeck, type Compilation } from "../compile";
import { normalizeAuthorDeck } from "../authoring/normalize";
import { loadAssets } from "./assets";
import { loadDeckEntry } from "./load";

/** Predictable deck name used for default PPTX output and render PNG prefixes. */
export function deckStem(entry: string, rootDir: string): string {
  const absolute = resolve(entry);
  let isDirectory = false;
  try { isDirectory = statSync(absolute).isDirectory(); } catch { isDirectory = false; }
  if (isDirectory) return basename(absolute);
  const stem = basename(absolute, extname(absolute));
  return /^(?:deck|index)$/i.test(stem) ? basename(rootDir) : stem;
}

export async function compileProject(
  entry: string,
  options: { assets?: Map<string, LoadedAsset>; allowFontDownload?: boolean } = {},
): Promise<Compilation> {
  const loaded = await loadDeckEntry(entry);
  const normalized = normalizeAuthorDeck(loaded.source);
  const doc = normalized.doc;
  const assets: AssetTable = options.assets ?? loadAssets(doc, loaded.rootDir);
  const compiled = await compileNormalizedDeck(doc, { assets, allowFontDownload: options.allowFontDownload });
  return {
    ...compiled.result,
    assets,
    ...(compiled.fonts ? { fonts: compiled.fonts } : {}),
    diagnostics: sortDiagnostics([...normalized.diagnostics, ...compiled.result.diagnostics]),
    capabilities: collectCapabilityReport(compiled.result.scene),
    meta: doc.meta,
    sectionIds: doc.sections.map((section) => section.id),
    source: { entryPath: loaded.entryPath, rootDir: loaded.rootDir },
  };
}
