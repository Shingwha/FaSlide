import { buildProject, checkProject } from "@faslide/build";
import { renderDeck } from "@faslide/render";
import { diagnostic, formatReceived, PRESET_SHAPE_CATEGORY_ORDER, PRESET_SHAPE_DESCRIPTIONS, PRESET_SHAPE_NAMES, type Diagnostic } from "@faslide/contracts";
import {
  libraryFontAvailability,
  loadFontLibraryRegistry,
  resolveLibraryFontBytes,
  type FontLibraryOptions,
} from "@faslide/fonts";
import { LIBRARY_ICON_NAMES } from "../../sdk/src/icon-library";

export interface BuildOptions {
  output?: string;
  json?: boolean;
}

export interface CheckCliOptions {
  json?: boolean;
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

const PREVIEW_FIDELITY_REF = "skill/faslide/references/api.md#preview-fidelity";

/** One aggregated line for all preview-approximation warnings of a run (details stay in --json). */
function formatPreviewApproximation(warnings: readonly Diagnostic[]): string {
  const labels = new Set<string>();
  for (const item of warnings) {
    const details = item.details as { labels?: string[] } | undefined;
    for (const label of details?.labels ?? []) labels.add(label);
  }
  const pages = warnings.length;
  const features = labels.size ? ` (${[...labels].join(", ")})` : "";
  return `⚠ PREVIEW_APPROXIMATION: ${pages} page${pages === 1 ? " uses" : "s use"} approximate preview${pages === 1 ? "" : "s"}${features}; the exported PPTX is native. See ${PREVIEW_FIDELITY_REF}.`;
}

function locatorSuffix(item: Diagnostic): string {
  const locator = item.locator;
  if (!locator) return "";
  const parts: string[] = [];
  if (locator.slideNumber !== undefined) parts.push(`slide ${locator.slideNumber}`);
  if (locator.slideId !== undefined) parts.push(locator.slideId);
  if (locator.path !== undefined) parts.push(locator.path);
  if (locator.name !== undefined) parts.push(`name ${JSON.stringify(locator.name)}`);
  if (locator.nodeId !== undefined) parts.push(`node ${locator.nodeId}`);
  return parts.length ? ` [${parts.join(" · ")}]` : "";
}

function detailLines(item: Diagnostic, indent: string): string[] {
  const lines: string[] = [];
  if (item.expected !== undefined) lines.push(`${indent}expected: ${item.expected}`);
  if (item.received !== undefined) lines.push(`${indent}received: ${formatReceived(item.received)}`);
  if (item.hint !== undefined) lines.push(`${indent}hint: ${item.hint}`);
  return lines;
}

function formatWarnings(diagnostics: readonly Diagnostic[]): string {
  const warnings = diagnostics.filter((item) => item.severity === "warning");
  const preview = warnings.filter((item) => item.code === "PREVIEW_APPROXIMATION");
  const lines: string[] = [];
  for (const item of warnings) {
    if (item.code === "PREVIEW_APPROXIMATION") continue;
    lines.push(`⚠ ${item.code}: ${item.message}${locatorSuffix(item)}`);
    lines.push(...detailLines(item, "  "));
  }
  if (preview.length) lines.push(formatPreviewApproximation(preview));
  return lines.join("\n");
}

function formatFailure(action: string, diagnostics: readonly Diagnostic[]): string {
  const errors = diagnostics.filter((item) => item.severity === "error");
  const warnings = diagnostics.filter((item) => item.severity === "warning");
  const lines = [`${action} failed (${errors.length} errors${warnings.length ? ` · ${warnings.length} warnings` : ""})`];
  for (const item of errors) {
    lines.push(`  ✗ ${item.code}: ${item.message}${locatorSuffix(item)}`);
    lines.push(...detailLines(item, "    "));
  }
  if (warnings.length) lines.push(...formatWarnings(warnings).split("\n").filter(Boolean).map((line) => `  ${line}`));
  return lines.join("\n") + "\n";
}

/** Build one native PPTX through the stable build API. */
export async function buildDeck(entry: string, options: BuildOptions = {}): Promise<RunOutcome> {
  try {
    const result = await buildProject(entry, { output: options.output, deterministic: true, allowFontDownload: false });
    if (!result.ok) {
      if (options.json) {
        return { exitCode: 1, stdout: JSON.stringify({ ok: false, diagnostics: result.diagnostics, ...(result.capabilities ? { capabilities: result.capabilities } : {}) }) + "\n", stderr: "" };
      }
      return { exitCode: 1, stdout: "", stderr: formatFailure("build", result.diagnostics) };
    }
    if (options.json) {
      return {
        exitCode: 0,
        stdout: JSON.stringify({ ok: true, outputPath: result.outputPath, bytes: result.bytes.byteLength, diagnostics: result.diagnostics, capabilities: result.capabilities, fontEmbedding: result.fontEmbedding }) + "\n",
        stderr: "",
      };
    }
    const warnings = formatWarnings(result.diagnostics);
    const usedFonts = result.fontEmbedding.faces.filter((face) => face.used).length;
    const embeddedFonts = result.fontEmbedding.faces.filter((face) => face.embedded).length;
    return {
      exitCode: 0,
      stdout: `✓ Generated ${result.outputPath} · ${(result.bytes.byteLength / 1024).toFixed(1)} KB\nFonts: ${embeddedFonts}/${usedFonts} embedded (${result.fontEmbedding.mode})\n`,
      stderr: warnings ? warnings + "\n" : "",
    };
  } catch (error) {
    return failure(error);
  }
}

/** Compile and validate a project without writing a PPTX. */
export async function checkDeck(entry: string, options: CheckCliOptions = {}): Promise<RunOutcome> {
  const result = await checkProject(entry, { allowFontDownload: false });
  if (options.json) {
    return { exitCode: result.ok ? 0 : 1, stdout: JSON.stringify(result) + "\n", stderr: "" };
  }
  if (!result.ok) return { exitCode: 1, stdout: "", stderr: formatFailure("check", result.diagnostics) };
  const warnings = formatWarnings(result.diagnostics);
  const warningCount = result.diagnostics.filter((item) => item.severity === "warning").length;
  return { exitCode: 0, stdout: `✓ Check passed${warningCount ? ` · ${warningCount} warning${warningCount === 1 ? "" : "s"}` : ""}\n`, stderr: warnings ? warnings + "\n" : "" };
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
    const warnings = formatWarnings(result.diagnostics);
    if (!result.ok) {
      if (options.json) {
        return { exitCode: 1, stdout: JSON.stringify({ ok: false, diagnostics: result.diagnostics }) + "\n", stderr: "" };
      }
      return { exitCode: 1, stdout: "", stderr: formatFailure("render", result.diagnostics) };
    }
    if (options.json) {
      return {
        exitCode: 0,
        stdout: JSON.stringify({ ok: true, prefix: result.prefix, files: result.files, diagnostics: result.diagnostics }) + "\n",
        stderr: warnings ? warnings + "\n" : "",
      };
    }
    return {
      exitCode: 0,
      stdout: result.files.join("\n") + "\n",
      stderr: warnings ? warnings + "\n" : "",
    };
  } catch (error) {
    if (options.json) {
      return {
        exitCode: 1,
        stdout: JSON.stringify({ ok: false, diagnostics: [diagnostic("error", "RENDER_FAILED", errorMessage(error), { phase: "render" })] }) + "\n",
        stderr: "",
      };
    }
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
