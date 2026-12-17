import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildDeck, checkDeck, sceneDeck } from "../../packages/studio-server/src/cli";
import { BROKEN_FIXTURE, FIXTURE } from "../support/compiler";
import { useTinyFontCache } from "../support/font-cache";

let restoreFontCache: () => void;
beforeAll(() => {
  restoreFontCache = useTinyFontCache();
});
afterAll(() => {
  restoreFontCache();
});

describe("CLI project pipeline", () => {
  it("checks a multi-file project and reports its pages", async () => {
    const out = await checkDeck(FIXTURE, { json: true });
    expect(out.exitCode, out.stderr).toBe(0);
    const data = JSON.parse(out.stdout);
    expect(data).toMatchObject({ ok: true, pages: 2, errors: [] });
    expect(Object.keys(data.pageHashes)).toEqual(["cover", "results"]);
  });

  it("builds deterministic PPTX and Scene from both a directory and an entry file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-"));
    try {
      const fromDir = join(dir, "from-dir.pptx");
      const fromEntry = join(dir, "from-entry.pptx");
      const first = await buildDeck(FIXTURE, { json: true, output: fromDir });
      const second = await buildDeck(join(FIXTURE, "deck.ts"), { json: true, output: fromEntry });
      expect(first.exitCode, first.stderr).toBe(0);
      expect(second.exitCode, second.stderr).toBe(0);
      expect(JSON.parse(first.stdout)).toMatchObject({ ok: true });
      expect(readFileSync(fromDir).subarray(0, 2).toString("latin1")).toBe("PK");
      expect(readFileSync(fromDir).equals(readFileSync(fromEntry))).toBe(true);

      const scenePath = join(dir, "scene.json");
      const sceneOut = await sceneDeck(FIXTURE, { json: true, output: scenePath });
      expect(sceneOut.exitCode, sceneOut.stderr).toBe(0);
      const scene = JSON.parse(readFileSync(scenePath, "utf8"));
      expect(scene.pages).toHaveLength(2);
      expect(JSON.stringify(scene)).toContain("Make the complex");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reports diagnostics and writes no output for invalid content", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-invalid-"));
    try {
      const output = join(dir, "must-not-exist.pptx");
      const result = await buildDeck(BROKEN_FIXTURE, { output });
      expect(result.exitCode).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("LAYOUT_OVERFLOW");
      expect(existsSync(output)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("runs the packaged CLI against a code project", () => {
    const cli = resolve("dist/cli/faslide.mjs");
    expect(existsSync(cli), "npm test builds the packaged CLI first").toBe(true);
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-packaged-"));
    try {
      const output = join(dir, "packaged.pptx");
      const result = spawnSync(process.execPath, [cli, "build", FIXTURE, "-o", output], { encoding: "utf8" });
      expect(result.status, result.stderr).toBe(0);
      expect(readFileSync(output).subarray(0, 2).toString("latin1")).toBe("PK");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
