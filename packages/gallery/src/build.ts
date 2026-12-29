import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { compileProject } from "@faslide/compiler";
import { subsetTrueType } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";
import { scanGallerySources } from "./scan";
import type { GalleryEntry, GalleryManifest, GallerySource, SceneBundle } from "./types";

export interface BuildGalleryOptions {
  root: string;
  out: string;
  appDir: string;
  allowFontDownload?: boolean;
}

interface BuiltApp {
  indexHtml: string;
  viewerHtml: string;
  query: string;
}

function safeName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "asset";
}

function imageExtension(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg" || mime === "image/jpg") return "jpg";
  if (mime === "image/gif") return "gif";
  if (mime === "image/svg+xml") return "svg";
  return extname(mime).slice(1) || "bin";
}

function writeJson(file: string, value: unknown, pretty = true): void {
  mkdirSync(resolve(file, ".."), { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, pretty ? 2 : 0) + (pretty ? "\n" : ""), "utf8");
}

function renderHtml(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key: string) => values[key] ?? "");
}

function prepareApp(appDir: string): BuiltApp {
  const indexFile = join(appDir, "index.html");
  const viewerFile = join(appDir, "viewer.html");
  const assetsDir = join(appDir, "assets");
  if (!existsSync(indexFile) || !existsSync(viewerFile) || !existsSync(assetsDir)) {
    throw new Error(`Gallery app build is incomplete: ${appDir}`);
  }
  const hash = createHash("sha256");
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name))) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) hash.update(entry.name).update(readFileSync(full));
    }
  };
  walk(assetsDir);
  const query = hash.digest("hex").slice(0, 12);
  return {
    indexHtml: readFileSync(indexFile, "utf8"),
    viewerHtml: readFileSync(viewerFile, "utf8"),
    query,
  };
}

function copyApp(appDir: string, out: string, app: BuiltApp): void {
  cpSync(join(appDir, "assets"), join(out, "assets"), { recursive: true });
  writeFileSync(join(out, "index.html"), renderHtml(app.indexHtml, { ASSET_QUERY: app.query }), "utf8");
}

function diagnosticsMessage(source: GallerySource, diagnostics: Awaited<ReturnType<typeof compileProject>>["diagnostics"]): string {
  return [
    `Gallery build failed for ${source.id}:`,
    ...diagnostics.map((item) => `  ${item.severity} ${item.code}: ${item.message}`),
  ].join("\n");
}

const PUBLISHED_AT = /^\d{4}-\d{2}-\d{2}$/;
const UNDATED = "1970-01-01";

/** Validate an explicit publication date; undated entries sort last deterministically. */
function publishedAtOf(source: GallerySource): string {
  const value = source.meta.publishedAt;
  if (value === undefined) return UNDATED;
  if (!PUBLISHED_AT.test(value)) {
    throw new Error(`Gallery build failed for ${source.id}: publishedAt must be YYYY-MM-DD (got "${value}")`);
  }
  return value;
}

