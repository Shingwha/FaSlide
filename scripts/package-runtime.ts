// Build a self-contained, no-npm CLI runtime archive for the current OS/architecture.
// Usage: npm run build:cli && npm run package:runtime
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { strToU8, zipSync } from "@faslide/core/zip";

const root = resolve(".");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string; dependencies: Record<string, string> };
const platform = `${process.platform}-${process.arch}`;
const stage = join(root, "dist", "runtime-stage");
const outDir = join(root, "dist", "release");
const archiveName = `faslide-runtime-${platform}.zip`;
const archive = join(outDir, archiveName);

if (!existsSync(join(root, "dist", "cli", "faslide.mjs"))) throw new Error("请先运行 npm run build:cli");
rmSync(stage, { recursive: true, force: true });
mkdirSync(join(stage, "bin"), { recursive: true });

interface WorkspaceManifest {
  name?: unknown;
  dependencies?: Record<string, string>;
  exports?: unknown;
}

interface WorkspacePackage {
  name: string;
  dir: string;
  manifest: WorkspaceManifest;
}

function exportTargets(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(exportTargets);
  return [];
}

function discoverWorkspacePackages(): Map<string, WorkspacePackage> {
  const packages = new Map<string, WorkspacePackage>();
  const packagesDir = join(root, "packages");
  for (const entry of readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = join(packagesDir, entry.name, "package.json");
    if (!existsSync(manifestPath)) continue;
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as WorkspaceManifest;
    if (typeof manifest.name === "string") {
      packages.set(manifest.name, { name: manifest.name, dir: entry.name, manifest });
    }
  }
  return packages;
}

function collectRuntimePackages(seeds: readonly string[]): WorkspacePackage[] {
  const all = discoverWorkspacePackages();
  const selected = new Map<string, WorkspacePackage>();
  const queue = [...seeds];
  while (queue.length > 0) {
    const name = queue.shift()!;
    const item = all.get(name);
    if (!item || selected.has(name)) continue;
    selected.set(name, item);
    for (const dependency of Object.keys(item.manifest.dependencies ?? {})) {
      if (all.has(dependency)) queue.push(dependency);
    }
  }
  return [...selected.values()];
}

const runtimePkg = {
  name: "faslide-runtime",
  version: pkg.version,
  private: true,
  type: "module",
  bin: { faslide: "./bin/faslide.mjs" },
  dependencies: Object.fromEntries(["esbuild", "fontkit", "harfbuzzjs", "tsx"].map((name) => [name, pkg.dependencies[name]])),
};
writeFileSync(join(stage, "package.json"), JSON.stringify(runtimePkg, null, 2) + "\n", "utf8");

console.log("Installing production runtime dependencies into staging...");
const npmCli = process.env.npm_execpath ?? join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
const installed = spawnSync(
  process.execPath,
  [npmCli, "install", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund", "--package-lock=false", "--prefix", stage],
  { cwd: root, stdio: "inherit" },
);
if (installed.status !== 0) throw new Error("runtime production dependency install failed");
for (const extra of ["package-lock.json", "node_modules/.package-lock.json"]) {
  const file = join(stage, extra);
  if (existsSync(file)) rmSync(file, { force: true });
}

copyFileSync(join(root, "dist", "cli", "faslide.mjs"), join(stage, "bin", "faslide.mjs"));
copyFileSync(join(root, "dist", "cli", "render-runtime.json"), join(stage, "bin", "render-runtime.json"));
try { chmodSync(join(stage, "bin", "faslide.mjs"), 0o755); } catch { /* Windows ACLs */ }
cpSync(join(root, "skill", "faslide"), join(stage, "skill", "faslide"), { recursive: true });
mkdirSync(join(stage, "assets", "fonts"), { recursive: true });
for (const file of ["registry.json", "LICENSES.md"]) copyFileSync(join(root, "assets", "fonts", file), join(stage, "assets", "fonts", file));
for (const file of ["README.md", "THIRD_PARTY_NOTICES.md"]) copyFileSync(join(root, file), join(stage, file));
// Follow the actual workspace dependency graph from the SDK and core runtime entry points.
const runtimePackages = collectRuntimePackages(["@faslide/sdk", "@faslide/core"]);
for (const item of runtimePackages) {
  mkdirSync(join(stage, "packages", item.dir), { recursive: true });
  cpSync(join(root, "packages", item.dir, "src"), join(stage, "packages", item.dir, "src"), { recursive: true });
  copyFileSync(join(root, "packages", item.dir, "package.json"), join(stage, "packages", item.dir, "package.json"));
}
// The bundled CLI maps @faslide/* imports to packages/*/src via a Node resolve hook.
const versionInfo = { name: "faslide", version: pkg.version, platform: process.platform, arch: process.arch };
writeFileSync(join(stage, "VERSION.json"), JSON.stringify(versionInfo, null, 2) + "\n", "utf8");

const files: Record<string, Uint8Array> = {};
function walk(dir: string, base = ""): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".bin") continue;
    const full = join(dir, entry.name);
    const rel = (base ? `${base}/${entry.name}` : entry.name).split(sep).join("/");
    if (entry.isDirectory()) walk(full, rel);
    else if (entry.isFile()) files[rel] = new Uint8Array(readFileSync(full));
  }
}
walk(stage);

