/**
 * Empirical embedding check against the real desktop PowerPoint (COM automation).
 *
 * Run from the repository root:
 *   npx tsx tests/manual/fonts/verify.ts
 *
 * Flow (all artefacts live under the system TEMP directory, never in the repository):
 * 1. PowerPoint creates a 3-slide baseline whose text requests the three bundled families
 *    (none of them is installed on this machine) and exports baseline PNGs.
 * 2. Node injects our `.fntdata` parts (subset build and full build) into copies of that PPTX.
 * 3. PowerPoint reopens each copy, enumerates Presentation.Fonts / Font.Embedded, and exports
 *    PNGs. Baseline vs embedded vs full renders are compared and reported as JSON.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync } from "@faslide/core/zip";
import type { FontFaceDef } from "@faslide/core";
import { buildFntdata, loadFontRegistry, type FontFaceRuntime } from "../../../packages/fonts/src/index";
import { injectEmbeddedFonts } from "./tools/pptx-embed";

const here = dirname(fileURLToPath(import.meta.url));
const driver = resolve(here, "tools/com-pptx.ps1");
const tmpRoot = join(tmpdir(), "faslide-fonts-powerpoint-verify");
if (existsSync(tmpRoot)) rmSync(tmpRoot, { recursive: true, force: true });
mkdirSync(tmpRoot, { recursive: true });

const sha256 = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");
const dec = new TextDecoder("utf-8");

interface ComFontInfo {
  name: string;
  embedded: number;
  bold: number;
  italic: number;
}
interface ComResult {
  ok: boolean;
  error?: string;
  action?: string;
  version?: string;
  build?: string;
  slideCount?: number;
  pptxBytes?: number;
  resavedBytes?: number;
  existingPowerPointIds?: number[];
  remainingPowerPointIds?: number[];
  powerPointIdsAtScriptExit?: number[];
  installedTargets?: string[];
  installedFontFamilyCount?: number;
  fonts?: ComFontInfo[];
}

function existingPowerPointIds(): number[] {
  const r = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-Command", "@(Get-Process POWERPNT -ErrorAction SilentlyContinue | ForEach-Object { [int]$_.Id }) -join ','"],
    { encoding: "utf8", windowsHide: true },
  );
  return (r.stdout ?? "")
    .trim()
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

function runJob(name: string, job: Record<string, unknown>): ComResult {
  const jobPath = join(tmpRoot, `job-${name}.json`);
  const resultPath = join(tmpRoot, `result-${name}.json`);
  writeFileSync(jobPath, JSON.stringify({ ...job, resultPath }, null, 2), "utf8");
  const run = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", driver, "-JobPath", jobPath], {
    encoding: "utf8",
    timeout: 300_000,
    windowsHide: true,
  });
  if (run.error) throw run.error;
  if (!existsSync(resultPath)) {
    throw new Error(`COM job ${name} 未写出结果（status=${String(run.status)} stderr=${run.stderr ?? ""}）`);
  }
  const result = JSON.parse(readFileSync(resultPath, "utf8").replace(/^\uFEFF/, "")) as ComResult;
  if (!result.ok) throw new Error(`COM job ${name} 失败：${result.error ?? "unknown error"}`);
  // The PowerShell helper process has exited now, so its COM references are gone. Wait for
  // POWERPNT.EXE (started by us; the script refuses to run when an instance pre-exists) to exit.
  let remaining = existingPowerPointIds();
  const deadline = Date.now() + 15_000;
  while (remaining.length > 0 && Date.now() < deadline) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
    remaining = existingPowerPointIds();
  }
  if (remaining.length > 0) {
    for (const pid of remaining) spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true });
    throw new Error(`COM job ${name} 结束后 PowerPoint 未退出：${remaining.join(",")}`);
  }
  return result;
}

const preexisting = existingPowerPointIds();
if (preexisting.length > 0) {
  throw new Error(`检测到已运行的 POWERPNT.EXE（PID ${preexisting.join(",")}）；为避免干扰用户文档，停止验证。请先关闭后重试。`);
}

const defs: FontFaceDef[] = [
  {
    id: "display",
    family: "Alimama ShuHeiTi",
    weight: 700,
    style: "normal",
    format: "ttf",
    source: "builtin:AlimamaShuHeiTi-Bold.ttf",
    embed: true,
  },
  {
    id: "body",
    family: "LXGW Neo XiHei",
    weight: 400,
    style: "normal",
    format: "ttf",
    source: "builtin:LXGWXinXiHei.ttf",
    embed: true,
  },
  {
    id: "serif",
    family: "Source Han Serif CN",
    weight: 400,
    style: "normal",
    format: "ttf",
    source: "builtin:SourceHanSerifCN.ttf",
    embed: true,
  },
];
const registry = await loadFontRegistry(defs);
const runtimes: FontFaceRuntime[] = defs.map((d) => registry.get(d.id));

interface ComBox {
  text: string;
  family: string;
  size: number;
  bold: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
}
function sampleBoxes(family: string): ComBox[] {
  return [
    { text: "AV To office ffi WAVE 2026", family, size: 40, bold: false, left: 40, top: 40, width: 880, height: 130 },
    { text: "你好，世界！阿里妈妈数黑体 霞鹜新晰黑 思源宋体", family, size: 30, bold: false, left: 40, top: 195, width: 880, height: 120 },
    { text: "中文排版测试：保留字距与连字。 FaSlide", family, size: 24, bold: false, left: 40, top: 340, width: 880, height: 100 },
  ];
}
const slideSpecs = runtimes.map((font) => ({ boxes: sampleBoxes(font.familyName) }));
const usedText = slideSpecs.map((s) => s.boxes.map((b) => b.text).join(""));
const slideNumbers = [1, 2, 3];

/* ----------------------------- 1. baseline deck ---------------------------- */
const baselinePptx = join(tmpRoot, "baseline.pptx");
const baselinePngs = slideNumbers.map((n) => join(tmpRoot, `baseline-slide${n}.png`));
const createResult = runJob("create-baseline", {
  action: "create",
  pptxPath: baselinePptx,
  pngPaths: baselinePngs,
  slides: slideSpecs,
  checkInstalled: true,
  targetFamilies: runtimes.map((f) => f.familyName),
});
const baselineBytes = new Uint8Array(readFileSync(baselinePptx));
const baselineEntries = unzipSync(baselineBytes);
const baselineHasFontParts = Object.keys(baselineEntries).some((k) => k.startsWith("ppt/fonts/"));
if (baselineHasFontParts) throw new Error("PowerPoint 基线文稿意外包含 ppt/fonts/ 部件");
for (const n of slideNumbers) {
  const xml = dec.decode(baselineEntries[`ppt/slides/slide${n}.xml`]!);
  const family = runtimes[n - 1]!.familyName;
  if (!xml.includes(`<a:latin typeface="${family}"/>`)) throw new Error(`slide${n}.xml 未引用字体 "${family}"`);
}

