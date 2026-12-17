import { existsSync, statSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import type { DeckSpec } from "@faslide/sdk";

declare const __FASLIDE_BUNDLE__: boolean;

export interface LoadedAuthorDeck {
  source: DeckSpec;
  entryPath: string;
  rootDir: string;
}

function resolveCodeEntry(entry: string): string {
  const absolute = resolve(entry);
  if (!existsSync(absolute)) throw new Error(`Deck entry does not exist: ${absolute}`);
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
 * pages/components are therefore re-evaluated on every compile (Studio hot reload included).
 * Project-local assets are still resolved against the original entry directory, not this temp bundle.
 */
export async function loadDeckEntry(entry: string): Promise<LoadedAuthorDeck> {
  const entryPath = resolveCodeEntry(entry);
  const tempDir = await mkdtemp(join(tmpdir(), "faslide-entry-"));
  const outfile = join(tempDir, "deck.mjs");
  // In a packaged CLI the SDK runtime is resolved by the registered Node hook beside this bundle.
  const bundleMode = typeof __FASLIDE_BUNDLE__ !== "undefined" && __FASLIDE_BUNDLE__;
  const external = bundleMode ? ["@faslide/sdk", "@faslide/sdk/icons", "@faslide/core", "@faslide/core/zip", "@faslide/components"] : [];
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
        sourcemap: "inline",
        logLevel: "silent",
        banner: { js: "import { createRequire as __faslideCreateRequire } from 'node:module'; const require = __faslideCreateRequire(import.meta.url);" },
      });
      if (!result.outputFiles?.length) throw new Error("入口打包没有输出");
      await writeFile(outfile, result.outputFiles[0]!.contents);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`无法加载入口 ${entryPath}: ${message}`);
    }
    let mod: { default?: unknown };
    try {
      mod = (await import(`${pathToFileURL(outfile).href}?v=${Date.now()}-${Math.random()}`)) as { default?: unknown };
    } catch (error) {
      throw new Error(`入口执行失败 ${entryPath}: ${error instanceof Error ? error.message : String(error)}`);
    }
    let source = mod.default as any;
    if (source && typeof source === "object" && "default" in source && source.default) source = source.default;
    if (!source || typeof source !== "object" || source.kind !== "deck" || !Array.isArray(source.sections)) {
      throw new Error("入口模块必须 default export defineDeck(...) 得到的 DeckSpec");
    }
    return { source: source as DeckSpec, entryPath, rootDir: dirname(entryPath) };
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}
