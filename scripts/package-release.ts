// Build a source + built-artifact release archive without publishing or tagging.
// Usage: npm run build:cli && npm run package:release
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join, relative, resolve, sep } from "node:path";
import { zipSync, strToU8 } from "@faslide/core/zip";

const root = resolve(".");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const outDir = join(root, "dist", "release");
const archive = join(outDir, `faslide-${pkg.version}-release.zip`);
const files = new Map<string, Uint8Array>();

function addFile(rel: string, bytes: Uint8Array | string): void {
  files.set(rel.split(sep).join("/"), typeof bytes === "string" ? strToU8(bytes) : new Uint8Array(bytes));
}
function walk(dir: string, base = "", skip = new Set(["node_modules", ".git", "out", ".faslide", "projects", "dist"])): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || skip.has(entry.name)) continue;
    const full = join(dir, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walk(full, rel, skip);
    else if (entry.isFile()) addFile(rel, readFileSync(full));
  }
}

if (!existsSync(join(root, "dist", "cli", "faslide.mjs"))) throw new Error("请先运行 npm run build:cli");

// root docs and config
for (const file of ["README.md", "THIRD_PARTY_NOTICES.md", "install.ps1", "install.sh", "package.json", "package-lock.json", "tsconfig.json", "tsconfig.base.json", "vitest.config.ts", ".gitignore"]) {
  if (existsSync(join(root, file))) addFile(file, readFileSync(join(root, file)));
}
// packages: source + manifest only (not test fixtures/node_modules)
for (const name of readdirSync(join(root, "packages"))) {
  const dir = join(root, "packages", name);
  if (!statSync(dir).isDirectory()) continue;
  addFile(`packages/${name}/package.json`, readFileSync(join(dir, "package.json")));
  walk(join(dir, "src"), `packages/${name}/src`);
}
// Font registry and licences; font bytes stay in the on-demand cache/library.
walk(join(root, "assets", "fonts"), "assets/fonts");
// docs, skill, scripts and the packaged CLI
walk(join(root, "docs"), "docs");
walk(join(root, "skill"), "skill");
walk(join(root, "scripts"), "scripts");
addFile("dist/cli/faslide.mjs", readFileSync(join(root, "dist", "cli", "faslide.mjs")));

const manifest = {
  product: "FaSlide",
  version: pkg.version,
  format: "source+prebuilt-cli",
  builtAt: new Date().toISOString(),
  note: "源码 + 打包后的 faslide CLI；不含 node_modules、字体二进制或展示样张；解压后 npm ci，然后使用 npm exec -- faslide <命令>。",
  files: [...files.keys()].sort(),
};
addFile("RELEASE.json", JSON.stringify(manifest, null, 2) + "\n");
const zip = zipSync(Object.fromEntries(files), { level: 6 });
mkdirSync(outDir, { recursive: true });
writeFileSync(archive, zip);
console.log(JSON.stringify({ ok: true, archive, bytes: zip.byteLength, files: files.size, version: pkg.version }));
