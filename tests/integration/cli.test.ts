import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { describe, expect, it } from "vitest";
import { buildDeck, checkDeck, runFontsCli, sceneDeck } from "../../packages/studio-server/src/cli";

const SMOKE = resolve("tests/fixtures/projects/smoke/deck.ts");
const BROKEN = resolve("tests/fixtures/decks/broken.ts");
const OVERLAP = resolve("tests/fixtures/decks/overlap-notes.ts");

describe("CLI commands", () => {
  it("check returns JSON summary and zero exit for the smoke deck", async () => {
    const out = await checkDeck(SMOKE, { json: true });
    expect(out.exitCode).toBe(0);
    const data = JSON.parse(out.stdout);
    expect(data.ok).toBe(true);
    expect(data.pages).toBe(4);
    expect(data.errors).toEqual([]);
    expect(Object.keys(data.pageHashes)).toEqual(["cover", "metrics", "table", "visual"]);
  });

  it("build writes deterministic native PPTX and reports bytes", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-"));
    try {
      const a = join(dir, "a.pptx");
      const b = join(dir, "b.pptx");
      const outA = await buildDeck(SMOKE, { json: true, output: a });
      const outB = await buildDeck(SMOKE, { json: true, output: b });
      expect(outA.exitCode).toBe(0);
      expect(outB.exitCode).toBe(0);
      const data = JSON.parse(outA.stdout);
      expect(data.ok).toBe(true);
      expect(data.outPath).toBe(a);
      expect(readFileSync(a).subarray(0, 2).toString("latin1")).toBe("PK");
      expect(readFileSync(a).byteLength).toBe(data.bytes);
      expect(readFileSync(a).equals(readFileSync(b))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("errors block build output and return non-zero JSON", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-broken-"));
    try {
      const outPath = join(dir, "must-not-exist.pptx");
      const res = await buildDeck(BROKEN, { json: true, output: outPath });
      expect(res.exitCode).toBe(1);
      const data = JSON.parse(res.stdout);
      expect(data.ok).toBe(false);
      expect(data.errors.some((e: string) => e.includes("LAYOUT_OVERFLOW"))).toBe(true);
      expect(existsSync(outPath)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("scene emits deterministic internal snapshot without requiring rendering", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-scene-"));
    try {
      const outPath = join(dir, "scene.json");
      const res = await sceneDeck(SMOKE, { json: true, output: outPath });
      expect(res.exitCode).toBe(0);
      const meta = JSON.parse(res.stdout);
      expect(meta.ok).toBe(true);
      const scene = JSON.parse(readFileSync(outPath, "utf8"));
      expect(scene.schema).toBe(1);
      expect(scene.pages).toHaveLength(4);
      expect(scene.pages[0].nodes.some((n: any) => n.kind === "shape" && n.text?.paragraphs?.length)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("fonts list reports the 27-font on-demand library and rejects unknown font operations", async () => {
    const listed = await runFontsCli(["list", "--json"]);
    expect(listed.exitCode).toBe(0);
    const data = JSON.parse(listed.stdout);
    expect(data.ok).toBe(true);
    expect(data.fonts).toHaveLength(27);
    expect(data.systemFonts).toHaveLength(12);
    expect(data.fonts.every((font: { status: string }) => ["cached", "downloadable", "missing"].includes(font.status))).toBe(true);
    const bad = await runFontsCli(["ensure", "definitely-not-a-font", "--json"]);
    expect(bad.exitCode).toBe(1);
    expect(JSON.parse(bad.stdout).ok).toBe(false);
  });

  it("human build output reports the generated file in English", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-human-"));
    try {
      const outPath = join(dir, "smoke.pptx");
      const res = await buildDeck(SMOKE, { output: outPath });
      expect(res.exitCode).toBe(0);
      expect(res.stderr).toBe("");
      expect(res.stdout).toBe(`✓ Generated ${outPath} · 4 pages · ${(readFileSync(outPath).byteLength / 1024).toFixed(1)} KB\n`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("human build failures print English diagnostic labels and write no file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-broken-human-"));
    try {
      const outPath = join(dir, "must-not-exist.pptx");
      const res = await buildDeck(BROKEN, { output: outPath });
      expect(res.exitCode).toBe(1);
      expect(res.stdout).toBe("");
      const lines = res.stderr.trimEnd().split("\n");
      expect(lines[0]).toBe("build failed (1 errors)");
      expect(lines.slice(1).every((line) => /^  [✗⚠] [A-Z0-9_]+: /.test(line))).toBe(true);
      expect(lines.some((line) => line.startsWith("  ✗ LAYOUT_OVERFLOW: "))).toBe(true);
      expect(existsSync(outPath)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("generic runtime failures use the English Error prefix", async () => {
    const missing = join(tmpdir(), `faslide-missing-${process.pid}-${Date.now()}`, "deck.ts");
    const res = await buildDeck(missing);
    expect(res.exitCode).toBe(1);
    expect(res.stdout).toBe("");
    expect(res.stderr.startsWith("Error: ")).toBe(true);
    expect(res.stderr.endsWith("\n")).toBe(true);
  });

  it("internal scene human output uses the English status labels", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-scene-human-"));
    try {
      const outPath = join(dir, "scene.json");
      const ok = await sceneDeck(SMOKE, { output: outPath });
      expect(ok.exitCode).toBe(0);
      expect(ok.stdout).toBe("");
      expect(ok.stderr).toBe(`Scene written to ${outPath}\n`);
      expect(existsSync(outPath)).toBe(true);

      const badPath = join(dir, "broken-scene.json");
      const bad = await sceneDeck(BROKEN, { output: badPath });
      expect(bad.exitCode).toBe(1);
      expect(bad.stdout).toBe("");
      expect(bad.stderr.startsWith("scene failed: ")).toBe(true);
      expect(bad.stderr).toContain("LAYOUT_OVERFLOW");
      expect(existsSync(badPath)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("human fonts output lists the library in English and reports unknown names", async () => {
    const listed = await runFontsCli(["list"]);
    expect(listed.exitCode).toBe(0);
    expect(listed.stderr).toBe("");
    const lines = listed.stdout.trimEnd().split("\n");
    expect(lines[0]).toBe("Font library: 27 built-in (on-demand cache/download) · 12 system references (not embedded)");
    expect(lines).toHaveLength(28);
    expect(lines.slice(1).every((line) => /^  (cached|downloadable|missing) +.+ · \S+\.(ttf|otf)$/.test(line))).toBe(true);

    const bad = await runFontsCli(["ensure", "definitely-not-a-font"]);
    expect(bad.exitCode).toBe(1);
    expect(bad.stdout).toBe("");
    expect(bad.stderr).toBe("Font operation failed: Unknown font: definitely-not-a-font\n");

    const missingArg = await runFontsCli(["ensure"]);
    expect(missingArg.exitCode).toBe(1);
    expect(missingArg.stdout).toBe("");
    expect(missingArg.stderr).toBe("Font operation failed: fonts ensure requires at least one font key / family / file\n");
  });

  it("does not emit or block on visual heuristics: overlapping text shapes build cleanly", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-overlap-"));
    try {
      const outPath = join(dir, "overlap.pptx");
      const res = await buildDeck(OVERLAP, { json: true, output: outPath });
      expect(res.exitCode).toBe(0);
      const data = JSON.parse(res.stdout);
      expect(data.ok).toBe(true);
      expect(data.errors).toEqual([]);
      expect(data.warnings).toEqual([]);
      expect(existsSync(outPath)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("packaged CLI exposes only build / studio / fonts with plain readable output", () => {
    const cli = resolve("dist/cli/faslide.mjs");
    expect(existsSync(cli), "npm test/check builds the packaged CLI first").toBe(true);
    const dir = mkdtempSync(join(tmpdir(), "faslide-packaged-cli-"));
    try {
      const help = spawnSync(process.execPath, [cli, "--help"], { encoding: "utf8" });
      expect(help.status, help.stderr).toBe(0);
      expect(help.stderr).toBe("");
      expect(help.stdout).toContain("FaSlide 0.1 · Code-driven native editable PPTX");
      expect(help.stdout).toContain("Usage:");
      expect(help.stdout).toContain("Validate and generate a PPTX");
      expect(help.stdout).toContain("Preview a read-only code project locally");
      expect(help.stdout).toContain("never edits deck sources");
      expect(help.stdout).not.toContain("editing studio");
      expect(help.stdout).toContain("Inspect font cache status");
      expect(help.stdout).toContain("Install the bundled SKILL into an agent directory");
      expect(help.stdout).toContain("Show this help");
      expect(help.stdout).toContain("faslide build <deck.ts>");
      expect(help.stdout).toContain("faslide studio [dir]");
      expect(help.stdout).toContain("faslide fonts [name...]");
      expect(help.stdout).toContain("faslide skill install");
      for (const removed of ["--strict", "--json", "check", "scene"]) expect(help.stdout).not.toContain(removed);
      expect(help.stdout).not.toMatch(/[\u3400-\u9fff]/);

      const output = join(dir, "packaged.pptx");
      const built = spawnSync(process.execPath, [cli, "build", SMOKE, "-o", output], { encoding: "utf8" });
      expect(built.status, built.stderr).toBe(0);
      expect(built.stdout).toBe(`✓ Generated ${output} · 4 pages · ${(readFileSync(output).byteLength / 1024).toFixed(1)} KB\n`);
      expect(built.stderr).toBe("");
      expect(built.stdout).not.toMatch(/^\s*[{[]/);
      expect(readFileSync(output).subarray(0, 2).toString("latin1")).toBe("PK");

      const overlapOutput = join(dir, "overlap.pptx");
      const overlap = spawnSync(process.execPath, [cli, "build", OVERLAP, "-o", overlapOutput], { encoding: "utf8" });
      expect(overlap.status, overlap.stderr).toBe(0);
      expect(overlap.stdout).toBe(`✓ Generated ${overlapOutput} · 1 pages · ${(readFileSync(overlapOutput).byteLength / 1024).toFixed(1)} KB\n`);
      expect(overlap.stderr).toBe("");
      expect(existsSync(overlapOutput)).toBe(true);

      const brokenOutput = join(dir, "broken.pptx");
      const broken = spawnSync(process.execPath, [cli, "build", BROKEN, "-o", brokenOutput], { encoding: "utf8" });
      expect(broken.status).toBe(1);
      expect(broken.stdout).toBe("");
      const brokenLines = broken.stderr.trimEnd().split("\n");
      expect(brokenLines[0]).toBe("build failed (1 errors)");
      expect(brokenLines.some((line) => line.startsWith("  ✗ LAYOUT_OVERFLOW: "))).toBe(true);
      expect(existsSync(brokenOutput)).toBe(false);

      const rejectedCommands: Array<[string[], RegExp]> = [
        [["check", SMOKE], /^Unknown command: check\n\nFaSlide 0\.1 · Code-driven native editable PPTX\n\nUsage:/],
        [["scene", SMOKE], /^Unknown command: scene\n\nFaSlide 0\.1 · Code-driven native editable PPTX\n\nUsage:/],
        [["build", SMOKE, "--strict"], /^Argument error: Unknown option: --strict\n\nFaSlide 0\.1 · Code-driven native editable PPTX\n\nUsage:/],
        [["build", SMOKE, "--json"], /^Argument error: Unknown option: --json\n\nFaSlide 0\.1 · Code-driven native editable PPTX\n\nUsage:/],
        [["fonts", "--json"], /^Argument error: Unknown option: --json\n\nFaSlide 0\.1 · Code-driven native editable PPTX\n\nUsage:/],
      ];
      for (const [args, expected] of rejectedCommands) {
        const rejected = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
        expect(rejected.status, args.join(" ")).toBe(1);
        expect(rejected.stdout).toBe("");
        expect(rejected.stderr).toMatch(expected);
      }

      const missingEntry = spawnSync(process.execPath, [cli, "build"], { encoding: "utf8" });
      expect(missingEntry.status).toBe(1);
      expect(missingEntry.stdout).toBe("");
      expect(missingEntry.stderr).toMatch(/^Missing entry file <deck\.ts>\n\nFaSlide 0\.1 · Code-driven native editable PPTX\n\nUsage:/);

      const argumentErrors: Array<[string[], string]> = [
        [["build", SMOKE, "--output"], "Argument error: --output requires an output path"],
        [["build", SMOKE, "--output="], "Argument error: --output= requires an output path"],
        [["build", SMOKE, "extra.ts"], "Argument error: Unexpected argument: extra.ts"],
        [["studio", "--port", "70000", "--no-open"], "Argument error: --port requires an integer between 0 and 65535"],
        [["studio", SMOKE, "extra"], "Argument error: Unexpected argument: extra"],
        [["studio", "--strict"], "Argument error: Unknown option: --strict"],
        [["skill", "install", "--dir"], "Argument error: --dir requires a skills directory"],
        [["skill", "install", "--dir="], "Argument error: --dir= requires a skills directory"],
        [["skill", "remove"], "Argument error: Usage: faslide skill install [--dir <skills-dir>]"],
        [["skill", "install", "extra"], "Argument error: Unexpected argument: extra"],
      ];
      for (const [args, message] of argumentErrors) {
        const invalid = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
        expect(invalid.status, args.join(" ")).toBe(1);
        expect(invalid.stdout).toBe("");
        expect(invalid.stderr.startsWith(`${message}\n\nFaSlide 0.1 · Code-driven native editable PPTX\n\nUsage:`), invalid.stderr).toBe(true);
      }

      const fonts = spawnSync(process.execPath, [cli, "fonts"], { encoding: "utf8" });
      expect(fonts.status, fonts.stderr).toBe(0);
      expect(fonts.stdout.split("\n")[0]).toBe("Font library: 27 built-in (on-demand cache/download) · 12 system references (not embedded)");
      expect(fonts.stdout.trimEnd().split("\n")).toHaveLength(28);
      expect(fonts.stderr).toBe("");
      const badFont = spawnSync(process.execPath, [cli, "fonts", "definitely-not-a-font"], { encoding: "utf8" });
      expect(badFont.status).toBe(1);
      expect(badFont.stdout).toBe("");
      expect(badFont.stderr).toBe("Font operation failed: Unknown font: definitely-not-a-font\n");

      const skillsDir = join(dir, "skills");
      const installed = spawnSync(process.execPath, [cli, "skill", "install", "--dir", skillsDir], { encoding: "utf8" });
      expect(installed.status, installed.stderr).toBe(0);
      expect(installed.stdout).toBe(`✓ FaSlide skill installed: ${join(skillsDir, "faslide")}\n`);
      expect(installed.stderr).toBe("");
      expect(existsSync(join(skillsDir, "faslide", "SKILL.md"))).toBe(true);
      expect(existsSync(join(skillsDir, "faslide", "references", "api.md"))).toBe(true);
      const reinstalled = spawnSync(process.execPath, [cli, "skill", "install", `--dir=${skillsDir}`], { encoding: "utf8" });
      expect(reinstalled.status, reinstalled.stderr).toBe(0);
      expect(reinstalled.stdout).toBe(`✓ FaSlide skill installed: ${join(skillsDir, "faslide")}\n`);
      expect(readdirSync(skillsDir)).toEqual(["faslide"]);
      const badSkillArgs = spawnSync(process.execPath, [cli, "skill", "install", "--dir"], { encoding: "utf8" });
      expect(badSkillArgs.status).toBe(1);
      expect(badSkillArgs.stderr).toMatch(/^Argument error: --dir requires a skills directory\n\nFaSlide 0\.1 · Code-driven native editable PPTX\n\nUsage:/);
      const blockedDir = join(dir, "not-a-directory");
      writeFileSync(blockedDir, "x");
      const failedSkill = spawnSync(process.execPath, [cli, "skill", "install", "--dir", blockedDir], { encoding: "utf8" });
      expect(failedSkill.status).toBe(1);
      expect(failedSkill.stdout).toBe("");
      expect(failedSkill.stderr).toMatch(/^Skill installation failed: /);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("packaged CLI prints English Studio startup and startup-failure messages", async () => {
    const cli = resolve("dist/cli/faslide.mjs");
    expect(existsSync(cli), "npm test/check builds the packaged CLI first").toBe(true);

    const child = spawn(process.execPath, [cli, "studio", "--port", "0", "--no-open"], { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    const exited = new Promise<void>((resolveExit) => child.once("exit", () => resolveExit()));
    try {
      const started = new Promise<void>((resolveStarted, rejectStarted) => {
        const timer = setTimeout(() => rejectStarted(new Error(`Studio did not print its startup message: ${JSON.stringify(stderr)}`)), 15000);
        const onExit = (code: number | null, signal: NodeJS.Signals | null) => {
          clearTimeout(timer);
          rejectStarted(new Error(`Studio exited before starting: code=${code} signal=${signal} stderr=${JSON.stringify(stderr)}`));
        };
        child.once("exit", onExit);
        child.stdout.on("data", (chunk: string) => { stdout += chunk; });
        child.stderr.on("data", (chunk: string) => {
          stderr += chunk;
          if (/^FaSlide Studio started: http:\/\/127\.0\.0\.1:\d+\/\nPress Ctrl\+C to stop\.\n$/.test(stderr)) {
            clearTimeout(timer);
            child.off("exit", onExit);
            resolveStarted();
          }
        });
        child.once("error", (error) => { clearTimeout(timer); rejectStarted(error); });
      });
      await started;
    } finally {
      if (child.exitCode === null && child.signalCode === null) child.kill();
      await exited;
    }
    expect(stdout).toBe("");
    expect(stderr).toMatch(/^FaSlide Studio started: http:\/\/127\.0\.0\.1:\d+\/\nPress Ctrl\+C to stop\.\n$/);

    const blocker = createServer();
    await new Promise<void>((resolveListen, rejectListen) => {
      blocker.once("error", rejectListen);
      blocker.listen(0, "127.0.0.1", () => resolveListen());
    });
    try {
      const port = (blocker.address() as { port: number }).port;
      const failed = spawnSync(process.execPath, [cli, "studio", "--port", String(port), "--no-open"], { encoding: "utf8", timeout: 15000 });
      expect(failed.status).toBe(1);
      expect(failed.stdout).toBe("");
      expect(failed.stderr).toMatch(/^Failed to start Studio: .*EADDRINUSE/);
    } finally {
      await new Promise<void>((resolveClose) => blocker.close(() => resolveClose()));
    }
  });
});
