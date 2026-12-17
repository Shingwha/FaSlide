import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { buildDeck, checkDeck, runFontsCli, sceneDeck } from "../../packages/studio-server/src/cli";

const MULTI = resolve("tests/fixtures/projects/redesign-multifile");
const BROKEN = resolve("tests/fixtures/projects/redesign-broken");

describe("CLI code-project pipeline", () => {
  it("checks a multi-file project and reports pages", async () => {
    const out = await checkDeck(MULTI, { json: true });
    expect(out.exitCode).toBe(0);
    const data = JSON.parse(out.stdout);
    expect(data).toMatchObject({ ok: true, pages: 2, errors: [] });
    expect(Object.keys(data.pageHashes)).toEqual(["cover", "results"]);
  });

  it("builds deterministic PPTX and scene from both directory and entry paths", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-"));
    try {
      const a = join(dir, "a.pptx");
      const b = join(dir, "b.pptx");
      const outA = await buildDeck(MULTI, { json: true, output: a });
      const outB = await buildDeck(join(MULTI, "deck.ts"), { json: true, output: b });
      expect(outA.exitCode, outA.stderr).toBe(0);
      expect(outB.exitCode, outB.stderr).toBe(0);
      const data = JSON.parse(outA.stdout);
      expect(data.ok).toBe(true);
      expect(readFileSync(a).subarray(0, 2).toString("latin1")).toBe("PK");
      expect(readFileSync(a).equals(readFileSync(b))).toBe(true);

      const scenePath = join(dir, "scene.json");
      const sceneOut = await sceneDeck(MULTI, { json: true, output: scenePath });
      expect(sceneOut.exitCode, sceneOut.stderr).toBe(0);
      const scene = JSON.parse(readFileSync(scenePath, "utf8"));
      expect(scene.pages).toHaveLength(2);
      expect(scene.pages[0].nodes.some((n: any) => n.kind === "shape" && n.text)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reports English diagnostics and writes no output when content is invalid", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-broken-"));
    try {
      const outPath = join(dir, "must-not-exist.pptx");
      const res = await buildDeck(BROKEN, { output: outPath });
      expect(res.exitCode).toBe(1);
      expect(res.stdout).toBe("");
      expect(res.stderr).toContain("build failed");
      expect(res.stderr).toContain("LAYOUT_OVERFLOW");
      expect(existsSync(outPath)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("lists the 27 on-demand library fonts and rejects unknown ensure operations", async () => {
    const listed = await runFontsCli(["list", "--json"]);
    expect(listed.exitCode).toBe(0);
    const data = JSON.parse(listed.stdout);
    expect(data.ok).toBe(true);
    expect(data.fonts).toHaveLength(27);
    expect(data.systemFonts).toHaveLength(12);
    const bad = await runFontsCli(["ensure", "definitely-not-a-font", "--json"]);
    expect(bad.exitCode).toBe(1);
    expect(JSON.parse(bad.stdout).ok).toBe(false);
  });

  it("packaged CLI exposes only code-project commands", () => {
    const cli = resolve("dist/cli/faslide.mjs");
    expect(existsSync(cli), "npm test builds the packaged CLI first").toBe(true);
    const dir = mkdtempSync(join(tmpdir(), "faslide-packaged-"));
    try {
      const help = spawnSync(process.execPath, [cli, "--help"], { encoding: "utf8" });
      expect(help.status, help.stderr).toBe(0);
      expect(help.stdout).toContain("FaSlide 0.1");
      expect(help.stdout).toContain("Preview a read-only code project locally");
      expect(help.stdout).toContain("never edits deck sources");
      expect(help.stdout).not.toContain("editing studio");
      expect(help.stdout).not.toMatch(/[\u3400-\u9fff]/);

      const output = join(dir, "packaged.pptx");
      const built = spawnSync(process.execPath, [cli, "build", MULTI, "-o", output], { encoding: "utf8" });
      expect(built.status, built.stderr).toBe(0);
      expect(built.stdout).toMatch(/Generated .* · 2 pages/);
      expect(readFileSync(output).subarray(0, 2).toString("latin1")).toBe("PK");

      // Old JSON documents are not a valid deck entry.
      const document = join(dir, "deck.doc.json");
      const rejected = spawnSync(process.execPath, [cli, "build", document], { encoding: "utf8" });
      expect(rejected.status).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
