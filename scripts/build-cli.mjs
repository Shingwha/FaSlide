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
await build({
  absWorkingDir: repoRoot,
  entryPoints: [join(repoRoot, "packages", "studio-server", "src", "bin.ts")],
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
