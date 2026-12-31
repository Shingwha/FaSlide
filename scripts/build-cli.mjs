// Build the distributed CLI executable: bundles first-party packages, keeps native/runtime npm packages external.
import { build } from "esbuild";
import { chmodSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(repoRoot, "dist", "cli");
const outfile = join(outDir, "faslide.mjs");
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// Prebundle the scene-web browser app for `faslide render`; the CLI reads render-runtime.json beside its entry.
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
writeFileSync(join(outDir, "render-runtime.json"), JSON.stringify({ js: runtimeJs, css: runtimeCss }));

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
  logLevel: "info",
});
try { chmodSync(outfile, 0o755); } catch { /* Windows ACLs */ }
console.log(JSON.stringify({ ok: true, cli: outfile }));
