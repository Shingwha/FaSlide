import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { startStudioServer, type StudioServer } from "../../../packages/studio-server/src/index";

const repoRoot = resolve(".");
const tempDir = join(repoRoot, "tests", `.tmp-studio-server-${process.pid}`);
let studio: StudioServer;

beforeAll(async () => {
  cpSync(join(repoRoot, "tests", "fixtures", "projects", "redesign-multifile"), tempDir, { recursive: true });
  studio = await startStudioServer({ projectDir: tempDir });
});

afterAll(async () => {
  await studio.close();
  rmSync(tempDir, { recursive: true, force: true });
});

describe("read-only code project Studio server", () => {
  it("serves code Project payload without managed-document state", async () => {
    const health = await fetch(`${studio.url}api/health`).then((r) => r.json());
    expect(health).toMatchObject({ ok: true, product: "faslide-studio" });
    const list = await studio.listProjects();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ ok: true, pages: 2, diagnostics: 0 });
    const payload = await fetch(`${studio.url}api/projects/current`).then((r) => r.json());
    expect(payload).toMatchObject({ type: "project", ok: true, project: { id: "current", entry: "deck.ts" }, theme: { name: "Harbor Review" } });
    expect(payload.scene.pages).toHaveLength(2);
    expect(payload.diagnostics).toEqual([]);
    expect(payload).not.toHaveProperty("document");
    expect(payload).not.toHaveProperty("documentHash");
    expect(payload.project).not.toHaveProperty("kind");
    expect(payload.project).not.toHaveProperty("mode");
    expect(Object.keys(payload.resources.images)).toContain("assets/abstract-orbit.png");
    expect(Object.keys(payload.resources.fonts).length).toBeGreaterThan(0);
  });

  it("keeps the last successful Scene through a failed recompile and recovers", async () => {
    const entry = join(tempDir, "deck.ts");
    renameSync(entry, `${entry}.bak`);
    await studio.recompile("current");
    const failed = studio.payload("current");
    expect(failed.ok).toBe(false);
    expect(failed.scene?.pages).toHaveLength(2);
    expect(failed.diagnostics.some((d) => d.severity === "error")).toBe(true);
    renameSync(`${entry}.bak`, entry);
    await studio.recompile("current");
    const recovered = studio.payload("current");
    expect(recovered.ok).toBe(true);
    expect(recovered.diagnostics).toEqual([]);
  });

  it("exports native chart + editable table/text and serves the PPTX", async () => {
    const exportRes = await fetch(`${studio.url}api/projects/current/export`, { method: "POST" });
    expect(exportRes.status).toBe(200);
    const result = await exportRes.json();
    expect(result).toMatchObject({ ok: true, name: "current.pptx", pages: 2 });
    expect(result.bytes).toBeGreaterThan(50000);
    expect(existsSync(join(tempDir, "out", "current.pptx"))).toBe(true);
    const download = await fetch(studio.url.replace(/\/$/, "") + result.downloadUrl);
    expect(download.status).toBe(200);
    const zip = unzipSync(new Uint8Array(await download.arrayBuffer()));
    const charts = Object.keys(zip).filter((name) => /^ppt\/charts\/chart\d+\.xml$/.test(name));
    expect(charts).toHaveLength(1);
    expect(strFromU8(zip[charts[0]!]!)).toContain("<c:barChart>");
    expect(Object.keys(zip).filter((name) => /^ppt\/embeddings\/.*\.xlsx$/.test(name))).toHaveLength(1);
    expect(Object.keys(zip).filter((name) => /^ppt\/media\//.test(name)).length).toBeGreaterThan(0);
  });

  it("removes managed document, upload, creation and non-PPTX export endpoints", async () => {
    for (const [method, path] of [
      ["POST", "api/projects"],
      ["PUT", "api/projects/current/document"],
      ["POST", "api/projects/current/assets"],
      ["POST", "api/projects/current/export/pdf"],
    ] as const) {
      const res = await fetch(`${studio.url}${path}`, { method, headers: { "Content-Type": "application/json" }, body: method === "POST" ? "{}" : undefined });
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    expect((await fetch(`${studio.url}api/projects/current/image?key=../../package.json`)).status).toBe(404);
  });

  it("streams project snapshots over SSE", async () => {
    const controller = new AbortController();
    const response = await fetch(`${studio.url}api/projects/current/events`, { signal: controller.signal });
    const reader = response.body!.getReader();
    let buffer = "";
    while (!buffer.includes("\n\n")) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += new TextDecoder().decode(chunk.value);
    }
    expect(buffer).toContain("event: project");
    const data = JSON.parse(buffer.split("\n").find((line) => line.startsWith("data: "))!.slice(6));
    expect(data.scene.pages).toHaveLength(2);
    controller.abort();
    await reader.cancel().catch(() => undefined);
  });
});