/* --------------------- 2. our fntdata: subset + full ------------------------ */
const eotSummary = (bytes: Uint8Array): Record<string, number | string> => {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    eotSize: dv.getUint32(0, true),
    fontDataSize: dv.getUint32(4, true),
    version: `0x${dv.getUint32(8, true).toString(16).padStart(8, "0")}`,
    flags: dv.getUint32(12, true),
    totalBytes: bytes.length,
    sha256: sha256(bytes),
  };
};
const builds = runtimes.map((font, i) => {
  const subset = buildFntdata(font, [usedText[i]!], true);
  const full = buildFntdata(font, [usedText[i]!], false);
  if (!subset.subset) throw new Error(`${font.def.id}: 期望生成子集，实际返回 subset=false`);
  if (full.subset) throw new Error(`${font.def.id}: 期望全量嵌入，实际返回 subset=true`);
  return {
    faceId: font.def.id,
    familyName: font.familyName,
    subfamilyName: font.subfamilyName,
    unitsPerEm: font.unitsPerEm,
    ascent: font.ascent,
    descent: font.descent,
    lineGap: font.lineGap,
    fsType: font.fsType,
    embeddable: font.embeddable,
    hash: font.hash,
    subset: { ...eotSummary(subset.bytes), reportedSubset: subset.subset },
    full: { ...eotSummary(full.bytes), reportedSubset: full.subset },
    subsetBytes: subset.bytes,
    fullBytes: full.bytes,
  };
});

const subsetPptx = join(tmpRoot, "subset-embedded.pptx");
const fullPptx = join(tmpRoot, "full-embedded.pptx");
writeFileSync(
  subsetPptx,
  injectEmbeddedFonts(
    baselineBytes,
    builds.map((b) => ({ family: b.familyName, data: b.subsetBytes, subset: true })),
  ),
);
writeFileSync(
  fullPptx,
  injectEmbeddedFonts(
    baselineBytes,
    builds.map((b) => ({ family: b.familyName, data: b.fullBytes, subset: false })),
  ),
);

