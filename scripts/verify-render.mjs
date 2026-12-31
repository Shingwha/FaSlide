// Manual render verification (not part of CI): render one small deck through the CLI and check the PNGs.
// Usage: npm run verify:render [-- --deck <deck.ts|deck-folder>]
// Requires a local Chrome/Edge/Chromium and cached fonts (run `faslide fonts fetch` when needed).
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const deckAt = args.indexOf("--deck");
const deck = resolve(repoRoot, deckAt >= 0 && args[deckAt + 1] ? args[deckAt + 1] : "tests/fixtures/projects/function-deck/deck.ts");
const outDir = resolve(repoRoot, "tmp", "render-verify");
const cli = join(repoRoot, "dist", "cli", "faslide.mjs");

if (!existsSync(cli)) {
  const build = spawnSync(process.execPath, [join(repoRoot, "scripts", "build-cli.mjs")], { cwd: repoRoot, stdio: "inherit" });
  if (build.status !== 0) process.exit(build.status ?? 1);
}
rmSync(outDir, { recursive: true, force: true });
const result = spawnSync(process.execPath, [cli, "render", deck, "--out", outDir], { cwd: repoRoot, encoding: "utf8" });
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.status !== 0) process.exit(result.status ?? 1);
const files = existsSync(outDir) ? readdirSync(outDir).filter((file) => file.endsWith(".png")) : [];
const empty = files.filter((file) => statSync(join(outDir, file)).size === 0);
if (files.length === 0 || empty.length > 0) {
  console.error(`verify:render failed: ${files.length} PNG(s), ${empty.length} empty.`);
  process.exit(1);
}
console.log(`verify:render ok: ${files.length} page PNG(s) in ${outDir}`);
