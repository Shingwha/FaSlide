import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(".");
const out = join(root, "dist", "gallery-app");
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "assets"), { recursive: true });

await build({
  absWorkingDir: root,
  entryPoints: [join(root, "apps", "gallery", "src", "main.ts")],
  outdir: join(out, "assets"),
  entryNames: "app",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  minify: true,
  sourcemap: false,
  legalComments: "none",
  logLevel: "info",
});

for (const file of ["index.html", "viewer.html"]) {
  cpSync(join(root, "apps", "gallery", file), join(out, file));
}
cpSync(join(root, "apps", "gallery", "theme-boot.js"), join(out, "assets", "theme-boot.js"));
console.log(JSON.stringify({ ok: true, app: out }));
