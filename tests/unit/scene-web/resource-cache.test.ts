import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchFontBytes } from "../../../packages/scene-web/src/resource-cache";

function memoryCache() {
  const store = new Map<string, Response>();
  return {
    match: vi.fn(async (key: string) => store.get(key)?.clone()),
    put: vi.fn(async (key: string, response: Response) => { store.set(key, response.clone()); }),
    keys: vi.fn(async () => [...store.keys()].map((url) => ({ url }))),
    delete: vi.fn(async (key: string) => store.delete(key)),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Scene font cache", () => {
  it("reuses cached font bytes across calls", async () => {
    const cache = memoryCache();
    vi.stubGlobal("caches", { open: vi.fn().mockResolvedValue(cache) });
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const fetchMock = vi.fn().mockResolvedValue(new Response(bytes.buffer, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchFontBytes("https://example.test/font.ttf");
    const second = await fetchFontBytes("https://example.test/font.ttf");
    expect(new Uint8Array(first)).toEqual(bytes);
    expect(new Uint8Array(second)).toEqual(bytes);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not cache no-store font responses", async () => {
    const cache = memoryCache();
    vi.stubGlobal("caches", { open: vi.fn().mockResolvedValue(cache) });
    const fetchMock = vi.fn().mockImplementation(async () => new Response(new Uint8Array([1, 2, 3]).buffer, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchFontBytes("https://example.test/font.ttf");
    await fetchFontBytes("https://example.test/font.ttf");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(cache.put).not.toHaveBeenCalled();
  });

  it("resolves relative font URLs before caching", async () => {
    vi.stubGlobal("document", { baseURI: "https://example.test/deck/" });
    const cache = memoryCache();
    vi.stubGlobal("caches", { open: vi.fn().mockResolvedValue(cache) });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2, 3]).buffer, { status: 200 })));

    await fetchFontBytes("fonts/font.ttf");
    const keys = await cache.keys();
    expect(keys[0]?.url).toBe("https://example.test/deck/fonts/font.ttf");
  });
});
