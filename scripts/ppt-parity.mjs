#!/usr/bin/env node
// Optional local parity check: build a deck, render it with scene-web, export the PPTX with
// desktop PowerPoint (scripts/verify-pptx.ps1), then compare the PNGs pixel by pixel.
// Requires Windows + desktop PowerPoint; skips cleanly on other platforms.
//
// Usage: node scripts/ppt-parity.mjs <deck.ts> [--out <dir>] [--threshold <percent>]
//        [--width 1280] [--height 720] [--browser <path>]
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(repoRoot, "dist", "cli", "faslide.mjs");
const verifyPs1 = join(repoRoot, "scripts", "verify-pptx.ps1");

const COMPARE_PS1 = String.raw`
param([string]$RenderDir, [string]$PptDir)
Add-Type -AssemblyName System.Drawing
$render = @(Get-ChildItem -LiteralPath $RenderDir -Filter '*.png' | Sort-Object Name)
$slides = @(Get-ChildItem -LiteralPath $PptDir -Filter 'slide-*.png' | Sort-Object Name)
$count = [Math]::Min($render.Count, $slides.Count)
$rows = @()
for ($i = 0; $i -lt $count; $i++) {
  $a = New-Object System.Drawing.Bitmap($render[$i].FullName)
  $b = New-Object System.Drawing.Bitmap($slides[$i].FullName)
  $w = [Math]::Min($a.Width, $b.Width)
  $h = [Math]::Min($a.Height, $b.Height)
  $diff = 0; $sum = 0; $total = $w * $h
  for ($y = 0; $y -lt $h; $y++) {
    for ($x = 0; $x -lt $w; $x++) {
      $ca = $a.GetPixel($x, $y); $cb = $b.GetPixel($x, $y)
      $dr = [Math]::Abs($ca.R - $cb.R); $dg = [Math]::Abs($ca.G - $cb.G); $db = [Math]::Abs($ca.B - $cb.B)
      $d = [Math]::Max($dr, [Math]::Max($dg, $db))
      if ($d -gt 40) { $diff++ }
      $sum += $d
    }
  }
  $rows += [ordered]@{ page = $i + 1; render = $render[$i].Name; ppt = $slides[$i].Name; diffPercent = [Math]::Round(100 * $diff / $total, 3); meanDiff = [Math]::Round($sum / $total, 2) }
  $a.Dispose(); $b.Dispose()
}
ConvertTo-Json -InputObject @($rows) -Depth 4
`;

function usage(message) {
  if (message) console.error(message);
  console.error("Usage: node scripts/ppt-parity.mjs <deck.ts> [--out <dir>] [--threshold <percent>] [--width 1280] [--height 720] [--browser <path>]");
  process.exit(2);
}

const args = process.argv.slice(2);
let deck;
let outDir;
let threshold = 2;
let width = 1280;
let height = 720;
let browser;
for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === "--out") outDir = args[++index];
  else if (arg === "--threshold") threshold = Number(args[++index]);
  else if (arg === "--width") width = Number(args[++index]);
  else if (arg === "--height") height = Number(args[++index]);
  else if (arg === "--browser") browser = args[++index];
  else if (arg === "--help" || arg === "-h") usage();
  else if (arg.startsWith("--")) usage(`Unknown option: ${arg}`);
  else if (!deck) deck = arg;
  else usage(`Unexpected argument: ${arg}`);
}
if (!deck) usage("Missing deck entry.");
if (!existsSync(deck)) usage(`Deck not found: ${deck}`);
if (!existsSync(cli)) usage("CLI bundle not found. Run `npm run build:cli` first.");
if (process.platform !== "win32") {
  console.log("ppt-parity: skipped (desktop PowerPoint export requires Windows).");
  process.exit(0);
}

deck = resolve(deck);
outDir = resolve(outDir ?? join(dirname(deck), "parity"));
mkdirSync(outDir, { recursive: true });
const pptxPath = join(outDir, `${basename(deck).replace(/\.[^.]+$/, "")}.pptx`);
const renderDir = join(outDir, "render");
const pptDir = join(outDir, "ppt");

function run(command, commandArgs, label) {
  const result = spawnSync(command, commandArgs, { encoding: "utf8" });
  if (result.status !== 0) {
    console.error(`ppt-parity: ${label} failed.`);
    if (result.stdout) console.error(result.stdout);
    if (result.stderr) console.error(result.stderr);
    process.exit(1);
  }
  return result.stdout;
}

run(process.execPath, [cli, "build", deck, "-o", pptxPath], "faslide build");
const renderArgs = [cli, "render", deck, "--out", renderDir, "--scale", "1"];
if (browser) renderArgs.push("--browser", browser);
run(process.execPath, renderArgs, "faslide render");
run("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", verifyPs1, "-Src", pptxPath, "-Out", pptDir, "-Width", String(width), "-Height", String(height)], "PowerPoint export");

const workDir = mkdtempSync(join(tmpdir(), "faslide-parity-"));
try {
  const comparePath = join(workDir, "compare.ps1");
  writeFileSync(comparePath, COMPARE_PS1, "utf8");
  const raw = run("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", comparePath, "-RenderDir", renderDir, "-PptDir", pptDir], "image comparison");
  const rows = JSON.parse(raw.trim() || "[]");
  console.log("page  diff%   mean   render / ppt");
  let failed = false;
  for (const row of rows) {
    const flag = row.diffPercent > threshold ? "  <-- over threshold" : "";
    if (row.diffPercent > threshold) failed = true;
    console.log(`${String(row.page).padStart(4)}  ${String(row.diffPercent).padStart(6)}  ${String(row.meanDiff).padStart(5)}  ${row.render} / ${row.ppt}${flag}`);
  }
  if (!rows.length) {
    console.error("ppt-parity: no pages were compared.");
    process.exit(1);
  }
  console.log(`threshold: ${threshold}% pixels differing by more than 40/255`);
  process.exit(failed ? 1 : 0);
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
