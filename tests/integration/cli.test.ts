import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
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
    expect(existsSync(cli), "npm test/check 会先构建打包 CLI").toBe(true);
    const dir = mkdtempSync(join(tmpdir(), "faslide-packaged-cli-"));
    try {
      const help = spawnSync(process.execPath, [cli, "--help"], { encoding: "utf8" });
      expect(help.status, help.stderr).toBe(0);
      expect(help.stdout).toContain("faslide build <deck.ts>");
      expect(help.stdout).toContain("faslide studio [dir]");
      expect(help.stdout).toContain("faslide fonts [name...]");
      expect(help.stdout).toContain("faslide skill install");
      for (const removed of ["--strict", "--json", "check", "scene"]) expect(help.stdout).not.toContain(removed);

      const output = join(dir, "packaged.pptx");
      const built = spawnSync(process.execPath, [cli, "build", SMOKE, "-o", output], { encoding: "utf8" });
      expect(built.status, built.stderr).toBe(0);
      expect(built.stdout).toMatch(/✓ 已生成 .*packaged\.pptx · 4 页/);
      expect(built.stdout).not.toMatch(/^\s*[{[]/);
      expect(readFileSync(output).subarray(0, 2).toString("latin1")).toBe("PK");

      const overlapOutput = join(dir, "overlap.pptx");
      const overlap = spawnSync(process.execPath, [cli, "build", OVERLAP, "-o", overlapOutput], { encoding: "utf8" });
      expect(overlap.status, overlap.stderr).toBe(0);
      expect(overlap.stdout).toContain("✓ 已生成");
      expect(overlap.stderr).toBe("");
      expect(existsSync(overlapOutput)).toBe(true);

      for (const args of [["check", SMOKE], ["scene", SMOKE], ["build", SMOKE, "--strict"], ["build", SMOKE, "--json"], ["fonts", "--json"]]) {
        const rejected = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
        expect(rejected.status, args.join(" ")).toBe(1);
        expect(rejected.stderr).toMatch(/未知(命令|选项)/);
      }

      const fonts = spawnSync(process.execPath, [cli, "fonts"], { encoding: "utf8" });
      expect(fonts.status, fonts.stderr).toBe(0);
      expect(fonts.stdout).toContain("27 款内置");
      expect(fonts.stderr).toBe("");
      const badFont = spawnSync(process.execPath, [cli, "fonts", "definitely-not-a-font"], { encoding: "utf8" });
      expect(badFont.status).toBe(1);
      expect(badFont.stderr).toContain("未知字体");

      const skillsDir = join(dir, "skills");
      const installed = spawnSync(process.execPath, [cli, "skill", "install", "--dir", skillsDir], { encoding: "utf8" });
      expect(installed.status, installed.stderr).toBe(0);
      expect(installed.stdout).toContain("FaSlide Skill 已安装");
      expect(existsSync(join(skillsDir, "faslide", "SKILL.md"))).toBe(true);
      expect(existsSync(join(skillsDir, "faslide", "references", "api.md"))).toBe(true);
      const reinstalled = spawnSync(process.execPath, [cli, "skill", "install", `--dir=${skillsDir}`], { encoding: "utf8" });
      expect(reinstalled.status, reinstalled.stderr).toBe(0);
      expect(readdirSync(skillsDir)).toEqual(["faslide"]);
      const badSkillArgs = spawnSync(process.execPath, [cli, "skill", "install", "--dir"], { encoding: "utf8" });
      expect(badSkillArgs.status).toBe(1);
      expect(badSkillArgs.stderr).toContain("--dir 需要一个 skills 目录");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
