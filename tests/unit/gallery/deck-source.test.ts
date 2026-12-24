import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadCoverBundle, loadManifest, loadSceneBundle } from "../../../apps/gallery/src/deck-source";
import type { GalleryEntry, GalleryManifest, SceneBundle } from "../../../apps/gallery/src/types";

const baseUrl = "https://example.test/gallery/";

function jsonResponse(value: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(value), {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

beforeEach(() => {
  vi.stubGlobal("document", { baseURI: baseUrl });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Gallery data loading", () => {
  it("revalidates the manifest on every load", async () => {
    const first = { schemaVersion: 1, generatedAt: "first", entries: [] } as GalleryManifest;
    const second = { ...first, generatedAt: "second" };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(first))
      .mockResolvedValueOnce(jsonResponse(second));
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadManifest()).resolves.toEqual(first);
    await expect(loadManifest()).resolves.toEqual(second);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(1, `${baseUrl}data/manifest.json`, { cache: "no-cache", signal: undefined });
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${baseUrl}data/manifest.json`, { cache: "no-cache", signal: undefined });
  });

  it("loads cover and scene bundles with conditional requests", async () => {
    const entry = {
      id: "demo",
      cover: "data/decks/demo/cover.json",
      scene: "data/decks/demo/scene.json",
    } as GalleryEntry;
    const cover = { schemaVersion: 1, scene: {}, resources: { fonts: {}, images: {} } } as unknown as SceneBundle;
    const scene = { ...cover, scene: { pages: [] } } as unknown as SceneBundle;
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(cover))
      .mockResolvedValueOnce(jsonResponse(scene));
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadCoverBundle(entry)).resolves.toEqual(cover);
    await expect(loadSceneBundle(entry)).resolves.toEqual(scene);

    expect(fetchMock).toHaveBeenNthCalledWith(1, `${baseUrl}${entry.cover}`, { cache: "no-cache", signal: undefined });
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${baseUrl}${entry.scene}`, { cache: "no-cache", signal: undefined });
  });

  it("passes the abort signal through to fetch", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ schemaVersion: 1, generatedAt: "now", entries: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await loadManifest(controller.signal);

    expect(fetchMock).toHaveBeenCalledWith(`${baseUrl}data/manifest.json`, {
      cache: "no-cache",
      signal: controller.signal,
    });
  });

  it("reports HTTP failures with the requested URL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("Not found", { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadManifest()).rejects.toThrow(`Failed to load ${baseUrl}data/manifest.json: HTTP 404`);
  });
});