const requiredRuntimeFiles = [...new Set([
  "bin/faslide.mjs",
  "bin/render-runtime.json",
  ...runtimePackages.flatMap((item) =>
    exportTargets(item.manifest.exports).map((target) => `packages/${item.dir}/${target.replace(/^\.\//, "")}`),
  ),
])];
const missingRuntimeFiles = requiredRuntimeFiles.filter((file) => !(file in files));
if (missingRuntimeFiles.length > 0) {
  throw new Error(`runtime archive is missing required files: ${missingRuntimeFiles.join(", ")}`);
}
const smoke = spawnSync(process.execPath, [join(stage, "bin", "faslide.mjs"), "--version"], {
  cwd: stage,
  encoding: "utf8",
});
if (smoke.status !== 0) {
  throw new Error(`runtime smoke check failed: ${smoke.stderr || smoke.stdout || `exit ${smoke.status}`}`);
}
const smokeDir = mkdtempSync(join(tmpdir(), "faslide-runtime-smoke-"));
try {
  const smokeEnv = { ...process.env, FASLIDE_HOME: smokeDir };
  const fontFetch = spawnSync(
    process.execPath,
    [join(stage, "bin", "faslide.mjs"), "fonts", "fetch", "MiSans"],
    { cwd: stage, env: smokeEnv, encoding: "utf8" },
  );
  if (fontFetch.status !== 0) {
    throw new Error(`runtime font smoke fetch failed: ${fontFetch.stderr || fontFetch.stdout || `exit ${fontFetch.status}`}`);
  }
  const smokeDeck = join(smokeDir, "deck.ts");
  writeFileSync(
    smokeDeck,
    [
      'import { definePresentation, defineSection, defineSlide, defineTheme, presetShape, rect } from "@faslide/sdk";',
      'import { libraryIcon } from "@faslide/sdk/icons";',
      'const theme = defineTheme({ id: "smoke", colors: { background: "#FFFFFF", surface: "#FFFFFF", text: "#000000", muted: "#666666", primary: "#0C6B63", onPrimary: "#FFFFFF", border: "#CCCCCC" }, fonts: { heading: "MiSans", body: "MiSans", emphasis: "MiSans", mono: "MiSans" } });',
      'export default definePresentation({ title: "Smoke", theme, sections: [defineSection({ slides: [defineSlide({ id: "smoke", children: [rect({ frame: [0, 0, 100, 100], style: { fill: "#0C6B63" } }), presetShape({ preset: "star5", frame: [120, 0, 100, 100], style: { fill: "#D6963A" } }), libraryIcon({ icon: "house", frame: [240, 0, 48, 48], style: { stroke: { color: "#0C6B63", width: 2 } } })] })] })] });',
      "",
    ].join("\n"),
    "utf8",
  );
  const build = spawnSync(
    process.execPath,
    [join(stage, "bin", "faslide.mjs"), "build", smokeDeck, "-o", join(smokeDir, "smoke.pptx")],
    { cwd: stage, env: smokeEnv, encoding: "utf8" },
  );
  if (build.status !== 0) {
    throw new Error(`runtime SDK smoke build failed: ${build.stderr || build.stdout || `exit ${build.status}`}`);
  }
} finally {
  rmSync(smokeDir, { recursive: true, force: true });
}

const zip = zipSync(files, { level: 6 });
mkdirSync(outDir, { recursive: true });
writeFileSync(archive, zip);
const hash = createHash("sha256").update(zip).digest("hex");
const sumsFile = join(outDir, "SHA256SUMS");
const prior = existsSync(sumsFile) ? readFileSync(sumsFile, "utf8").split(/\r?\n/).filter((line) => line && !line.endsWith(`  ${archiveName}`)) : [];
writeFileSync(sumsFile, [...prior, `${hash}  ${archiveName}`].join("\n") + "\n", "utf8");
console.log(JSON.stringify({ ok: true, archive, bytes: zip.byteLength, entries: Object.keys(files).length, platform, sha256: hash }));
