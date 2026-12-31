import { sortDiagnostics } from "@faslide/contracts";
import { type AssetTable, type LoadedAsset } from "@faslide/ir";

import { collectCapabilityReport, compileNormalizedDeck, type Compilation } from "../compile";
import { normalizeAuthorDeck } from "../authoring/normalize";
import { loadAssets } from "./assets";
import { loadDeckEntry } from "./load";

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
