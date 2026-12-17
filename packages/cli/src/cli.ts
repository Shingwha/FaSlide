import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { compileProject } from "@faslide/compiler";
import { libraryFontAvailability, loadFontLibraryRegistry, resolveLibraryFontBytes } from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";

export interface BuildOptions {
  output?: string;
}

export interface RunOutcome {
  exitCode: number;
  stdout: string;
  stderr: string;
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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function failure(error: unknown): RunOutcome {
  return { exitCode: 1, stdout: "", stderr: `Error: ${errorMessage(error)}\n` };
}

/** Build one native PPTX. Warnings and errors block output; successful builds are written atomically. */
export async function buildDeck(entry: string, options: BuildOptions = {}): Promise<RunOutcome> {
  try {
    const { doc, entryPath, assets, fonts, result } = await compileProject(entry);
    const errors = result.diagnostics.filter((item) => item.severity === "error").map((item) => `${item.code}: ${item.message}`);
    const warnings = result.diagnostics.filter((item) => item.severity === "warning").map((item) => `${item.code}: ${item.message}`);
    if (errors.length || warnings.length) {
      const warningCount = warnings.length ? ` · ${warnings.length} warnings` : "";
      const lines = [`build failed (${errors.length} errors${warningCount})`, ...errors.map((item) => `  ✗ ${item}`), ...warnings.map((item) => `  ⚠ ${item}`)];
      return { exitCode: 1, stdout: "", stderr: lines.join("\n") + "\n" };
    }
    const outPath = resolve(options.output ?? defaultOutput(entryPath));
    const bytes = await writePptx(result.scene, { fonts, images: assets }, { title: doc.meta.title, creator: doc.meta.author, deterministic: true });
    atomicWrite(outPath, bytes);
    return {
      exitCode: 0,
      stdout: `✓ Generated ${outPath} · ${result.scene.pages.length} pages · ${(bytes.byteLength / 1024).toFixed(1)} KB\n`,
      stderr: "",
    };
  } catch (error) {
    return failure(error);
  }
}

/** Inspect the local font cache or prewarm fonts by registry key, family or file. */
export async function runFontsCli(args: string[]): Promise<RunOutcome> {
  const positional = [...args];
  const action = positional.shift() ?? "list";
  try {
    if (action === "list") {
      const registry = loadFontLibraryRegistry();
      const lines = [`Font library: ${registry.fonts.length} built-in (on-demand cache/download) · ${registry.systemFonts.length} system references (not embedded)`];
      for (const entry of registry.fonts) {
        const availability = libraryFontAvailability(entry.file);
        lines.push(`  ${availability.status.padEnd(11)} ${entry.family.padEnd(26)} ${entry.key} · ${entry.file}`);
      }
      return { exitCode: 0, stdout: lines.join("\n") + "\n", stderr: "" };
    }
    if (action === "ensure") {
      if (!positional.length) throw new Error("fonts ensure requires at least one font key / family / file");
      const lines: string[] = [];
      for (const ref of positional) {
        const bytes = await resolveLibraryFontBytes(ref);
        const availability = libraryFontAvailability(ref);
        lines.push(`✓ ${availability.entry?.family} (${availability.file}) ${availability.status} · ${(bytes.byteLength / 1024 / 1024).toFixed(1)} MB → ${availability.cachePath}`);
      }
      return { exitCode: 0, stdout: lines.join("\n") + "\n", stderr: "" };
    }
    throw new Error(`Unknown font operation: ${action}`);
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Font operation failed: ${errorMessage(error)}\n` };
  }
}