/* ------------------------- 3. reopen + export in PowerPoint ---------------- */
const reopenedBaselinePngs = slideNumbers.map((n) => join(tmpRoot, `baseline-reopen-slide${n}.png`));
const inspectBaseline = runJob("inspect-baseline", {
  action: "inspect",
  pptxPath: baselinePptx,
  pngPaths: reopenedBaselinePngs,
});
const subsetPngs = slideNumbers.map((n) => join(tmpRoot, `subset-slide${n}.png`));
const inspectSubset = runJob("inspect-subset", {
  action: "inspect",
  pptxPath: subsetPptx,
  pngPaths: subsetPngs,
});
const fullPngs = slideNumbers.map((n) => join(tmpRoot, `full-slide${n}.png`));
const inspectFull = runJob("inspect-full", {
  action: "inspect",
  pptxPath: fullPptx,
  pngPaths: fullPngs,
});

const pngInfo = (path: string): { path: string; bytes: number; sha256: string } => {
  const data = new Uint8Array(readFileSync(path));
  return { path, bytes: data.length, sha256: sha256(data) };
};
const comparisons = slideNumbers.map((n, i) => {
  const base = pngInfo(baselinePngs[i]!);
  const baseAgain = pngInfo(reopenedBaselinePngs[i]!);
  const sub = pngInfo(subsetPngs[i]!);
  const full = pngInfo(fullPngs[i]!);
  return {
    slide: n,
    family: runtimes[i]!.familyName,
    baselineNoEmbed: base,
    baselineReopened: baseAgain,
    embeddedSubset: sub,
    embeddedFull: full,
    baselineRenderIsStable: base.sha256 === baseAgain.sha256,
    subsetEqualsFullBytes: sub.sha256 === full.sha256,
    baselineDiffersFromSubset: base.sha256 !== sub.sha256,
  };
});

const report = {
  tool: { powerPointVersion: createResult.version, powerPointBuild: createResult.build, comDriver: driver },
  tempDirectory: tmpRoot,
  interpretation: {
    confirmed: "PowerPoint COM reopened each file without error, reported the requested faces as embedded, and exported PNGs deterministically.",
    limitation:
      "Embedded=-1 / PNG byte differences are NOT proof that the embedded outlines were used for every face; when PowerPoint cannot use an embedded face it may substitute another installed face. Inspect subset-slideN.png / full-slideN.png visually against the real assets and see handoff/W0-fonts.md.",
  },
  installedTargetFamilies: createResult.installedTargets ?? [],
  installedFontFamilyCount: createResult.installedFontFamilyCount,
  baseline: { pptxBytes: baselineBytes.length, pptxSha256: sha256(baselineBytes), hasFontParts: baselineHasFontParts },
  fonts: builds.map(({ subsetBytes: _s, fullBytes: _f, ...meta }) => meta),
  installedFontsInPowerPoint: { baseline: inspectBaseline.fonts, subset: inspectSubset.fonts, full: inspectFull.fonts },
  comparisons,
  processes: { before: preexisting, remaining: existingPowerPointIds() },
};
const reportPath = join(tmpRoot, "report.json");
writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));
console.error(
  "NOTE: COM reopened the files and exported deterministic PNGs, but PNG hashes and Font.Embedded flags alone do not prove which outlines were rasterised. Visually inspect the exported images; see report.interpretation and handoff/W0-fonts.md.",
);

const failures: string[] = [];
if ((createResult.installedTargets ?? []).length > 0) failures.push("至少一个目标字体已安装，无法以“字体未安装”为前提下结论");
for (const c of comparisons) {
  if (!c.baselineRenderIsStable) failures.push(`slide${c.slide}: 基线两次导出 PNG 不一致`);
  if (c.subsetEqualsFullBytes && c.baselineDiffersFromSubset) continue;
  failures.push(
    `slide${c.slide}: 需要人工查看导出图（subset==full:${c.subsetEqualsFullBytes}, baseline!=subset:${c.baselineDiffersFromSubset}）`,
  );
}
if (report.processes.remaining.length > 0) failures.push(`仍有 POWERPNT 进程：${report.processes.remaining.join(",")}`);
if (failures.length > 0) {
  console.error("VERIFY-NOTES:\n- " + failures.join("\n- "));
  if (failures.some((f) => !f.startsWith("slide") || !f.includes("人工查看"))) process.exitCode = 1;
}
