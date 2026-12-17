import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { startStudioServer, type StudioServer } from "../../../packages/studio-server/src/index";

const repoRoot = resolve(".");
const tempDir = join(repoRoot, "tests", `.tmp-studio-server-${process.pid}`);
let studio: StudioServer;

beforeAll(async () => {
  mkdirSync(tempDir, { recursive: true });
  cpSync(join(repoRoot, "tests", "fixtures", "projects", "review"), tempDir, { recursive: true });
  studio = await startStudioServer({ projectDir: tempDir });
});

afterAll(async () => {
  await studio.close();
  rmSync(tempDir, { recursive: true, force: true });
});

describe("FaSlide Studio server", () => {
  it("compiles the active external project as current without built-in examples", async () => {
    const health = await fetch(`${studio.url}api/health`).then((r) => r.json());
    expect(health).toMatchObject({ ok: true, product: "faslide-studio" });
    const list = await studio.listProjects();
    const ids = list.map((p) => p.id);
    expect(ids).toContain("current");
    expect(ids.some((id) => id.startsWith("examples/"))).toBe(false);
    const current = list.find((p) => p.id === "current")!;
    expect(current.ok).toBe(true);
    expect(current.pages).toBe(6);
    expect(current.diagnostics).toBe(0);
  });

  it("serves compiled Scene payload with serializable pie palette, fonts, images and diagnostics", async () => {
    const response = await fetch(`${studio.url}api/projects/current`);
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toMatchObject({ type: "project", ok: true, project: { id: "current", entry: "deck.ts" } });
    expect(payload).not.toHaveProperty("document");
    expect(payload).not.toHaveProperty("documentHash");
    expect(payload.project).not.toHaveProperty("mode");
    expect(payload.project).not.toHaveProperty("kind");
    expect(payload.project).not.toHaveProperty("readOnly");
    expect(payload.scene.pages).toHaveLength(6);
    expect(payload.diagnostics).toEqual([]);
    expect(payload.theme.name).toBe("Cool test deck");
    const pie = payload.scene.pages[3].nodes.find((n: { id: string }) => n.id === "mix-pie");
    expect(pie.kind).toBe("chart");
    expect(pie.chart.type).toBe("pie");
    expect(pie.chart.sliceColors).toHaveLength(3);
    expect(new Set(pie.chart.sliceColors).size).toBe(3);
    // JSON round-trip through HTTP must preserve the explicit palette (no Symbols).
    expect(payload.scene.pages[2].nodes.find((n: { id: string }) => n.id === "growth-chart").kind).toBe("chart");

    const faces = Object.keys(payload.resources.fonts);
    expect(faces).toEqual(["lib.MiSans-Regular"]);
    const fontUrl = payload.resources.fonts[faces[0]!];
    const fontRes = await fetch(studio.url.replace(/\/$/, "") + fontUrl);
    expect(fontRes.status).toBe(200);
    const fontBytes = new Uint8Array(await fontRes.arrayBuffer());
    expect(fontBytes.byteLength).toBeGreaterThan(100000);
    expect(Array.from(fontBytes.slice(0, 4))).toEqual([0x00, 0x01, 0x00, 0x00]); // TrueType magic

    const proposalStudio = await startStudioServer({ port: 0, projectDir: join(repoRoot, "tests", "fixtures", "projects", "brand-proposal") });
    try {
      const proposal = await fetch(`${proposalStudio.url}api/projects/current`).then((r) => r.json());
      expect(proposal.ok).toBe(true);
      const images = Object.keys(proposal.resources.images);
      expect(images).toContain("assets/abstract-orbit.png");
      const imageRes = await fetch(proposalStudio.url.replace(/\/$/, "") + proposal.resources.images["assets/abstract-orbit.png"]);
      expect(imageRes.status).toBe(200);
      expect(imageRes.headers.get("content-type")).toBe("image/png");
      const png = new Uint8Array(await imageRes.arrayBuffer());
      expect(Array.from(png.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    } finally {
      await proposalStudio.close();
    }
    // Unknown assets are rejected rather than read from arbitrary paths.
    expect((await fetch(`${studio.url}api/projects/current/image?key=../../package.json`)).status).toBe(404);
    expect((await fetch(`${studio.url}api/projects/nope`)).status).toBe(404);
    expect((await fetch(`${studio.url}api/fonts/not-a-font.ttf`)).status).toBe(404);
  });

  it("focuses the active project and keeps its compiled payload", async () => {
    const payload = studio.payload("current");
    expect(payload.scene?.name).toBe("远川科技 · 2025 年度经营复盘");
    expect(payload.exported).toBeNull();
  });

  it("streams project payloads over SSE", async () => {
    const controller = new AbortController();
    const response = await fetch(`${studio.url}api/projects/current/events`, { signal: controller.signal });
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const marker = "event: project\ndata: ";
    while (buffer.indexOf(marker) < 0 || buffer.indexOf("\n\n", buffer.indexOf(marker)) < 0) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
    }
    expect(buffer).toContain("event: project");
    const dataLine = buffer.split("\n").find((line) => line.startsWith("data: "))!;
    const data = JSON.parse(dataLine.slice(6));
    expect(data.type).toBe("project");
    expect(data.scene.pages).toHaveLength(6);
    controller.abort();
    await reader.cancel().catch(() => undefined);
  });

  it("keeps the last successful Scene when a recompile fails and recovers", async () => {
    const entry = join(tempDir, "deck.ts");
    renameSync(entry, `${entry}.bak`);
    await studio.recompile("current");
    const failed = studio.payload("current");
    expect(failed.ok).toBe(false);
    expect(failed.scene?.pages).toHaveLength(6); // last successful snapshot survives
    expect(failed.diagnostics.some((d) => d.severity === "error")).toBe(true);
    renameSync(`${entry}.bak`, entry);
    await studio.recompile("current");
    const recovered = studio.payload("current");
    expect(recovered.ok).toBe(true);
    expect(recovered.diagnostics).toEqual([]);
  });

  it("exports a native PPTX, writes project out/, and serves it for download", async () => {
    const exportRes = await fetch(`${studio.url}api/projects/current/export`, { method: "POST" });
    expect(exportRes.status).toBe(200);
    const result = await exportRes.json();
    expect(result).toMatchObject({ ok: true, name: "current.pptx", pages: 6 });
    expect(result.bytes).toBeGreaterThan(50000);
    expect(existsSync(join(tempDir, "out", "current.pptx"))).toBe(true);
    const download = await fetch(studio.url.replace(/\/$/, "") + result.downloadUrl);
    expect(download.status).toBe(200);
    expect(download.headers.get("content-disposition")).toContain("current.pptx");
    const bytes = new Uint8Array(await download.arrayBuffer());
    expect(bytes.byteLength).toBe(result.bytes);
    const zip = unzipSync(bytes);
    const chartNames = Object.keys(zip).filter((n) => /^ppt\/charts\/chart\d+\.xml$/.test(n));
    expect(chartNames).toHaveLength(3);
    expect(chartNames.map((n) => strFromU8(zip[n]!)).join("\n")).toContain("<c:pieChart>");
    expect(Object.keys(zip).filter((n) => /^ppt\/embeddings\/.*\.xlsx$/.test(n))).toHaveLength(3);
    const exported = studio.payload("current").exported;
    expect(exported).toMatchObject({ name: "current.pptx", pages: 6 });
    expect(existsSync(join(tempDir, "out", "current.pptx"))).toBe(true);
  });

  it("serves the built Studio shell with SPA fallback and blocks static traversal", async () => {
    const root = await fetch(studio.url);
    expect(root.status).toBe(200);
    expect(root.headers.get("content-type")).toContain("text/html");
    const html = await root.text();
    expect(html).toContain('<div id="root">');
    const spa = await fetch(`${studio.url}project?id=current&page=0`);
    expect(spa.status).toBe(200);
    expect(await spa.text()).toContain("FaSlide Studio");
    const traversal = await fetch(`${studio.url}assets/..%2F..%2Fpackage.json`);
    expect([403, 404]).toContain(traversal.status);
  });

  it("rejects cross-origin browser writes and sends security headers", async () => {
    const health = await fetch(`${studio.url}api/health`);
    expect(health.headers.get("x-content-type-options")).toBe("nosniff");
    expect(health.headers.get("referrer-policy")).toBe("no-referrer");
    expect(health.headers.get("x-frame-options")).toBe("DENY");
    const blocked = await fetch(`${studio.url}api/projects/current/recompile`, { method: "POST", headers: { Origin: "https://evil.example" } });
    expect(blocked.status).toBe(403);
    expect(await blocked.json()).toMatchObject({ ok: false, error: { code: "CROSS_ORIGIN_FORBIDDEN" } });
    const rebinding = await fetch(`${studio.url}api/projects/current/recompile`, { method: "POST", headers: { Origin: "http://127.0.0.1:1" } });
    expect(rebinding.status).toBe(403);
    const sameOrigin = await fetch(`${studio.url}api/projects/current/recompile`, { method: "POST", headers: { Origin: studio.url.replace(/\/$/, "") } });
    expect(sameOrigin.status).toBe(200);
    const cli = await fetch(`${studio.url}api/projects/current/recompile`, { method: "POST" });
    expect(cli.status).toBe(200);
  });

  it("does not expose removed PNG/ZIP/PDF/HTML exports, sessions or project image library", async () => {
    for (const [method, path] of [["POST", "export/pdf"], ["POST", "export/html"], ["POST", "export/pngs"], ["POST", "export/bundle"], ["GET", "library"]] as const) {
      const res = await fetch(`${studio.url}api/projects/current/${path}`, { method });
      expect([404, 405]).toContain(res.status);
    }
    for (const path of ["sessions", "sessions/events"]) {
      expect((await fetch(`${studio.url}api/${path}`)).status).toBe(404);
    }
  });

  it("has no managed document creation, save or upload API and lists no projects without an explicit code entry", async () => {
    for (const [method, path, body] of [
      ["POST", "api/projects", JSON.stringify({ title: "Should not be created" })],
      ["PUT", "api/projects/current/document", JSON.stringify({ doc: { schema: 1 }, baseHash: "x" })],
      ["POST", "api/projects/current/assets", JSON.stringify({})],
    ] as const) {
      const res = await fetch(`${studio.url}${path}`, { method, headers: { "Content-Type": "application/json" }, body });
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    const emptyStudio = await startStudioServer({ port: 0, repoRoot });
    try {
      expect(await emptyStudio.listProjects()).toEqual([]);
      expect((await fetch(`${emptyStudio.url}api/projects`).then((r) => r.json())).projects).toEqual([]);
      await expect(startStudioServer({ port: 0, projectDir: join(repoRoot, "package.json") })).rejects.toThrow(/代码文件/);
      await expect(startStudioServer({ port: 0, projectDir: join(repoRoot, "missing-studio-project") })).rejects.toThrow(/不存在/);
    } finally {
      await emptyStudio.close();
    }
  });

  it("lists the 27-font legacy library as downloadable/cached (never bundled) for Studio", async () => {
    const listed = await fetch(`${studio.url}api/font-library`).then((r) => r.json());
    expect(listed.ok).toBe(true);
    expect(listed.fonts).toHaveLength(27);
    expect(listed.systemFonts).toHaveLength(12);
    const lxgw = listed.fonts.find((font: { file: string }) => font.file === "LXGWXinXiHei.ttf");
    expect(lxgw).toMatchObject({ family: "LXGW Neo XiHei", format: "ttf" });
    expect(["cached", "downloadable"]).toContain(lxgw.status);
    expect(listed.fonts.every((font: { status: string }) => font.status !== "bundled")).toBe(true);
    const missing = await fetch(`${studio.url}api/font-library/ensure`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ file: "not-a-font.ttf" }) });
    expect(missing.status).toBe(404);
  });
});
