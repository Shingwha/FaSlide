import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";
import type { DeckDoc, LoadedAsset } from "@faslide/ir";

import { imageSizeAndMime } from "../images";
import { collectDocumentImageRefs } from "../walk";

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Collect every local image and custom font source referenced by a DeckDoc. */
function collectAssetPaths(doc: DeckDoc): { images: string[]; fonts: string[] } {
  const images = collectDocumentImageRefs(doc);
  const fonts = Object.values(doc.theme.fontFaces)
    .map((face) => face.source)
    .filter((source) => source && !source.startsWith("builtin:"));
  return { images: [...images].sort(), fonts: [...new Set(fonts)].sort() };
}

/** Read a referenced file only when its real path stays under the project directory. */
function readProjectFile(baseDir: string, relative: string): Uint8Array | null {
  try {
    const root = realpathSync(baseDir);
    const file = realpathSync(resolve(baseDir, relative));
    const prefix = root.endsWith(sep) ? root : `${root}${sep}`;
    if (!file.startsWith(prefix)) return null;
    return new Uint8Array(readFileSync(file));
  } catch {
    return null;
  }
}

/**
 * Load referenced local assets from the project directory. Missing/invalid images are left out
 * so compileDeck can report structured ASSET_MISSING diagnostics rather than crashing.
 */
export function loadAssets(doc: DeckDoc, baseDir: string): Map<string, LoadedAsset> {
  const assets = new Map<string, LoadedAsset>();
  const { images, fonts } = collectAssetPaths(doc);
  for (const relative of images) {
    const bytes = readProjectFile(baseDir, relative);
    if (!bytes) continue;
    const info = imageSizeAndMime(bytes);
    if (!info) continue;
    assets.set(relative, {
      id: relative,
      kind: "image",
      bytes,
      mime: info.mime,
      width: info.width,
      height: info.height,
      hash: sha256Hex(bytes),
    });
  }
  for (const relative of fonts) {
    const bytes = readProjectFile(baseDir, relative);
    if (!bytes) continue;
    assets.set(relative, { id: relative, kind: "font", bytes, hash: sha256Hex(bytes) });
  }
  return assets;
}
