import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configureGalleryCache, fetchJsonCached } from "../../../apps/gallery/src/cache";

function memoryCache() {
  const store = new Map<string, Response>();
  return {
    match: vi.fn(async (key: string) => store.get(key)?.clone()),
    put: vi.fn(async (key: string, response: Response) => { store.set(key, response.clone()); }),
    keys: vi.fn(async () => [...store.keys()].map((url) => ({ url }))),
    delete: vi.fn(async (key: string) => store.delete(key)),
  };
}

beforeEach(() => {
  configureGalleryCache({ enabled: true, version: "test-version" });
  vi.stubGlobal("location", { origin: "https://example.test" });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Gallery Cache API", () => {
  it("reuses cached JSON across calls", async () => {
    const cache = memoryCache();
    vi.stubGlobal("caches", { open: vi.fn().mockResolvedValue(cache) });
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchJsonCached("https://example.test/scene.json")).resolves.toEqual({ ok: true });
    await expect(fetchJsonCached("https://example.test/scene.json")).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("bypasses persistent caching when disabled", async () => {
    configureGalleryCache({ enabled: false, version: "dev" });
    const open = vi.fn();
    vi.stubGlobal("caches", { open });
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchJsonCached("https://example.test/scene.json");
    await fetchJsonCached("https://example.test/scene.json");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(open).not.toHaveBeenCalled();
  });

  it("does not cache no-store responses", async () => {
    const cache = memoryCache();
    vi.stubGlobal("caches", { open: vi.fn().mockResolvedValue(cache) });
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchJsonCached("https://example.test/scene.json");
    await fetchJsonCached("https://example.test/scene.json");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(cache.put).not.toHaveBeenCalled();
  });
});
