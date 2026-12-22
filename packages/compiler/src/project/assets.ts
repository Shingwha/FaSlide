import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";
import type { DeckDoc, LoadedAsset } from "@faslide/core";
import { collectDocumentImageRefs, collectDocumentModelRefs } from "../walk";

function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!sig.every((b, i) => bytes[i] === b)) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: dv.getUint32(16, false), height: dv.getUint32(20, false) };
}

function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = bytes[offset + 1]!;
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = (bytes[offset + 2]! << 8) | bytes[offset + 3]!;
    if (length < 2 || offset + 2 + length > bytes.length) break;
    const isSof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
    if (isSof) {
      const height = (bytes[offset + 5]! << 8) | bytes[offset + 6]!;
      const width = (bytes[offset + 7]! << 8) | bytes[offset + 8]!;
      return { width, height };
    }
    offset += 2 + length;
  }
  return null;
}

function gifSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 10 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x38) return null;
  if (!((bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61)) return null;
  const width = bytes[6]! | (bytes[7]! << 8);
  const height = bytes[8]! | (bytes[9]! << 8);
  return width > 0 && height > 0 ? { width, height } : null;
}

function imageSizeAndMime(bytes: Uint8Array): { width: number; height: number; mime: string; ext: "png" | "jpg" | "gif" } | null {
  const png = pngSize(bytes);
  if (png) return { ...png, mime: "image/png", ext: "png" };
  const jpg = jpegSize(bytes);
  if (jpg) return { ...jpg, mime: "image/jpeg", ext: "jpg" };
  const gif = gifSize(bytes);
  if (gif) return { ...gif, mime: "image/gif", ext: "gif" };
  return null;
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Collect every local image and custom font source referenced by a DeckDoc. */
function collectAssetPaths(doc: DeckDoc): { images: string[]; fonts: string[]; models: string[] } {
  const images = collectDocumentImageRefs(doc);
  const fonts = Object.values(doc.theme.fontFaces)
    .map((face) => face.source)
    .filter((source) => source && !source.startsWith("builtin:"));
  const models = collectDocumentModelRefs(doc);
  return { images: [...images].sort(), fonts: [...new Set(fonts)].sort(), models: [...models].sort() };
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
  const { images, fonts, models } = collectAssetPaths(doc);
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
  for (const relative of models) {
    const bytes = readProjectFile(baseDir, relative);
    if (!bytes) continue;
    const extension = relative.toLowerCase().match(/\.([^.]+)$/)?.[1];
    const format = extension === "glb" || extension === "obj" || extension === "stl" ? extension : undefined;
    const sidecarPath = relative.replace(/\.[^.]+$/, "") + ".meta.json";
    const sidecar = readProjectFile(baseDir, sidecarPath);
    let metadata: unknown;
    let metadataError: string | undefined;
    if (sidecar) {
      try {
        metadata = JSON.parse(new TextDecoder().decode(sidecar));
      } catch (error) {
        metadataError = error instanceof Error ? error.message : String(error);
      }
    }
    assets.set(relative, {
      id: relative,
      kind: "model",
      bytes,
      hash: sha256Hex(bytes),
      ...(format ? { format } : {}),
      ...(metadata !== undefined ? { metadata } : {}),
      ...(metadataError ? { metadataError } : {}),
    });
  }
  return assets;
}
