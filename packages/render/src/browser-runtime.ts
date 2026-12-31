import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

export interface BrowserRuntime {
  js: string;
  css: string;
}

/**
 * Packaged CLI builds ship render-runtime.json next to the CLI entry point.
 * Development and tests fall back to bundling the scene-web browser app on demand.
 */
function prebuiltRuntime(): BrowserRuntime | undefined {
  try {
    const file = join(dirname(fileURLToPath(import.meta.url)), "render-runtime.json");
    if (!existsSync(file)) return undefined;
    const parsed = JSON.parse(readFileSync(file, "utf8")) as Partial<BrowserRuntime>;
    return typeof parsed.js === "string" && typeof parsed.css === "string" ? { js: parsed.js, css: parsed.css } : undefined;
  } catch {
    return undefined;
  }
}

async function bundleRuntime(): Promise<BrowserRuntime> {
  const entry = fileURLToPath(new URL("./browser-app.ts", import.meta.url));
  const result = await build({
    entryPoints: [entry],
    outdir: "render-runtime",
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minify: true,
    legalComments: "none",
    logLevel: "silent",
  });
  let js = "";
  let css = "";
  for (const file of result.outputFiles ?? []) {
    if (file.path.endsWith(".css")) css += file.text;
    else js += file.text;
  }
  return { js, css };
}

export async function getBrowserRuntime(): Promise<BrowserRuntime> {
  return prebuiltRuntime() ?? bundleRuntime();
}
