import { cpSync, existsSync, renameSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { startStudioServer, type StudioServer } from "../../packages/studio-server/src/index";
import { FIXTURE } from "../support/compiler";
import { useTinyFontCache } from "../support/font-cache";

const tempDir = join(resolve("."), "tmp", `studio-server-${process.pid}`);
let studio: StudioServer;
let restoreFontCache: () => void;

beforeAll(async () => {
  restoreFontCache = useTinyFontCache();
  rmSync(tempDir, { recursive: true, force: true });
  cpSync(FIXTURE, tempDir, { recursive: true });
  studio = await startStudioServer({ projectDir: tempDir });
});

afterAll(async () => {
  await studio.close();
  restoreFontCache();
  rmSync(tempDir, { recursive: true, force: true });
});

describe("read-only Studio server", () => {
  it("serves the compiled code project Scene and its resources", async () => {
    const list = await studio.listProjects();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ ok: true, pages: 2, diagnostics: 0 });
    const payload = await fetch(`${studio.url}api/projects/current`).then((response) => response.json());
    expect(payload).toMatchObject({
      type: "project",
      ok: true,
      project: { id: "current", entry: "deck.ts" },
      theme: { name: "Harbor Review" },
    });
    expect(payload.scene.pages).toHaveLength(2);
    expect(payload.diagnostics).toEqual([]);
    expect(Object.keys(payload.resources.images)).toContain("assets/abstract-orbit.png");
    expect(Object.keys(payload.resources.fonts).length).toBeGreaterThan(0);
  });

  it("retains the last successful Scene through a failed recompile and recovers", async () => {
    const entry = join(tempDir, "deck.ts");
    renameSync(entry, `${entry}.bak`);
    await studio.recompile("current");
    const failed = studio.payload("current");
    expect(failed.ok).toBe(false);
    expect(failed.scene?.pages).toHaveLength(2);
    expect(failed.diagnostics.some((item: any) => item.severity === "error")).toBe(true);

    renameSync(`${entry}.bak`, entry);
    await studio.recompile("current");
    const recovered = studio.payload("current");
    expect(recovered).toMatchObject({ ok: true, diagnostics: [] });
  });

  it("exports a native PPTX and serves it for download", async () => {
    const response = await fetch(`${studio.url}api/projects/current/export`, { method: "POST" });
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result).toMatchObject({ ok: true, name: "current.pptx", pages: 2 });
    expect(existsSync(join(tempDir, "out", "current.pptx"))).toBe(true);

    const download = await fetch(studio.url.replace(/\/$/, "") + result.downloadUrl);
    expect(download.status).toBe(200);
    const zip = unzipSync(new Uint8Array(await download.arrayBuffer()));
    const parts = Object.keys(zip);
    expect(parts.filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))).toHaveLength(2);
    const charts = parts.filter((name) => /^ppt\/charts\/chart\d+\.xml$/.test(name));
    expect(charts).toHaveLength(1);
    expect(strFromU8(zip[charts[0]!]!)).toContain("<c:barChart>");
    expect(parts.filter((name) => /^ppt\/embeddings\/.*\.xlsx$/.test(name))).toHaveLength(1);
    expect(parts.some((name) => name.startsWith("ppt/media/"))).toBe(true);
  });

  it("streams the current project snapshot over SSE", async () => {
    const controller = new AbortController();
    try {
      const response = await fetch(`${studio.url}api/projects/current/events`, { signal: controller.signal });
      const reader = response.body!.getReader();
      let buffer = "";
      while (!buffer.includes("\n\n")) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += new TextDecoder().decode(chunk.value);
      }
      expect(buffer).toContain("event: project");
      const dataLine = buffer.split("\n").find((line) => line.startsWith("data: "))!;
      expect(JSON.parse(dataLine.slice(6)).scene.pages).toHaveLength(2);
      await reader.cancel();
    } finally {
      controller.abort();
    }
  });
});
