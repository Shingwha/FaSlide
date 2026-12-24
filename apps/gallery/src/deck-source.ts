import type { GalleryEntry, GalleryManifest, SceneBundle } from "./types";

export function siteUrl(relative: string): string {
  return new URL(relative, document.baseURI).href;
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { cache: "no-cache", signal });
  if (!response.ok) throw new Error(`Failed to load ${url}: HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

export async function loadManifest(signal?: AbortSignal): Promise<GalleryManifest> {
  return fetchJson<GalleryManifest>(siteUrl("data/manifest.json"), signal);
}

export async function loadCoverBundle(entry: GalleryEntry, signal?: AbortSignal): Promise<SceneBundle> {
  return fetchJson<SceneBundle>(siteUrl(entry.cover), signal);
}

export async function loadSceneBundle(entry: GalleryEntry, signal?: AbortSignal): Promise<SceneBundle> {
  return fetchJson<SceneBundle>(siteUrl(entry.scene), signal);
}

export function findEntry(manifest: GalleryManifest, id: string): GalleryEntry {
  const entry = manifest.entries.find((item) => item.id === id);
  if (!entry) throw new Error(`Deck not found: ${id}`);
  return entry;
}
