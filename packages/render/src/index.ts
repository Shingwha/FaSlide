import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { compileProject, deckStem, type Compilation } from "@faslide/compiler";
import { diagnostic, type Diagnostic } from "@faslide/contracts";

import { capturePages, findBrowser } from "./browser";
import { getBrowserRuntime } from "./browser-runtime";
import { renderHtml, type RenderResources } from "./html";
import { previewApproximationDiagnostics } from "./approximations";

export interface RenderOptions {
  outDir?: string;
  /** Output filename prefix; defaults to the deck stem (the build output basename). */
  name?: string;
  /** One-based page numbers; defaults to every page. */
  pages?: readonly number[];
  scale?: number;
  browser?: string;
  timeoutMs?: number;
}

export type RenderResult =
  | { ok: true; prefix: string; files: string[]; diagnostics: Diagnostic[] }
  | { ok: false; diagnostics: Diagnostic[] };

function toDataUrl(mime: string, bytes: Uint8Array): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

function buildResources(compilation: Compilation): RenderResources {
  const images: Record<string, string> = {};
  for (const info of Object.values(compilation.scene.assets.images)) {
    const asset = compilation.assets.get(info.id);
    if (asset) images[info.id] = toDataUrl(info.mime, asset.bytes);
  }
  const fonts: Record<string, string> = {};
  for (const face of Object.values(compilation.scene.assets.fonts)) {
    const runtime = compilation.fonts?.get(face.id);
    if (runtime) fonts[face.id] = toDataUrl(face.format === "otf" ? "font/otf" : "font/ttf", runtime.bytes);
  }
  return { fonts, images };
}

function resolvePrefix(rootDir: string, entry: string, explicit?: string): string {
  const requested = explicit?.trim();
  if (requested) return requested;
  return deckStem(entry, rootDir);
}

function resolvePageIndexes(requested: readonly number[] | undefined, count: number): number[] | undefined {
  if (!requested || requested.length === 0) return Array.from({ length: count }, (_, index) => index);
  const indexes: number[] = [];
  for (const page of requested) {
    if (!Number.isInteger(page) || page < 1 || page > count) return undefined;
    indexes.push(page - 1);
  }
  return [...new Set(indexes)].sort((left, right) => left - right);
}

/** Compile a deck, render every requested page through scene-web in headless Chrome/Edge, and write PNG files. */
export async function renderDeck(entry: string, options: RenderOptions = {}): Promise<RenderResult> {
  const compilation = await compileProject(entry, { allowFontDownload: false });
  const errors = compilation.diagnostics.filter((item) => item.severity === "error");
  if (errors.length) return { ok: false, diagnostics: compilation.diagnostics };
  const pages = compilation.scene.pages;
  if (pages.length === 0) {
    return { ok: false, diagnostics: [diagnostic("error", "RENDER_FAILED", "Presentation has no pages to render.", { phase: "render" })] };
  }
  const indexes = resolvePageIndexes(options.pages, pages.length);
  if (!indexes) {
    return { ok: false, diagnostics: [diagnostic("error", "RENDER_FAILED", `--pages must list page numbers between 1 and ${pages.length}.`, { phase: "render" })] };
  }
  const renderedPageIds = new Set(indexes.map((index) => pages[index]!.id));
  const diagnostics = [...compilation.diagnostics, ...previewApproximationDiagnostics(compilation.scene, renderedPageIds)];
  const scale = options.scale ?? 1;
  if (!Number.isFinite(scale) || scale <= 0) {
    return { ok: false, diagnostics: [diagnostic("error", "RENDER_FAILED", "--scale must be a positive number.", { phase: "render" })] };
  }
  const rootDir = compilation.source?.rootDir ?? dirname(resolve(entry));
  const prefix = resolvePrefix(rootDir, entry, options.name);
  const outDir = options.outDir ? resolve(options.outDir) : join(rootDir, "render");
  const runtime = await getBrowserRuntime();
  const html = renderHtml(compilation.scene, buildResources(compilation), runtime);
  const browser = findBrowser(options.browser);
  const shots = await capturePages({
    browser,
    html,
    pageSize: compilation.scene.size,
    pageIndexes: indexes,
    scale,
    ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
  });
  mkdirSync(outDir, { recursive: true });
  const width = Math.max(2, String(pages.length).length);
  const files: string[] = [];
  for (const index of indexes) {
    const file = join(outDir, `${prefix}-${String(index + 1).padStart(width, "0")}.png`);
    writeFileSync(file, shots.get(index)!);
    files.push(file);
  }
  // Drop stale PNGs from this prefix: all of them on a full render, only pages past the current count on a partial render.
  const written = new Set(files.map((file) => basename(file)));
  for (const name of readdirSync(outDir)) {
    if (!name.startsWith(`${prefix}-`) || !name.endsWith(".png")) continue;
    if (written.has(name)) continue;
    const suffix = name.slice(prefix.length + 1, -4);
    if (!/^\d+$/.test(suffix)) continue;
    const pageNumber = Number(suffix);
    if (options.pages === undefined || pageNumber > pages.length) {
      try { unlinkSync(join(outDir, name)); } catch { /* ignore cleanup races */ }
    }
  }
  return { ok: true, prefix, files, diagnostics };
}
