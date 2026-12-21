import type { GalleryEntry, GalleryManifest, SceneBundle } from "./types";
import { configureGalleryCache, fetchJsonCached, hashText } from "./cache";

export function siteUrl(relative: string): string {
  return new URL(relative, document.baseURI).href;
}

export async function loadManifest(signal?: AbortSignal): Promise<GalleryManifest> {
  const url = siteUrl("data/manifest.json");
  const response = await fetch(url, { cache: "no-cache", signal });
  if (!response.ok) throw new Error(`Failed to load ${url}: HTTP ${response.status}`);
  const manifest = await response.json() as GalleryManifest;
  configureGalleryCache({
    enabled: !(response.headers.get("cache-control") ?? "").includes("no-store"),
    version: hashText(JSON.stringify(manifest)),
  });
  return manifest;
}

export async function loadCoverBundle(entry: GalleryEntry, signal?: AbortSignal): Promise<SceneBundle> {
  return fetchJsonCached<SceneBundle>(siteUrl(entry.cover), signal);
}

export async function loadSceneBundle(entry: GalleryEntry, signal?: AbortSignal): Promise<SceneBundle> {
  return fetchJsonCached<SceneBundle>(siteUrl(entry.scene), signal);
}

export function findEntry(manifest: GalleryManifest, id: string): GalleryEntry {
  const entry = manifest.entries.find((item) => item.id === id);
  if (!entry) throw new Error(`Deck not found: ${id}`);
  return entry;
}
