import { existsSync, statSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build, type Plugin } from "esbuild";
import type { Presentation } from "@faslide/sdk";

declare const __FASLIDE_BUNDLE__: boolean;

const requireFromCompiler = createRequire(import.meta.url);

/** In source/dev builds, resolve @faslide/* from the compiler's own workspace so decks can live anywhere. */
const faslideSdkPlugin: Plugin = {
  name: "faslide-sdk-resolve",
  setup(buildApi) {
    buildApi.onResolve({ filter: /^@faslide\// }, (args) => {
      try {
        return { path: requireFromCompiler.resolve(args.path) };
      } catch {
        return undefined;
      }
    });
  },
};

interface LoadedAuthorDeck {
  source: Presentation;
  entryPath: string;
  rootDir: string;
}

function resolveCodeEntry(entry: string): string {
  const absolute = resolve(entry);
  if (!existsSync(absolute)) throw new Error(`Deck entry not found: ${absolute}`);
  const stat = statSync(absolute);
  if (stat.isDirectory()) {
    const candidate = join(absolute, "deck.ts");
    if (!existsSync(candidate)) throw new Error(`Directory has no deck.ts entry: ${absolute}`);
    return candidate;
  }
  if (!/\.(?:[cm]?ts|js|mjs)$/i.test(absolute) || absolute.toLowerCase().endsWith(".json")) {
    throw new Error(`Deck entry must be a TypeScript/JavaScript module: ${absolute}`);
  }
  return absolute;
}

/**
 * Load a code-project module graph into a fresh self-contained ESM bundle. Static imports of
 * pages, ui, and lib modules are therefore re-evaluated on every compile.
 * Project-local assets are still resolved against the original entry directory, not this temp bundle.
 */
export async function loadDeckEntry(entry: string): Promise<LoadedAuthorDeck> {
  const entryPath = resolveCodeEntry(entry);
  const tempDir = await mkdtemp(join(tmpdir(), "faslide-entry-"));
  const outfile = join(tempDir, "deck.mjs");
  // In a packaged CLI the SDK runtime is resolved by the registered Node hook beside this bundle.
  const bundleMode = typeof __FASLIDE_BUNDLE__ !== "undefined" && __FASLIDE_BUNDLE__;
  const external = bundleMode ? ["@faslide/sdk", "@faslide/sdk/icons", "@faslide/core", "@faslide/core/zip"] : [];
  try {
    try {
      const result = await build({
        absWorkingDir: dirname(entryPath),
        entryPoints: [entryPath],
        outfile,
        write: false,
        bundle: true,
        format: "esm",
        platform: "node",
        target: "node22",
        external,
        plugins: bundleMode ? [] : [faslideSdkPlugin],
        sourcemap: "inline",
        logLevel: "silent",
        banner: { js: "import { createRequire as __faslideCreateRequire } from 'node:module'; const require = __faslideCreateRequire(import.meta.url);" },
      });
      if (!result.outputFiles?.length) throw new Error("The entry bundle produced no output.");
      await writeFile(outfile, result.outputFiles[0]!.contents);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Could not load entry ${entryPath}: ${message}`);
    }
    let mod: { default?: unknown };
    try {
      mod = (await import(`${pathToFileURL(outfile).href}?v=${Date.now()}-${Math.random()}`)) as { default?: unknown };
    } catch (error) {
      throw new Error(`Entry execution failed for ${entryPath}: ${error instanceof Error ? error.message : String(error)}`);
    }
    let source = mod.default as any;
    if (source && typeof source === "object" && "default" in source && source.default) source = source.default;
    if (!source || typeof source !== "object" || (source as Record<string, unknown>).kind !== "presentation" || !Array.isArray(source.sections)) {
      throw new Error("The entry module must default-export a Presentation created by definePresentation(...).");
    }
    return { source: source as Presentation, entryPath, rootDir: dirname(entryPath) };
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}
