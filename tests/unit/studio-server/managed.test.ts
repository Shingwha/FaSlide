import { createHash } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startStudioServer, type StudioServer } from "../../../packages/studio-server/src/index";

const repoRoot = resolve(".");
let studio: StudioServer;
const createdDirs: string[] = [];

async function post(path: string, body: unknown): Promise<{ status: number; body: any }> {
  const res = await fetch(`${studio.url.replace(/\/$/, "")}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

async function put(path: string, body: unknown): Promise<{ status: number; body: any }> {
  const res = await fetch(`${studio.url.replace(/\/$/, "")}${path}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

function projectPath(id: string): string {
  return `/api/projects/${encodeURIComponent(id)}`;
}

beforeAll(async () => {
  studio = await startStudioServer({ port: 0, projectDir: join(repoRoot, "tests", "fixtures", "projects", "review") });
});

afterAll(async () => {
  await studio.close();
  for (const dir of createdDirs) rmSync(join(repoRoot, "projects", dir), { recursive: true, force: true });
});

describe("Studio managed documents (P3 backend)", () => {
  it("creates a valid two-page neutral starter deck (Deck theme, MiSans) with serializable document + hash", async () => {
    const created = await post("/api/projects", { title: "P3 Managed Example" });
    expect(created.status).toBe(201);
    expect(created.body.ok).toBe(true);
    const id = created.body.projectId as string;
    expect(id).toMatch(/^projects\//);
    createdDirs.push(id.slice("projects/".length));
    const payload = created.body.payload;
    expect(payload.ok).toBe(true);
    expect(payload.diagnostics).toEqual([]);
    expect(payload.project.mode).toBe("managed");
    expect(payload.project.readOnly).toBe(false);
    expect(payload.scene.pages).toHaveLength(2);
    expect(payload.document.schema).toBe(1);
    expect(payload.document.meta.title).toBe("P3 Managed Example");
    expect(payload.document.theme.name).toBe("Deck theme");
    expect(Object.keys(payload.document.theme.fontFaces)).toEqual(["lib.MiSans-Regular"]);
    expect(payload.document.theme.colors.default.tokens.primary).toBe("#2456d6");
    expect(payload.theme).toEqual({ name: "Deck theme" });
    expect(payload.documentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(existsSync(join(repoRoot, "projects", id.slice("projects/".length), "deck.doc.json"))).toBe(true);
    // The node ids visible in Scene are the editable document ids.
    const coverTitle = payload.scene.pages[0].nodes.find((n: { id: string }) => n.id === "cover-title");
    expect(coverTitle.kind).toBe("shape");
    expect(coverTitle.frame.x).toBe(88);
    const listed = await studio.listProjects();
    expect(listed.find((p) => p.id === id)?.kind).toBe("managed");
  });

  it("saves edits atomically, recompiles the Scene, and rejects stale baseHash with 409", async () => {
    const created = await post("/api/projects", { title: "P3 Save Example" });
    const id = created.body.projectId as string;
    createdDirs.push(id.slice("projects/".length));
    const initial = created.body.payload;
    const oldHash = initial.documentHash as string;
    const doc = structuredClone(initial.document);
    const coverTitle = doc.sections[0].slides[0].nodes.find((n: { id: string }) => n.id === "cover-title");
    coverTitle.frame.x = 198;
    const saved = await put(`${projectPath(id)}/document`, { doc, baseHash: oldHash });
    expect(saved.status).toBe(200);
    expect(saved.body.ok).toBe(true);
    expect(saved.body.documentHash).not.toBe(oldHash);
    expect(saved.body.scene.pages[0].nodes.find((n: { id: string }) => n.id === "cover-title").frame.x).toBe(198);
    const disk = readFileSync(join(repoRoot, "projects", id.slice("projects/".length), "deck.doc.json"), "utf8");
    expect(JSON.parse(disk).sections[0].slides[0].nodes.find((n: { id: string }) => n.id === "cover-title").frame.x).toBe(198);
    expect(createHash("sha256").update(disk).digest("hex")).toBe(saved.body.documentHash);

    // A second writer using the stale hash must not overwrite the saved version.
    const stale = await put(`${projectPath(id)}/document`, { doc: initial.document, baseHash: oldHash });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe("DOCUMENT_CONFLICT");
    expect(stale.body.latest.documentHash).toBe(saved.body.documentHash);
    expect(JSON.parse(readFileSync(join(repoRoot, "projects", id.slice("projects/".length), "deck.doc.json"), "utf8")).sections[0].slides[0].nodes.find((n: { id: string }) => n.id === "cover-title").frame.x).toBe(198);
  });

  it("rejects malformed or invalid documents and leaves the file untouched", async () => {
    const created = await post("/api/projects", { title: "P3 Invalid Example" });
    const id = created.body.projectId as string;
    createdDirs.push(id.slice("projects/".length));
    const initial = created.body.payload;
    const bad = structuredClone(initial.document);
    bad.sections[0].slides[0].nodes = null;
    const res = await put(`${projectPath(id)}/document`, { doc: bad, baseHash: initial.documentHash });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("DOCUMENT_INVALID");
    expect(res.body.error.diagnostics.length).toBeGreaterThan(0);

    // Schema-valid but compiler-invalid: a fixed text box that cannot hold its text.
    const invalidLayout = structuredClone(initial.document);
    const title = invalidLayout.sections[0].slides[0].nodes.find((n: { id: string }) => n.id === "cover-title");
    title.frame.width = 40;
    title.frame.height = 40;
    const layoutRes = await put(`${projectPath(id)}/document`, { doc: invalidLayout, baseHash: initial.documentHash });
    expect(layoutRes.status).toBe(422);
    expect(layoutRes.body.error.code).toBe("DOCUMENT_INVALID");
    expect(layoutRes.body.error.diagnostics.some((d: { severity: string }) => d.severity === "error")).toBe(true);
    const onDisk = readFileSync(join(repoRoot, "projects", id.slice("projects/".length), "deck.doc.json"), "utf8");
    expect(createHash("sha256").update(onDisk).digest("hex")).toBe(initial.documentHash);
  });

  it("refuses edits to read-only code projects", async () => {
    const payload = await fetch(`${studio.url.replace(/\/$/, "")}${projectPath("current")}`).then((r) => r.json());
    expect(payload.project.readOnly).toBe(true);
    expect(payload.project.mode).toBe("code");
    expect(payload.document).toBeUndefined();
    const res = await put(`${projectPath("current")}/document`, { doc: { schema: 1 }, baseHash: "x" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("READ_ONLY_PROJECT");
  });
});
