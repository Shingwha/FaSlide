import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { buildGallery, serveGallery, validateGalleryOutput, type GalleryServer } from "@faslide/gallery";
import { FIXTURE } from "../support/compiler";
import { useTinyFontCache } from "../support/font-cache";

let temp = "";
let out = "";
let app = "";
let restoreFontCache: () => void;
let server: GalleryServer | undefined;

beforeAll(async () => {
  restoreFontCache = useTinyFontCache();
  temp = mkdtempSync(join(tmpdir(), "faslide-gallery-"));
  const root = join(temp, "examples");
  const deck = join(root, "sample");
  cpSync(FIXTURE, deck, { recursive: true });
  writeFileSync(join(deck, "assets", "vector.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="200" viewBox="0 0 240 200"><circle cx="120" cy="100" r="80" fill="#1F3A93"/></svg>');
  const cover = join(deck, "pages", "cover.ts");
  writeFileSync(cover, readFileSync(cover, "utf8").replace("assets/abstract-orbit.png", "assets/vector.svg"));
  writeFileSync(join(deck, "gallery.json"), JSON.stringify({ title: "Sample Deck", tags: ["Test"], publishedAt: "2026-12-29" }));
  const archive = join(root, "archive");
  cpSync(deck, archive, { recursive: true });
  writeFileSync(join(archive, "gallery.json"), JSON.stringify({ title: "Archive Deck", tags: ["Test"] }));
  app = join(temp, "app");
  mkdirSync(join(app, "assets"), { recursive: true });
  writeFileSync(join(app, "index.html"), '<script src="assets/app.js?v={{ASSET_QUERY}}"></script>');
  writeFileSync(join(app, "viewer.html"), '<base href="../../"><body data-deck-id="{{DECK_ID}}"><script src="assets/app.js?v={{ASSET_QUERY}}"></script></body>');
  writeFileSync(join(app, "assets", "app.js"), "console.log('gallery');");
  out = join(temp, "site");
  await buildGallery({ root, out, appDir: app });
});

afterAll(async () => {
  await server?.close();
  restoreFontCache();
  rmSync(temp, { recursive: true, force: true });
});

describe("Gallery builder", () => {
  it("builds a manifest, Scene Bundle, resources, viewer page, and PPTX", () => {
    const stats = validateGalleryOutput(out);
    expect(stats.entries).toBe(2);
    const manifest = JSON.parse(readFileSync(join(out, "data", "manifest.json"), "utf8"));
    expect(manifest.entries.map((entry: { id: string }) => entry.id)).toEqual(["sample", "archive"]);
    expect(manifest.entries[0]).toMatchObject({ id: "sample", title: "Sample Deck", pages: 2, publishedAt: "2026-12-29" });
    expect(manifest.entries[1]).toMatchObject({ id: "archive", title: "Archive Deck", publishedAt: "1970-01-01" });
    const entry = manifest.entries[0];
    const cover = JSON.parse(readFileSync(join(out, entry.cover), "utf8"));
    expect(cover.scene.pages).toHaveLength(1);
    const bundle = JSON.parse(readFileSync(join(out, entry.scene), "utf8"));
    expect(bundle.scene.pages).toHaveLength(2);
    expect(Object.keys(bundle.resources.fonts).length).toBeGreaterThan(0);
    expect(Object.keys(bundle.resources.images).length).toBeGreaterThan(0);
    const svgResource = Object.entries(bundle.resources.images).find(([id]) => id.endsWith(".svg"))?.[1];
    expect(svgResource).toMatch(/\.svg$/);
    expect(svgResource).not.toContain(".svg.svg");
    const pptx = unzipSync(new Uint8Array(readFileSync(join(out, entry.pptx))));
    expect(Object.keys(pptx).filter((path) => path.startsWith("ppt/media/"))).toContain("ppt/media/image1.svg");
    expect(strFromU8(pptx["ppt/slides/slide1.xml"]!)).toContain("<asvg:svgBlip");
    const viewer = readFileSync(join(out, "deck", "sample", "index.html"), "utf8");
    expect(viewer).toContain('data-deck-id="sample"');
  });

  it("rejects a malformed publishedAt before compiling decks", async () => {
    const root = join(temp, "bad-date");
    const deck = join(root, "sample");
    cpSync(FIXTURE, deck, { recursive: true });
    writeFileSync(join(deck, "gallery.json"), JSON.stringify({ title: "Bad Date", publishedAt: "29/12/2026" }));
    await expect(buildGallery({ root, out: join(temp, "bad-site"), appDir: app })).rejects.toThrow("publishedAt must be YYYY-MM-DD");
  });

  it("validates output structure instead of a schema version field", () => {
    const broken = join(temp, "broken-site");
    cpSync(out, broken, { recursive: true });
    const manifest = JSON.parse(readFileSync(join(out, "data", "manifest.json"), "utf8"));
    writeFileSync(join(broken, manifest.entries[0].cover), "{}");
    expect(() => validateGalleryOutput(broken)).toThrow("Invalid Scene Bundle");
    writeFileSync(join(broken, "data", "manifest.json"), JSON.stringify({ entries: "nope" }));
    expect(() => validateGalleryOutput(broken)).toThrow("Invalid gallery manifest");
  });

  it("serves production cache headers and conditional responses", async () => {
    const production = await serveGallery({ root: out, host: "127.0.0.1", port: 0, production: true });
    try {
      const manifest = await fetch(new URL("data/manifest.json", production.url));
      expect(manifest.status).toBe(200);
      expect(manifest.headers.get("cache-control")).toBe("no-cache");
      const app = await fetch(new URL("assets/app.js", production.url));
      expect(app.status).toBe(200);
      expect(app.headers.get("cache-control")).toContain("immutable");
      const etag = app.headers.get("etag");
      expect(etag).toBeTruthy();
      const cached = await fetch(new URL("assets/app.js", production.url), { headers: { "If-None-Match": etag! } });
      expect(cached.status).toBe(304);
    } finally {
      await production.close();
    }
  });

  it("serves the static site and PPTX download without a write API", async () => {
    server = await serveGallery({ root: out, host: "127.0.0.1", port: 0 });
    const home = await fetch(server.url);
    expect(home.status).toBe(200);
    const manifest = JSON.parse(readFileSync(join(out, "data", "manifest.json"), "utf8"));
    const pptx = await fetch(new URL(manifest.entries[0].pptx, server.url));
    expect(pptx.status).toBe(200);
    expect(pptx.headers.get("content-type")).toContain("presentationml");
    const save = await fetch(new URL("api/save", server.url), { method: "POST" });
    expect(save.status).toBe(404);
  });
});
