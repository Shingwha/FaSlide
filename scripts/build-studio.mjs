// Zero-framework Studio production build: esbuild bundles TSX + CSS and code-splits on-demand icons.
import { build } from "esbuild";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(repoRoot, "apps", "studio");
const outDir = join(root, "dist");
const assetsDir = join(outDir, "assets");
if (!existsSync(join(root, "src", "main.tsx"))) throw new Error("Studio 源码缺失：apps/studio/src/main.tsx");
rmSync(outDir, { recursive: true, force: true });

await build({
  absWorkingDir: repoRoot,
  entryPoints: [join(root, "src", "main.tsx")],
  outdir: assetsDir,
  bundle: true,
  splitting: true,
  format: "esm",
  platform: "browser",
  target: ["es2022"],
  jsx: "automatic",
  minify: true,
  sourcemap: false,
  legalComments: "none",
  entryNames: "[name]",
  chunkNames: "chunks/[name]-[hash]",
  assetNames: "assets/[name]-[hash]",
  loader: { ".css": "css", ".ttf": "file", ".woff2": "file", ".png": "file", ".svg": "file" },
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "keep-studio-font-urls",
      setup(build) {
        build.onResolve({ filter: /^\/api\/fonts\// }, (args) => ({ path: args.path, external: true }));
      },
    },
  ],
  logLevel: "info",
});

const sourceHtml = readFileSync(join(root, "index.html"), "utf8");
const html = sourceHtml
  .replace(/<script type="module" src="\/src\/main\.tsx"><\/script>/, '<link rel="stylesheet" href="/assets/main.css" /><script type="module" src="/assets/main.js"></script>');
if (!html.includes("/assets/main.js")) throw new Error("Studio index.html 注入入口脚本失败");
writeFileSync(join(outDir, "index.html"), html);
