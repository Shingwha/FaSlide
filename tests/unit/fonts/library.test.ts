import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  defaultFontLibraryHome,
  findFontLibraryEntry,
  FontLibraryError,
  fontLibraryCacheDir,
  isBuiltinFontEntry,
  libraryFontAvailability,
  loadFontLibraryRegistry,
  resolveLibraryFontBytes,
} from "@faslide/fonts";
import { sha256Hex, TINY_TTF } from "../../support/fonts";

const homes: string[] = [];
afterEach(() => {
  for (const home of homes.splice(0)) rmSync(home, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

function tempHome(): string {
  const home = mkdtempSync(join(tmpdir(), "faslide-fonts-"));
  homes.push(home);
  return home;
}

function cachePath(home: string, file: string): string {
  return join(home, "assets", "fonts", file);
}

function putCache(home: string, file: string, bytes: Uint8Array | string): void {
  const target = cachePath(home, file);
  mkdirSync(join(home, "assets", "fonts"), { recursive: true });
  writeFileSync(target, bytes);
}

function fakeFetch(handler: (url: string) => Response | Promise<Response>) {
  const calls: string[] = [];
  const fetch: typeof globalThis.fetch = async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    calls.push(url);
    return await handler(url);
  };
  return { fetch, calls };
}

const fontBytesBody = () => TINY_TTF.slice().buffer as ArrayBuffer;
const valid = (headers?: Record<string, string>) => new Response(fontBytesBody(), { status: 200, headers });

describe("font library", () => {
  it("loads built-in metadata and matches only exact registered family names", () => {
    const registry = loadFontLibraryRegistry();
    expect(registry.fonts.length).toBeGreaterThan(0);
    expect(registry.systemFonts.length).toBeGreaterThan(0);
    expect(new Set(registry.fonts.map((entry) => entry.key)).size).toBe(registry.fonts.length);
    expect(new Set(registry.fonts.map((entry) => entry.file)).size).toBe(registry.fonts.length);

    const entry = registry.fonts[0]!;
    expect(isBuiltinFontEntry(entry)).toBe(true);
    expect(findFontLibraryEntry(entry.family)).toMatchObject({ family: entry.family, file: entry.file });
    expect(findFontLibraryEntry(entry.key)).toBeUndefined();
    expect(findFontLibraryEntry(entry.family.toUpperCase())).toBeUndefined();
    expect(findFontLibraryEntry(entry.file)).toBeUndefined();
    expect(findFontLibraryEntry(`fonts/${entry.file}`)).toBeUndefined();
    const aliased = registry.fonts.find((item) => item.aliases?.length);
    expect(aliased).toBeDefined();
    expect(findFontLibraryEntry(aliased!.aliases![0]!)).toBeUndefined();
    expect(findFontLibraryEntry(aliased!.family)).toMatchObject({ family: aliased!.family });

    const system = registry.systemFonts[0]!;
    const systemHit = findFontLibraryEntry(system.family);
    expect(systemHit).toMatchObject({ family: system.family });
    expect(isBuiltinFontEntry(systemHit)).toBe(false);
    expect(findFontLibraryEntry(system.key)).toBeUndefined();
    expect(findFontLibraryEntry("definitely-not-a-font")).toBeUndefined();
    expect(findFontLibraryEntry("")).toBeUndefined();
  });

  it("derives cache paths from FASLIDE_HOME without writing during read-only probes", () => {
    const home = tempHome();
    const entry = loadFontLibraryRegistry().fonts[0]!;
    vi.stubEnv("FASLIDE_HOME", home);
    expect(defaultFontLibraryHome()).toBe(resolve(home));
    expect(fontLibraryCacheDir()).toBe(join(resolve(home), "assets", "fonts"));
    expect(libraryFontAvailability(entry.family)).toMatchObject({
      status: "downloadable",
      cachePath: cachePath(resolve(home), entry.file),
    });
    expect(readdirSync(home)).toEqual([]);
    const explicit = join(tmpdir(), "faslide-explicit-home");
    expect(fontLibraryCacheDir({ home: explicit })).toBe(join(resolve(explicit), "assets", "fonts"));
    expect(defaultFontLibraryHome()).toBe(resolve(home));

    vi.stubEnv("FASLIDE_HOME", "");
    expect(defaultFontLibraryHome()).toBe(join(homedir(), ".faslide"));
    expect(fontLibraryCacheDir()).toBe(join(homedir(), ".faslide", "assets", "fonts"));
  });

  it("downloads through the mirror, reuses the cache, and repairs a corrupt cache", async () => {
    const home = tempHome();
    const entry = loadFontLibraryRegistry().fonts.find((item) => item.mirrors.length > 0 && item.file.endsWith(".ttf"))!;
    const primary = new URL(entry.url).href;
    const mirror = new URL(entry.mirrors[0]!).href;
    let primaryHealthy = false;
    const { fetch, calls } = fakeFetch((url) => {
      if (url === primary) return primaryHealthy ? valid() : new Response("bad gateway", { status: 502 });
      if (url === mirror) return valid();
      throw new Error(`unexpected source ${url}`);
    });
    expect(libraryFontAvailability(entry.family, { home })).toMatchObject({ status: "downloadable", downloadable: true });

    const downloaded = await resolveLibraryFontBytes(entry.family, { home, fetch });
    expect(sha256Hex(downloaded)).toBe(sha256Hex(TINY_TTF));
    expect(calls).toEqual([primary, mirror]);
    expect(readdirSync(join(home, "assets", "fonts"))).toEqual([entry.file]);
    expect(sha256Hex(new Uint8Array(readFileSync(cachePath(home, entry.file))))).toBe(sha256Hex(TINY_TTF));
    expect(libraryFontAvailability(entry.family, { home })).toMatchObject({ status: "cached", path: cachePath(home, entry.file) });

    const cached = await resolveLibraryFontBytes(entry.family, { home, fetch });
    expect(sha256Hex(cached)).toBe(sha256Hex(TINY_TTF));
    expect(calls).toHaveLength(2);

    putCache(home, entry.file, "not a font");
    expect(libraryFontAvailability(entry.family, { home }).status).toBe("downloadable");
    await expect(resolveLibraryFontBytes(entry.family, { home, fetch, allowDownload: false })).rejects.toMatchObject({
      name: "FontLibraryError",
      code: "ERR_FONT_CACHE_INVALID",
    });
    primaryHealthy = true;
    calls.length = 0;
    const repaired = await resolveLibraryFontBytes(entry.family, { home, fetch });
    expect(sha256Hex(repaired)).toBe(sha256Hex(TINY_TTF));
    expect(calls).toEqual([primary]);
    expect(libraryFontAvailability(entry.family, { home }).status).toBe("cached");
  });

  it("classifies unresolved fonts and rejects failed or oversized downloads without caching", async () => {
    const home = tempHome();
    const registry = loadFontLibraryRegistry();
    const entry = registry.fonts.find((item) => item.mirrors.length > 0 && item.file.endsWith(".ttf"))!;
    const system = registry.systemFonts[0]!;
    const never = fakeFetch(() => {
      throw new Error("fetch must not be called");
    });
    await expect(resolveLibraryFontBytes("definitely-not-a-font", { home, fetch: never.fetch })).rejects.toMatchObject({
      code: "ERR_FONT_NOT_FOUND",
    });
    await expect(resolveLibraryFontBytes(system.family, { home, fetch: never.fetch })).rejects.toMatchObject({
      code: "ERR_FONT_SYSTEM_ONLY",
    });
    await expect(
      resolveLibraryFontBytes(entry.family, { home, fetch: never.fetch, allowDownload: false }),
    ).rejects.toMatchObject({ code: "ERR_FONT_DOWNLOAD_DISABLED" });
    expect(never.calls).toEqual([]);

    const failing = fakeFetch((url) => {
      if (url === new URL(entry.url).href) return new Response("unavailable", { status: 503 });
      throw new TypeError("network reset");
    });
    let caught: unknown;
    try {
      await resolveLibraryFontBytes(entry.family, { home, fetch: failing.fetch });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(FontLibraryError);
    const failure = caught as FontLibraryError;
    expect(failure.code).toBe("ERR_FONT_DOWNLOAD_FAILED");
    expect(failure.entry).toMatchObject({ family: entry.family });
    expect(failure.attempts).toHaveLength(failing.calls.length);
    expect(failure.attempts.every((attempt) => !attempt.ok && typeof attempt.error === "string")).toBe(true);
    expect(existsSync(join(home, "assets"))).toBe(false);

    for (const respond of [() => valid({ "content-length": String(TINY_TTF.length) }), () => valid()]) {
      const oversized = fakeFetch(() => respond());
      await expect(
        resolveLibraryFontBytes(entry.family, { home, fetch: oversized.fetch, maxDownloadBytes: 128 }),
      ).rejects.toMatchObject({ code: "ERR_FONT_DOWNLOAD_FAILED" });
      expect(oversized.calls.length).toBeGreaterThanOrEqual(2);
      expect(existsSync(join(home, "assets"))).toBe(false);
    }
  });
});
