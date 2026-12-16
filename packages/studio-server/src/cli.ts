import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { writePptx } from "@faslide/pptx";
import { compileProject, type CompiledProject } from "@faslide/compiler";
import type { CompileResult } from "@faslide/core";
import { findFontLibraryEntry, libraryFontAvailability, loadFontLibraryRegistry, resolveLibraryFontBytes } from "@faslide/fonts";

export { collectAssetPaths, compileProject, imageSizeAndMime, loadAssets, loadDeckEntry, sha256Hex } from "@faslide/compiler";

export interface CommandOptions {
  json?: boolean;
  strict?: boolean;
  output?: string;
  outDir?: string;
  port?: number;
  noOpen?: boolean;
}

export interface RunOutcome {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const prepare = (entry: string): Promise<CompiledProject> => compileProject(entry);

function reportDiagnostics(result: CompileResult): { errors: string[]; warnings: string[] } {
  const errors = result.diagnostics.filter((d) => d.severity === "error").map((d) => `${d.code}: ${d.message}`);
  const warnings = result.diagnostics.filter((d) => d.severity === "warning").map((d) => `${d.code}: ${d.message}`);
  return { errors, warnings };
}

/** Run check: compile only, no files written. */
export async function checkDeck(entry: string, options: CommandOptions = {}): Promise<RunOutcome> {
  try {
    const { result } = await prepare(entry);
    const { errors, warnings } = reportDiagnostics(result);
    const strictFailure = !!options.strict && warnings.length > 0;
    const ok = errors.length === 0 && !strictFailure;
    const payload = {
      ok,
      format: "check",
      pages: result.scene.pages.length,
      pageHashes: result.pageHashes,
      diagnostics: result.diagnostics,
      errors,
      warnings,
    };
    if (options.json) {
      return { exitCode: ok ? 0 : 1, stdout: JSON.stringify(payload) + "\n", stderr: "" };
    }
    const lines = [`check ${entry}`, `pages: ${payload.pages}`, `errors: ${errors.length} · warnings: ${warnings.length}`];
    for (const item of errors) lines.push(`  ✗ ${item}`);
    for (const item of warnings) lines.push(`  ⚠ ${item}`);
    return { exitCode: ok ? 0 : 1, stdout: "", stderr: lines.join("\n") + "\n" };
  } catch (error) {
    return failure(error, options);
  }
}

function defaultOutput(entryPath: string): string {
  const ext = extname(entryPath);
  const stem = basename(entryPath, ext);
  return join(dirname(entryPath), `${stem}.pptx`);
}

function atomicWrite(path: string, bytes: Uint8Array): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, bytes);
  renameSync(tmp, path);
}

/** Build a native PPTX. Every error or warning blocks output; successful builds are written atomically. */
export async function buildDeck(entry: string, options: CommandOptions = {}): Promise<RunOutcome> {
  try {
    const { doc, entryPath, assets, fonts, result } = await prepare(entry);
    const { errors, warnings } = reportDiagnostics(result);
    if (errors.length || warnings.length) {
      const payload = { ok: false, format: "pptx", pages: result.scene.pages.length, errors, warnings, diagnostics: result.diagnostics };
      if (options.json) return { exitCode: 1, stdout: JSON.stringify(payload) + "\n", stderr: "" };
      const warningCount = warnings.length ? ` · ${warnings.length} warnings` : "";
      const lines = [`build failed (${errors.length} errors${warningCount})`, ...errors.map((e) => `  ✗ ${e}`), ...warnings.map((w) => `  ⚠ ${w}`)];
      return { exitCode: 1, stdout: "", stderr: lines.join("\n") + "\n" };
    }
    const outPath = resolve(options.output ?? defaultOutput(entryPath));
    const bytes = await writePptx(result.scene, { fonts, images: assets }, { title: doc.meta.title, creator: doc.meta.author, deterministic: true });
    atomicWrite(outPath, bytes);
    const payload = { ok: true, format: "pptx", outPath, bytes: bytes.byteLength, pages: result.scene.pages.length, errors, warnings };
    if (options.json) return { exitCode: 0, stdout: JSON.stringify(payload) + "\n", stderr: "" };
    return {
      exitCode: 0,
      stdout: `✓ Generated ${outPath} · ${payload.pages} pages · ${(payload.bytes / 1024).toFixed(1)} KB\n`,
      stderr: "",
    };
  } catch (error) {
    return failure(error, options);
  }
}

