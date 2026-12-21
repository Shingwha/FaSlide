const FONT_CACHE_NAME = "faslide-scene-fonts-v1";
const MAX_FONTS = 32;

async function prune(cache: Cache, keepUrl: string): Promise<void> {
  const keys = await cache.keys();
  if (keys.length <= MAX_FONTS) return;
  for (const request of keys) {
    if (request.url === keepUrl) continue;
    await cache.delete(request);
  }
}

export async function fetchFontBytes(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  if (signal?.aborted) throw new DOMException("Operation aborted", "AbortError");
  const key = new URL(url, globalThis.document?.baseURI ?? "http://localhost/").href;
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(FONT_CACHE_NAME);
      const hit = await cache.match(key);
      if (hit) return await hit.arrayBuffer();
    } catch {
      // Cache API unavailable: continue with a normal fetch.
    }
  }
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Font request failed: HTTP ${response.status}`);
  const bytes = await response.arrayBuffer();
  if (typeof caches !== "undefined" && !(response.headers.get("cache-control") ?? "").includes("no-store")) {
    try {
      const cache = await caches.open(FONT_CACHE_NAME);
      await cache.put(key, new Response(bytes));
      await prune(cache, key);
    } catch {
      // A failed cache write must not block font loading.
    }
  }
  return bytes;
}
