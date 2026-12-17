import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { compileProject } from "@faslide/compiler";
import {
  libraryFontAvailability,
  loadFontLibraryRegistry,
  resolveLibraryFontBytes,
  type FontLibraryOptions,
} from "@faslide/fonts";
import { writePptx } from "@faslide/pptx";
import { LIBRARY_ICON_NAMES } from "../../sdk/src/icon-library";
import { PRESET_SHAPE_NAMES } from "../../sdk/src/presets";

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
    const { doc, entryPath, assets, fonts, result } = await compileProject(entry, { allowFontDownload: false });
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

function editDistance(left: string, right: string): number {
  const a = left.toLowerCase();
  const b = right.toLowerCase();
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const previous = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = previous;
    }
  }
  return row[b.length]!;
}

function closestName(input: string, names: readonly string[]): string | undefined {
  let best: string | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const name of names) {
    const distance = editDistance(input, name);
    if (distance < bestDistance) {
      best = name;
      bestDistance = distance;
    }
  }
  const allowed = Math.max(2, Math.floor(input.length * 0.35));
  return bestDistance <= allowed ? best : undefined;
}

function requireKnownNames(kind: "font" | "icon" | "shape", requested: readonly string[], known: readonly string[]): void {
  const knownSet = new Set(known);
  for (const name of requested) {
    if (knownSet.has(name)) continue;
    const suggestion = closestName(name, known);
    const hint = suggestion ? ` Did you mean "${suggestion}"?` : "";
    throw new Error(`Unknown ${kind}: ${JSON.stringify(name)}.${hint} Run "faslide ${kind === "font" ? "fonts" : `${kind}s`} list" to see available names.`);
  }
}

function plainList(names: readonly string[]): RunOutcome {
  return { exitCode: 0, stdout: names.join("\n") + (names.length ? "\n" : ""), stderr: "" };
}

/** List built-in font family names or explicitly fetch named fonts into the local cache. */
export async function runFontsCli(args: string[], options: Pick<FontLibraryOptions, "fetch"> = {}): Promise<RunOutcome> {
  try {
    const [action, ...names] = args;
    const registry = loadFontLibraryRegistry();
    const families = registry.fonts.map((entry) => entry.family);
    if (action === "list") {
      if (names.length) throw new Error("Usage: faslide fonts list");
      return plainList(families);
    }
    if (action === "fetch") {
      if (!names.length) throw new Error("Usage: faslide fonts fetch <family...>");
      requireKnownNames("font", names, families);
      const lines: string[] = [];
      for (const family of [...new Set(names)]) {
        const status = libraryFontAvailability(family).status;
        await resolveLibraryFontBytes(family, { ...(options.fetch ? { fetch: options.fetch } : {}), allowDownload: true });
        lines.push(`✓ ${family}: ${status === "cached" ? "already available" : "downloaded"}`);
      }
      return { exitCode: 0, stdout: lines.join("\n") + "\n", stderr: "" };
    }
    throw new Error(action ? `Unknown fonts operation: ${action}` : "Usage: faslide fonts list | faslide fonts fetch <family...>");
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Font operation failed: ${errorMessage(error)}\n` };
  }
}

/** List built-in icon names or explicitly request named icon resources. */
export async function runIconsCli(args: string[]): Promise<RunOutcome> {
  try {
    const names = [...LIBRARY_ICON_NAMES] as string[];
    const [action, ...requested] = args;
    if (action === "list") {
      if (requested.length) throw new Error("Usage: faslide icons list");
      return plainList(names);
    }
    if (action === "fetch") {
      if (!requested.length) throw new Error("Usage: faslide icons fetch <name...>");
      requireKnownNames("icon", requested, names);
      // All current icons ship with the CLI. Future optional resources use this same explicit command.
      return { exitCode: 0, stdout: requested.map((name) => `✓ ${name}: already available`).join("\n") + "\n", stderr: "" };
    }
    throw new Error(action ? `Unknown icons operation: ${action}` : "Usage: faslide icons list | faslide icons fetch <name...>");
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Icon operation failed: ${errorMessage(error)}\n` };
  }
}

/** List the built-in native preset shape names accepted by presetShape(). */
export function runShapesCli(args: string[]): RunOutcome {
  try {
    const [action, ...rest] = args;
    if (action === "list") {
      if (rest.length) throw new Error("Usage: faslide shapes list");
      return plainList(PRESET_SHAPE_NAMES);
    }
    throw new Error(action ? `Unknown shapes operation: ${action}. Built-in shapes require no fetch.` : "Usage: faslide shapes list");
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Shape operation failed: ${errorMessage(error)}\n` };
  }
}
