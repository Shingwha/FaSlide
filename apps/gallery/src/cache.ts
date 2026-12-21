const CACHE_NAME = "faslide-gallery-v1";
const MAX_ENTRIES = 24;

let enabled = true;
let version = "unknown";

export function hashText(text: string): string {
  let hash = 5381;
  for (let index = 0; index < text.length; index++) {
    hash = ((hash << 5) + hash + text.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

export function configureGalleryCache(options: { enabled: boolean; version: string }): void {
  enabled = options.enabled;
  version = options.version;
}

async function prune(cache: Cache, keepKey: string): Promise<void> {
  const keys = await cache.keys();
  if (keys.length <= MAX_ENTRIES) return;
  for (const request of keys) {
    if (request.url === keepKey) continue;
    await cache.delete(request);
  }
}

export async function fetchJsonCached<T>(url: string, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) throw new DOMException("Operation aborted", "AbortError");
  if (!enabled || typeof caches === "undefined") {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`Failed to load ${url}: HTTP ${response.status}`);
    return response.json() as Promise<T>;
  }

  const key = `${location.origin}/__faslide_gallery__/${version}/${encodeURIComponent(url)}`;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(key);
    if (hit) {
      if (signal?.aborted) throw new DOMException("Operation aborted", "AbortError");
      return await hit.json() as T;
    }
  } catch {
    // Cache API unavailable: continue with a normal fetch.
  }

  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Failed to load ${url}: HTTP ${response.status}`);
  const text = await response.text();
  const data = JSON.parse(text) as T;
  if ((response.headers.get("cache-control") ?? "").includes("no-store")) return data;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(key, new Response(text, { headers: { "Content-Type": "application/json" } }));
    await prune(cache, key);
  } catch {
    // A failed cache write must not block rendering.
  }
  return data;
}
