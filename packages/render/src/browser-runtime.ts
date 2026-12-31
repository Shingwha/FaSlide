import { build } from "esbuild";
import { fileURLToPath } from "node:url";

export interface BrowserRuntime {
  js: string;
  css: string;
}

/**
 * Bundle the scene-web browser app on demand for local development and tests.
 * The CLI build replaces this module with the prebuilt bundle so installed
 * runtimes never depend on scene-web sources.
 */
export async function getBrowserRuntime(): Promise<BrowserRuntime> {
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
