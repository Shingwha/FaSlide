import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadFontLibraryRegistry } from "@faslide/fonts";
import { LIBRARY_ICON_NAMES } from "../../packages/sdk/src/icon-library";
import { PRESET_SHAPE_NAMES } from "../../packages/sdk/src/presets";
import { buildDeck, runFontsCli, runIconsCli, runShapesCli } from "../../packages/cli/src/cli";
import { BROKEN_FIXTURE, FIXTURE, FUNCTION_FIXTURE, INVALID_FIXTURE } from "../support/compiler";
import { useTinyFontCache } from "../support/font-cache";
import { TINY_TTF } from "../support/fonts";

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

  it("builds a data-driven function project through the CLI", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-functions-"));
    try {
      const output = join(dir, "functions.pptx");
      const result = await buildDeck(FUNCTION_FIXTURE, { output });
      expect(result.exitCode, result.stderr).toBe(0);
      expect(result.stdout).toContain("Generated");
      expect(readFileSync(output).subarray(0, 2).toString("latin1")).toBe("PK");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("writes output and reports overflow as a warning", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-overflow-"));
    try {
      const output = join(dir, "overflow.pptx");
      const result = await buildDeck(BROKEN_FIXTURE, { output });
      expect(result.exitCode, result.stderr).toBe(0);
      expect(result.stdout).toContain("Generated");
      expect(result.stderr).toContain("LAYOUT_OVERFLOW");
      expect(existsSync(output)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reports errors and writes no output for invalid content", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-invalid-"));
    try {
      const output = join(dir, "must-not-exist.pptx");
      const result = await buildDeck(INVALID_FIXTURE, { output });
      expect(result.exitCode).toBe(1);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("VALUE_INVALID");
      expect(existsSync(output)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("cleans temporary output when the destination cannot be replaced", async () => {
    const dir = mkdtempSync(join(tmpdir(), "faslide-cli-output-"));
    try {
      const output = join(dir, "blocked.pptx");
      mkdirSync(output);
      const result = await buildDeck(FIXTURE, { output });
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("OUTPUT_WRITE_FAILED");
      expect(readdirSync(dir).filter((name) => name.startsWith("blocked.pptx."))).toEqual([]);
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

  it("lists only canonical resource names, one per line", async () => {
    const families = loadFontLibraryRegistry().fonts.map((entry) => entry.family);
    expect(PRESET_SHAPE_NAMES).toHaveLength(177);
    expect(await runFontsCli(["list"])).toEqual({ exitCode: 0, stdout: families.join("\n") + "\n", stderr: "" });
    expect(await runIconsCli(["list"])).toEqual({ exitCode: 0, stdout: [...LIBRARY_ICON_NAMES].join("\n") + "\n", stderr: "" });
    expect(runShapesCli(["list"])).toEqual({ exitCode: 0, stdout: [...PRESET_SHAPE_NAMES].join("\n") + "\n", stderr: "" });
  });

  it("ships the authoring skill with discoverable name and description metadata", () => {
    const source = readFileSync(resolve("skill/faslide/SKILL.md"), "utf8");
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source);
    expect(frontmatter, "SKILL.md must start with YAML frontmatter").toBeTruthy();
    const fields = Object.fromEntries(frontmatter![1]!.split(/\r?\n/).map((line) => {
      const separator = line.indexOf(":");
      return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
    }));
    expect(fields.name).toBe("faslide");
    expect(fields.description).toMatch(/PowerPoint/);
    expect(fields.description).toMatch(/Use when/);
    const pkg = JSON.parse(readFileSync(resolve("package.json"), "utf8")) as { version: string };
    expect(fields.version).toBe(pkg.version);
  });

  it("ships a self-contained four-file authoring guide with function authoring docs", () => {
    const root = resolve("skill/faslide");
    const files = ["SKILL.md", "references/api.md", "references/recipes.md", "references/design.md"];
    for (const file of files) expect(existsSync(join(root, file)), file).toBe(true);
    const skill = readFileSync(join(root, "SKILL.md"), "utf8");
    const api = readFileSync(join(root, "references/api.md"), "utf8");
    const recipes = readFileSync(join(root, "references/recipes.md"), "utf8");
    expect(skill).toContain("references/recipes.md");
    expect(skill).toContain("references/recipes.md#6-layout--functions");
    expect(skill).toContain("complex, repetitive, or parametric shapes");
    expect(api).toContain("interface ThemeTextStyleInput");
    expect(api).toContain("Ordinary TypeScript functions are authoring functions");
    expect(api).toContain("generate geometry procedurally");
    expect(api).toContain("type ChartSpec");
    expect(api).toContain("type AnimationSpec");
    expect(api).toContain("GROUP_COORDINATE_INVALID");
    expect(recipes).toContain("## 1. Minimal deck");
    expect(recipes).toContain("## 4. Tables");
    expect(recipes).toContain("## 5. Charts");
    expect(recipes).toContain("## 6. Layout + functions");
    expect(recipes).toContain("Generative visual function");
    for (const source of [skill, api, recipes]) {
      expect(source).not.toContain("defineDeck");
      expect(source).not.toContain("defineTheme");
      expect(source).not.toContain("surfaceStyles");
    }
  });

  it("keeps fetch explicit and rejects non-canonical or unknown names", async () => {
    expect(await runFontsCli(["fetch", "MiSans"])).toEqual({ exitCode: 0, stdout: "✓ MiSans: already available\n", stderr: "" });
    expect((await runIconsCli(["fetch", "lightbulb"])).exitCode).toBe(1);

    const unknownFont = await runFontsCli(["fetch", "MiSans "]);
    expect(unknownFont.exitCode).toBe(1);
    expect(unknownFont.stderr).toContain('Did you mean "MiSans"?');
    expect(unknownFont.stderr).toContain("faslide fonts list");
    const positional = await runFontsCli(["MiSans"]);
    expect(positional.exitCode).toBe(1);
    expect(positional.stderr).toContain("Unknown fonts operation");
    const unknownIcon = await runIconsCli(["fetch", "lightbulbb"]);
    expect(unknownIcon.exitCode).toBe(1);
    expect(unknownIcon.stderr).toContain("Unknown icons operation: fetch");
    const shapesFetch = runShapesCli(["fetch", "triangle"]);
    expect(shapesFetch.exitCode).toBe(1);
    expect(shapesFetch.stderr).toContain("require no fetch");
  });

  it("downloads a named font only through fonts fetch", async () => {
    const home = mkdtempSync(join(tmpdir(), "faslide-cli-download-"));
    const previousHome = process.env.FASLIDE_HOME;
    process.env.FASLIDE_HOME = home;
    try {
      const entry = loadFontLibraryRegistry().fonts.find((item) => item.file.endsWith(".ttf"))!;
      let calls = 0;
      const fetch: typeof globalThis.fetch = async () => {
        calls++;
        return new Response(TINY_TTF.slice().buffer as ArrayBuffer, { status: 200 });
      };
      const first = await runFontsCli(["fetch", entry.family], { fetch });
      expect(first).toEqual({ exitCode: 0, stdout: `✓ ${entry.family}: downloaded\n`, stderr: "" });
      expect(calls).toBe(1);
      const second = await runFontsCli(["fetch", entry.family], { fetch });
      expect(second).toEqual({ exitCode: 0, stdout: `✓ ${entry.family}: already available\n`, stderr: "" });
      expect(calls).toBe(1);
    } finally {
      if (previousHome === undefined) delete process.env.FASLIDE_HOME;
      else process.env.FASLIDE_HOME = previousHome;
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("fails a cold build without implicitly downloading fonts", async () => {
    const home = mkdtempSync(join(tmpdir(), "faslide-cli-empty-"));
    const previousHome = process.env.FASLIDE_HOME;
    process.env.FASLIDE_HOME = home;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("unexpected network call"));
    try {
      const output = join(home, "must-not-build.pptx");
      const result = await buildDeck(FIXTURE, { output });
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("FONT_MISSING");
      expect(result.stderr).toContain("faslide fonts fetch");
      expect(result.stderr).not.toMatch(/[\u4e00-\u9fff]/);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(existsSync(output)).toBe(false);
    } finally {
      fetchSpy.mockRestore();
      if (previousHome === undefined) delete process.env.FASLIDE_HOME;
      else process.env.FASLIDE_HOME = previousHome;
      rmSync(home, { recursive: true, force: true });
    }
  });
});