async function buildDeck(source: GallerySource, out: string, allowFontDownload: boolean, publishedAt: string): Promise<GalleryEntry> {
  const compilation = await compileProject(source.entry, { allowFontDownload });
  const errors = compilation.diagnostics.filter((item) => item.severity === "error");
  if (errors.length) throw new Error(diagnosticsMessage(source, compilation.diagnostics));
  if (!compilation.fonts) throw new Error(`Gallery build failed for ${source.id}: compiler did not produce fonts`);
  if (!compilation.scene.pages.length) throw new Error(`Gallery build failed for ${source.id}: presentation has no pages`);

  const deckDir = join(out, "data", "decks", source.id);
  const fontsDir = join(deckDir, "fonts");
  const imagesDir = join(deckDir, "images");
  mkdirSync(fontsDir, { recursive: true });
  mkdirSync(imagesDir, { recursive: true });

  const fonts: Record<string, string> = {};
  const codePoints = [...new Set(Array.from(JSON.stringify(compilation.scene), (character) => character.codePointAt(0)!))];
  for (const face of Object.values(compilation.scene.assets.fonts)) {
    const runtime = compilation.fonts.get(face.id);
    let bytes = runtime.bytes;
    let hash = face.hash;
    if (face.format === "ttf") {
      try {
        bytes = subsetTrueType(runtime.bytes, codePoints).ttf;
        hash = createHash("sha256").update(bytes).digest("hex");
      } catch {
        // Keep the full static face when a font cannot be subset safely.
      }
    }
    const file = `${hash.slice(0, 12)}-${safeName(face.id)}.${face.format}`;
    writeFileSync(join(fontsDir, file), bytes);
    fonts[face.id] = `data/decks/${source.id}/fonts/${file}`;
  }

  const images: Record<string, string> = {};
  for (const image of Object.values(compilation.scene.assets.images)) {
    const asset = compilation.assets.get(image.id);
    if (!asset) throw new Error(`Gallery build failed for ${source.id}: missing image asset ${image.id}`);
    const name = safeName(basename(image.id, extname(image.id)));
    const file = `${image.hash.slice(0, 12)}-${name}.${imageExtension(image.mime)}`;
    writeFileSync(join(imagesDir, file), asset.bytes);
    images[image.id] = `data/decks/${source.id}/images/${file}`;
  }

  const bundle: SceneBundle = {
    scene: compilation.scene,
    resources: { fonts, images },
  };
  const scenePath = `data/decks/${source.id}/scene.json`;
  writeJson(join(out, scenePath), bundle, false);
  const coverPage = compilation.scene.pages[0]!;
  const coverBundle: SceneBundle = {
    scene: { ...compilation.scene, pages: [coverPage] },
    resources: { fonts, images },
  };
  const coverPath = `data/decks/${source.id}/cover.json`;
  writeJson(join(out, coverPath), coverBundle, false);

  const pptxWrite = await writePptx({
    scene: compilation.scene,
    assets: compilation.assets,
    fonts: compilation.fonts,
    meta: compilation.meta,
  }, { deterministic: true });
  const pptxBytes = pptxWrite.bytes;
  const pptxName = `${source.id}.pptx`;
  writeFileSync(join(deckDir, pptxName), pptxBytes);
  const pptxPath = `data/decks/${source.id}/${pptxName}`;

  const title = source.meta.title?.trim() || compilation.scene.name || source.id;
  const description = source.meta.description?.trim() || "";
  const tags = [...new Set((source.meta.tags ?? []).map((tag) => tag.trim()).filter(Boolean))];
  const kind = source.meta.kind ?? "presentation";
  const entry: GalleryEntry = {
    id: source.id,
    title,
    description,
    tags,
    kind,
    publishedAt,
    pages: compilation.scene.pages.length,
    size: { ...compilation.scene.size },
    cover: coverPath,
    scene: scenePath,
    meta: `data/decks/${source.id}/meta.json`,
    pptx: pptxPath,
    pptxBytes: pptxBytes.byteLength,
    coverPageId: compilation.scene.pages[0]!.id,
  };
  writeJson(join(out, entry.meta), entry);
  return entry;
}

function writeViewerPages(out: string, app: BuiltApp, entries: GalleryEntry[]): void {
  for (const entry of entries) {
    const dir = join(out, "deck", entry.id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), renderHtml(app.viewerHtml, {
      ASSET_QUERY: app.query,
      DECK_ID: entry.id,
    }), "utf8");
  }
}

export async function buildGallery(options: BuildGalleryOptions): Promise<GalleryManifest> {
  const root = resolve(options.root);
  const out = resolve(options.out);
  const appDir = resolve(options.appDir);
  const sources = scanGallerySources(root);
  const datedSources = sources.map((source) => ({ source, publishedAt: publishedAtOf(source) }));
  const app = prepareApp(appDir);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  copyApp(appDir, out, app);

  const entries: GalleryEntry[] = [];
  for (const { source, publishedAt } of datedSources) entries.push(await buildDeck(source, out, options.allowFontDownload === true, publishedAt));
  entries.sort((left, right) => right.publishedAt.localeCompare(left.publishedAt) || left.title.localeCompare(right.title));
  writeViewerPages(out, app, entries);

  const license = resolve("assets/fonts/LICENSES.md");
  if (existsSync(license)) {
    cpSync(license, join(out, "data", "font-LICENSES.md"));
  }
  const manifest: GalleryManifest = {
    generatedAt: new Date().toISOString(),
    entries,
  };
  writeJson(join(out, "data", "manifest.json"), manifest);
  return manifest;
}
