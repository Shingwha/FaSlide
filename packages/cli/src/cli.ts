import { buildProject } from "@faslide/build";
import { renderDeck } from "@faslide/render";
import { PRESET_SHAPE_CATEGORY_ORDER, PRESET_SHAPE_DESCRIPTIONS, PRESET_SHAPE_NAMES } from "@faslide/contracts";
import {
  libraryFontAvailability,
  loadFontLibraryRegistry,
  resolveLibraryFontBytes,
  type FontLibraryOptions,
} from "@faslide/fonts";
import { LIBRARY_ICON_NAMES } from "../../sdk/src/icon-library";

export interface BuildOptions {
  output?: string;
}

export interface RunOutcome {
  exitCode: number;
  stdout: string;
  stderr: string;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function failure(error: unknown): RunOutcome {
  return { exitCode: 1, stdout: "", stderr: `Error: ${errorMessage(error)}\n` };
}

/** Build one native PPTX through the stable build API. */
export async function buildDeck(entry: string, options: BuildOptions = {}): Promise<RunOutcome> {
  try {
    const result = await buildProject(entry, { output: options.output, deterministic: true, allowFontDownload: false });
    if (!result.ok) {
      const errors = result.diagnostics.filter((item) => item.severity === "error");
      const warnings = result.diagnostics.filter((item) => item.severity === "warning");
      const lines = [
        `build failed (${errors.length} errors${warnings.length ? ` · ${warnings.length} warnings` : ""})`,
        ...errors.map((item) => `  ✗ ${item.code}: ${item.message}`),
        ...warnings.map((item) => `  ⚠ ${item.code}: ${item.message}`),
      ];
      return { exitCode: 1, stdout: "", stderr: lines.join("\n") + "\n" };
    }
    const warnings = result.diagnostics.filter((item) => item.severity === "warning");
    const usedFonts = result.fontEmbedding.faces.filter((face) => face.used).length;
    const embeddedFonts = result.fontEmbedding.faces.filter((face) => face.embedded).length;
    return {
      exitCode: 0,
      stdout: `✓ Generated ${result.outputPath} · ${(result.bytes.byteLength / 1024).toFixed(1)} KB\nFonts: ${embeddedFonts}/${usedFonts} embedded (${result.fontEmbedding.mode}) · Capabilities: ${result.capabilities.items.length}\n`,
      stderr: warnings.length
        ? warnings.map((item) => `⚠ ${item.code}: ${item.message}`).join("\n") + "\n"
        : "",
    };
  } catch (error) {
    return failure(error);
  }
}

export interface RenderCliOptions {
  outDir?: string;
  name?: string;
  pages?: number[];
  scale?: number;
  browser?: string;
  json?: boolean;
}

/** Render one deck to per-page PNGs through the web renderer. */
export async function runRenderCli(entry: string, options: RenderCliOptions = {}): Promise<RunOutcome> {
  try {
    const result = await renderDeck(entry, {
      ...(options.outDir !== undefined ? { outDir: options.outDir } : {}),
      ...(options.name !== undefined ? { name: options.name } : {}),
      ...(options.pages !== undefined ? { pages: options.pages } : {}),
      ...(options.scale !== undefined ? { scale: options.scale } : {}),
      ...(options.browser !== undefined ? { browser: options.browser } : {}),
    });
    const warnings = result.diagnostics
      .filter((item) => item.severity === "warning")
      .map((item) => `⚠ ${item.code}: ${item.message}`)
      .join("\n");
    if (!result.ok) {
      const errors = result.diagnostics.filter((item) => item.severity === "error");
      const lines = [
        `render failed (${errors.length} errors)`,
        ...errors.map((item) => `  ✗ ${item.code}: ${item.message}`),
        ...(warnings ? [warnings] : []),
      ];
      return { exitCode: 1, stdout: "", stderr: lines.join("\n") + "\n" };
    }
    if (options.json) {
      return {
        exitCode: 0,
        stdout: JSON.stringify({ ok: true, prefix: result.prefix, files: result.files }) + "\n",
        stderr: warnings ? warnings + "\n" : "",
      };
    }
    return {
      exitCode: 0,
      stdout: result.files.join("\n") + "\n",
      stderr: warnings ? warnings + "\n" : "",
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

/** List built-in icon names. */
export async function runIconsCli(args: string[]): Promise<RunOutcome> {
  try {
    const names = [...LIBRARY_ICON_NAMES] as string[];
    const [action, ...requested] = args;
    if (action === "list") {
      if (requested.length) throw new Error("Usage: faslide icons list");
      return plainList(names);
    }
    throw new Error(action ? `Unknown icons operation: ${action}` : "Usage: faslide icons list");
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Icon operation failed: ${errorMessage(error)}\n` };
  }
}

/** List the built-in native preset shape names accepted by presetShape(). */
function formatShapeList(): string {
  const lines: string[] = [];
  for (const category of PRESET_SHAPE_CATEGORY_ORDER) {
    const names = PRESET_SHAPE_NAMES.filter((name) => PRESET_SHAPE_DESCRIPTIONS[name].category === category);
    if (!names.length) continue;
    if (lines.length) lines.push("");
    lines.push(category);
    const width = Math.max(...names.map((name) => name.length));
    for (const name of names) lines.push(`  ${name.padEnd(width + 2)}${PRESET_SHAPE_DESCRIPTIONS[name].description}`);
  }
  return lines.join("\n") + "\n";
}

export function runShapesCli(args: string[]): RunOutcome {
  try {
    const [action, ...rest] = args;
    if (action === "list") {
      if (rest.length) throw new Error("Usage: faslide shapes list");
      return { exitCode: 0, stdout: formatShapeList(), stderr: "" };
    }
    throw new Error(action ? `Unknown shapes operation: ${action}. Built-in shapes require no fetch.` : "Usage: faslide shapes list");
  } catch (error) {
    return { exitCode: 1, stdout: "", stderr: `Shape operation failed: ${errorMessage(error)}\n` };
  }
}
