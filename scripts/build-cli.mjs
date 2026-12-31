// Build the distributed CLI executable: bundles first-party packages, keeps native/runtime npm packages external.
import { build } from "esbuild";
import { chmodSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(repoRoot, "dist", "cli");
const outfile = join(outDir, "faslide.mjs");
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// Prebundle the scene-web browser app for `faslide render`; the CLI embeds it as a string.
const runtime = await build({
  absWorkingDir: repoRoot,
  entryPoints: [join(repoRoot, "packages", "render", "src", "browser-app.ts")],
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
let runtimeJs = "";
let runtimeCss = "";
for (const file of runtime.outputFiles) {
  if (file.path.endsWith(".css")) runtimeCss += file.text;
  else runtimeJs += file.text;
}
const renderRuntimePlugin = {
  name: "render-runtime",
  setup(plugin) {
    plugin.onResolve({ filter: /(^|\/)browser-runtime(\.ts)?$/ }, () => ({ path: "browser-runtime", namespace: "render-runtime" }));
    plugin.onLoad({ filter: /.*/, namespace: "render-runtime" }, () => ({
      contents: `export async function getBrowserRuntime() { return ${JSON.stringify({ js: runtimeJs, css: runtimeCss })}; }`,
      loader: "js",
    }));
  },
};

await build({
  absWorkingDir: repoRoot,
  entryPoints: [join(repoRoot, "packages", "cli", "src", "bin.ts")],
  outfile,
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node22",
  minify: false,
  legalComments: "none",
  banner: { js: "#!/usr/bin/env node" },
  define: { __FASLIDE_BUNDLE__: "true" },
  external: ["esbuild", "fontkit", "harfbuzzjs", "tsx", "tsx/*"],
  plugins: [renderRuntimePlugin],
  logLevel: "info",
});
try { chmodSync(outfile, 0o755); } catch { /* Windows ACLs */ }
console.log(JSON.stringify({ ok: true, cli: outfile }));
