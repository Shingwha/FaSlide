import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildDeck } from "../../packages/cli/src/cli";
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
  it("builds deterministic PPTX from both a directory and an entry file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-"));
    try {
      const fromDir = join(dir, "from-dir.pptx");
      const fromEntry = join(dir, "from-entry.pptx");
      const first = await buildDeck(FIXTURE, { output: fromDir });
      const second = await buildDeck(join(FIXTURE, "deck.ts"), { output: fromEntry });
      expect(first.exitCode, first.stderr).toBe(0);
      expect(second.exitCode, second.stderr).toBe(0);
      expect(first.stdout).toContain("Generated");
      expect(readFileSync(fromDir).subarray(0, 2).toString("latin1")).toBe("PK");
      expect(readFileSync(fromDir).equals(readFileSync(fromEntry))).toBe(true);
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