/** Emit the internal deterministic Scene snapshot (debug/audit). */
export async function sceneDeck(entry: string, options: CommandOptions = {}): Promise<RunOutcome> {
  try {
    const { result } = await prepare(entry);
    const { errors, warnings } = reportDiagnostics(result);
    const strictFailure = !!options.strict && warnings.length > 0;
    if (errors.length || strictFailure) {
      const payload = { ok: false, format: "scene", errors, warnings, diagnostics: result.diagnostics };
      if (options.json) return { exitCode: 1, stdout: JSON.stringify(payload) + "\n", stderr: "" };
      return { exitCode: 1, stdout: "", stderr: `scene failed: ${errors.concat(warnings).join("\n")}\n` };
    }
    const output = options.output ? resolve(options.output) : null;
    const json = JSON.stringify(result.scene, null, 2) + "\n";
    if (output) {
      mkdirSync(dirname(output), { recursive: true });
      writeFileSync(output, json, "utf8");
    }
    const payload = { ok: true, format: "scene", outPath: output, pages: result.scene.pages.length, pageHashes: result.pageHashes, warnings };
    if (options.json) return { exitCode: 0, stdout: JSON.stringify(payload) + "\n", stderr: "" };
    if (!output) return { exitCode: 0, stdout: json, stderr: "" };
    return { exitCode: 0, stdout: "", stderr: `Scene written to ${output}\n` };
  } catch (error) {
    return failure(error, options);
  }
}

function failure(error: unknown, options: CommandOptions): RunOutcome {
  const message = error instanceof Error ? error.message : String(error);
  if (options.json) {
    return { exitCode: 1, stdout: JSON.stringify({ ok: false, error: { code: "CLI_ERROR", message } }) + "\n", stderr: "" };
  }
  return { exitCode: 1, stdout: "", stderr: `Error: ${message}\n` };
}

/**
 * Internal font command used by the public `faslide fonts [name...]` wrapper.
 * Fonts are never bundled; list reports cached/downloadable/missing, ensure downloads into
 * `$FASLIDE_HOME/assets/fonts` (default ~/.faslide/assets/fonts).
 */
export async function runFontsCli(args: string[]): Promise<RunOutcome> {
  const json = args.includes("--json");
  const positional = args.filter((arg) => arg !== "--json");
  const action = positional.shift() ?? "list";
  try {
    if (action === "list") {
      const registry = loadFontLibraryRegistry();
      const fonts = registry.fonts.map((entry) => {
        const availability = libraryFontAvailability(entry.file);
        return { key: entry.key, family: entry.family, file: entry.file, category: entry.category, license: entry.license, status: availability.status, cachePath: availability.cachePath };
      });
      const payload = { ok: true, format: "fonts-list", fonts, systemFonts: registry.systemFonts };
      if (json) return { exitCode: 0, stdout: JSON.stringify(payload) + "\n", stderr: "" };
      const lines = [`Font library: ${fonts.length} built-in (on-demand cache/download) · ${registry.systemFonts.length} system references (not embedded)`];
      for (const item of fonts) lines.push(`  ${item.status.padEnd(11)} ${item.family.padEnd(26)} ${item.key} · ${item.file}`);
      return { exitCode: 0, stdout: lines.join("\n") + "\n", stderr: "" };
    }
    if (action === "ensure") {
      if (!positional.length) throw new Error("fonts ensure requires at least one font key / family / file");
      const ensured = [];
      for (const ref of positional) {
        if (!findFontLibraryEntry(ref)) throw new Error(`Unknown font: ${ref}`);
        const bytes = await resolveLibraryFontBytes(ref);
        const availability = libraryFontAvailability(ref);
        ensured.push({ requested: ref, family: availability.entry?.family, file: availability.file, status: availability.status, bytes: bytes.byteLength, cachePath: availability.cachePath });
      }
      const payload = { ok: true, format: "fonts-ensure", fonts: ensured };
      if (json) return { exitCode: 0, stdout: JSON.stringify(payload) + "\n", stderr: "" };
      return { exitCode: 0, stdout: ensured.map((item) => `✓ ${item.family} (${item.file}) ${item.status} · ${(item.bytes / 1024 / 1024).toFixed(1)} MB → ${item.cachePath}`).join("\n") + "\n", stderr: "" };
    }
    throw new Error(`Unknown font operation: ${action}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (json) return { exitCode: 1, stdout: JSON.stringify({ ok: false, error: { code: "FONTS_CLI_ERROR", message } }) + "\n", stderr: "" };
    return { exitCode: 1, stdout: "", stderr: `Font operation failed: ${message}\n` };
  }
}
