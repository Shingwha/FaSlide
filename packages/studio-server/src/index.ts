import http from "node:http";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, watch as fsWatch, writeFileSync, type FSWatcher } from "node:fs";
import { basename, dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { DeckDoc, Diagnostic, LoadedAsset, Scene } from "@faslide/core";
import { FontLibraryError, isBuiltinFontEntry, libraryFontAvailability, loadFontLibraryRegistry, resolveLibraryFontBytes, type FontRegistry } from "@faslide/fonts";
import { compileProject, imageSizeAndMime, type CompiledProject } from "@faslide/compiler";
import { PptxUnsupportedError, writePptx } from "@faslide/pptx";

export interface StudioServerOptions {
  /** Code project directory or entry file to open as the active read-only project. */
  projectDir?: string;
  /** Optional explicit code entry file; defaults to deck.ts/deck.js/deck.mjs in projectDir. */
  entry?: string;
  /** Repo root used to serve the built frontend and bundled UI fonts. */
  repoRoot?: string;
  /** Built frontend directory; defaults to <repoRoot>/apps/studio/dist. */
  studioDist?: string;
  port?: number;
  host?: string;
}

export interface StudioProjectSummary {
  id: string;
  title: string;
  subtitle?: string;
  ok: boolean;
  pages: number;
  diagnostics: number;
  updatedAt?: string;
}

export interface StudioPayload {
  type: "project";
  ok: boolean;
  revision: number;
  project: { id: string; title: string; entry: string; dirName: string };
  scene: Scene | null;
  diagnostics: Diagnostic[];
  pageHashes: Record<string, string>;
  resources: { fonts: Record<string, string>; images: Record<string, string> };
  theme: { name: string } | null;
  exported: { name: string; bytes: number; pages: number; createdAt: string } | null;
}

export interface StudioServer {
  server: http.Server;
  port: number;
  url: string;
  close(): Promise<void>;
  recompile(id?: string): Promise<void>;
  listProjects(): Promise<StudioProjectSummary[]>;
  payload(id: string): StudioPayload;
}

interface Snapshot {
  scene: Scene;
  pageHashes: Record<string, string>;
  resources: { fonts: Record<string, string>; images: Record<string, string> };
  fonts: FontRegistry;
  assets: Map<string, LoadedAsset>;
  doc: DeckDoc;
  diagnostics: Diagnostic[];
}

interface ExportRecord {
  name: string;
  path: string;
  bytes: number;
  pages: number;
  createdAt: string;
}

interface ProjectState {
  id: string;
  dir: string;
  entry: string;
  revision: number;
  ok: boolean;
  diagnostics: Diagnostic[];
  snapshot?: Snapshot;
  updatedAt?: string;
  exporting?: ExportRecord;
  compileCounter: number;
  compiling: boolean;
  pending: boolean;
  runningPromise?: Promise<void>;
  lastFingerprint: string;
  watcher?: FSWatcher;
  pollTimer?: NodeJS.Timeout;
  debounceTimer?: NodeJS.Timeout;
}

const ENCODER = new TextEncoder();

function mimeType(path: string): string {
  switch (extname(path).toLowerCase()) {
    case ".html": return "text/html; charset=utf-8";
    case ".js": return "text/javascript; charset=utf-8";
    case ".mjs": return "text/javascript; charset=utf-8";
    case ".css": return "text/css; charset=utf-8";
    case ".json": return "application/json; charset=utf-8";
    case ".svg": return "image/svg+xml";
    case ".png": return "image/png";
    case ".jpg": case ".jpeg": return "image/jpeg";
    case ".gif": return "image/gif";
    case ".ico": return "image/x-icon";
    case ".ttf": return "font/ttf";
    case ".woff2": return "font/woff2";
    default: return "application/octet-stream";
  }
}

function sendJson(res: http.ServerResponse, status: number, value: unknown): void {
  const body = ENCODER.encode(JSON.stringify(value));
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": String(body.byteLength), "Cache-Control": "no-store" });
  res.end(body);
}

function sendBytes(res: http.ServerResponse, status: number, bytes: Uint8Array, headers: Record<string, string> = {}): void {
  res.writeHead(status, { "Content-Length": String(bytes.byteLength), "Cache-Control": "no-store", ...headers });
  res.end(bytes);
}

async function readJsonBody(req: http.IncomingMessage, maxBytes = 8 * 1024 * 1024): Promise<unknown> {
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.byteLength;
      if (size > maxBytes) {
        rejectBody(Object.assign(new Error("请求体过大"), { code: "PAYLOAD_TOO_LARGE" }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        resolveBody(raw ? JSON.parse(raw) : {});
      } catch {
        rejectBody(Object.assign(new Error("请求体不是合法 JSON"), { code: "BAD_JSON" }));
      }
    });
    req.on("error", (error) => rejectBody(error));
  });
}

function prettyName(id: string): string {
  return basename(id).replace(/[-_]+/g, " ");
}

function diagnosticFromError(code: string, error: unknown): Diagnostic {
  const message = error instanceof Error ? error.message : String(error);
  return { code, severity: "error", message };
}

const CODE_ENTRIES = ["deck.ts", "deck.js", "deck.mjs"] as const;
const CODE_ENTRY_PATTERN = /\.(?:ts|js|mjs)$/i;

interface Candidate {
  id: string;
  dir: string;
  entry: string;
}

function resolveEntry(dirOrFile: string): { dir: string; entry: string } {
  const absolute = resolve(dirOrFile);
  if (!existsSync(absolute)) throw new Error(`项目路径不存在：${absolute}`);
  const st = statSync(absolute);
  if (st.isFile()) {
    if (!CODE_ENTRY_PATTERN.test(absolute)) throw new Error(`入口必须是 TypeScript/JavaScript 代码文件：${absolute}`);
    return { dir: dirname(absolute), entry: absolute };
  }
  for (const name of CODE_ENTRIES) {
    const candidate = join(absolute, name);
    if (existsSync(candidate)) return { dir: absolute, entry: candidate };
  }
  throw new Error(`目录中找不到 ${CODE_ENTRIES.join(" / ")}：${absolute}`);
}

function ignoredWatchPath(relativePath: string): boolean {
  const norm = relativePath.split(sep).join("/");
  return norm.startsWith("out/") || norm === "out" || norm.startsWith("node_modules/") || norm.startsWith(".git/") || norm.includes("/__pycache__/") || norm.endsWith(".tmp");
}

function fingerprintDir(root: string): string {
  const parts: string[] = [];
  const walk = (dir: string, base: string): void => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const rel = base ? `${base}/${entry.name}` : entry.name;
      if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "out" || entry.name === "__pycache__" || entry.name === "dist") continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, rel);
      else if (entry.isFile()) {
        try {
          const st = statSync(full);
          parts.push(`${rel}:${st.mtimeMs}:${st.size}`);
        } catch {
          /* transient during writes */
        }
      }
    }
  };
  walk(root, "");
  return parts.sort().join("|");
}

/**
 * FaSlide Studio local server: compiles an explicitly opened code project with the same kernel as
 * the CLI, pushes typed Scene updates over SSE, serves compiled assets/fonts, and exports native
 * PPTX. Source projects are read-only; there is no managed document storage or editing API.
 */
export async function startStudioServer(options: StudioServerOptions = {}): Promise<StudioServer> {
  const serverFile = realpathSync(fileURLToPath(import.meta.url));
  const serverDir = dirname(serverFile);
  const detectedRoot = Array.from({ length: 5 }, (_, levels) => resolve(serverDir, ...Array(levels).fill(".."))).find(
    (candidate) => existsSync(join(candidate, "package.json")) && existsSync(join(candidate, "apps/studio")),
  );
  const repoRoot = resolve(options.repoRoot ?? process.env.FASLIDE_ROOT ?? detectedRoot ?? resolve(serverDir, "../../.."));
  const studioDist = resolve(options.studioDist ?? join(repoRoot, "apps", "studio", "dist"));
  const host = options.host ?? "127.0.0.1";
  const projects = new Map<string, ProjectState>();
  const sseClients = new Map<string, Set<http.ServerResponse>>();

  const register = (candidate: Candidate): ProjectState => {
    const dir = resolve(candidate.dir);
    const entry = resolve(candidate.entry);
    let state = projects.get(candidate.id);
    if (!state) {
      state = {
        id: candidate.id,
        dir,
        entry,
        revision: 0,
        ok: false,
        diagnostics: [],
        compileCounter: 0,
        compiling: false,
        pending: false,
        lastFingerprint: fingerprintDir(dir),
      };
      projects.set(candidate.id, state);
      startWatching(state);
    }
    return state;
  };

  if (options.projectDir || options.entry) {
    const target = resolveEntry(options.entry ?? options.projectDir!);
    register({ id: "current", dir: target.dir, entry: target.entry });
  }

  function resourceUrls(id: string, compiled: CompiledProject): Snapshot["resources"] {
    const base = `/api/projects/${encodeURIComponent(id)}`;
    const fonts: Record<string, string> = {};
    for (const faceId of Object.keys(compiled.doc.theme.fontFaces)) fonts[faceId] = `${base}/font/${encodeURIComponent(faceId)}`;
    const images: Record<string, string> = {};
    for (const key of compiled.result.scene.assets.images ? Object.keys(compiled.result.scene.assets.images) : []) images[key] = `${base}/image?key=${encodeURIComponent(key)}`;
    return { fonts, images };
  }

  function payload(state: ProjectState): StudioPayload {
    const snap = state.snapshot;
    const title = snap?.scene.name ?? prettyName(state.id);
    return {
      type: "project",
      ok: state.ok,
      revision: state.revision,
      project: { id: state.id, title, entry: basename(state.entry), dirName: basename(state.dir) },
      scene: snap?.scene ?? null,
      diagnostics: state.diagnostics,
      pageHashes: snap?.pageHashes ?? {},
      resources: snap?.resources ?? { fonts: {}, images: {} },
      theme: snap ? { name: snap.doc.theme.name } : null,
      exported: state.exporting ? { name: state.exporting.name, bytes: state.exporting.bytes, pages: state.exporting.pages, createdAt: state.exporting.createdAt } : null,
    };
  }

  function snapshotFrom(stateId: string, compiled: CompiledProject): Snapshot {
    return {
      scene: compiled.result.scene,
      pageHashes: compiled.result.pageHashes,
      resources: resourceUrls(stateId, compiled),
      fonts: compiled.fonts,
      assets: compiled.assets,
      doc: compiled.doc,
      diagnostics: compiled.result.diagnostics,
    };
  }

  function broadcast(state: ProjectState): void {
    const clients = sseClients.get(state.id);
    if (!clients?.size) return;
    const data = JSON.stringify(payload(state));
    for (const res of [...clients]) {
      try {
        res.write(`event: project\ndata: ${data}\n\n`);
      } catch {
        clients.delete(res);
      }
    }
  }

  async function compileState(state: ProjectState, broadcastChange = true): Promise<void> {
    if (state.compiling) {
      state.pending = true;
      return state.runningPromise;
    }
    state.compiling = true;
    state.runningPromise = (async () => {
      try {
        do {
          state.pending = false;
          state.lastFingerprint = fingerprintDir(state.dir);
          state.compileCounter += 1;
          state.revision += 1;
          try {
            const compiled = await compileProject(state.entry);
            const errors = compiled.result.diagnostics.filter((d) => d.severity === "error");
            state.diagnostics = compiled.result.diagnostics;
            if (errors.length === 0) {
              state.ok = true;
              state.snapshot = snapshotFrom(state.id, compiled);
            } else {
              state.ok = false;
            }
            state.updatedAt = new Date().toISOString();
          } catch (error) {
            state.ok = false;
            state.diagnostics = [diagnosticFromError("PROJECT_LOAD_FAILED", error)];
            state.updatedAt = new Date().toISOString();
          }
          if (broadcastChange || state.pending) broadcast(state);
        } while (state.pending);
      } finally {
        state.compiling = false;
        state.runningPromise = undefined;
      }
    })();
    return state.runningPromise;
  }

  function scheduleCompile(state: ProjectState): void {
    if (state.debounceTimer) clearTimeout(state.debounceTimer);
    state.debounceTimer = setTimeout(() => {
      state.debounceTimer = undefined;
      if (state.compiling) {
        state.pending = true;
        return;
      }
      state.lastFingerprint = fingerprintDir(state.dir);
      void compileState(state, true);
    }, 140);
  }

  function startWatching(state: ProjectState): void {
    try {
      state.watcher = fsWatch(state.dir, { recursive: true }, (_event, filename) => {
        const rel = typeof filename === "string" ? filename.split(sep).join("/") : "";
        if (rel && ignoredWatchPath(rel)) return;
        scheduleCompile(state);
      });
      state.watcher.on("error", () => {
        try {
          state.watcher?.close();
        } catch {
          /* ignore */
        }
        state.watcher = undefined;
      });
    } catch {
      state.watcher = undefined; // polling fallback below
    }
    state.pollTimer = setInterval(() => {
      const current = fingerprintDir(state.dir);
      if (current !== state.lastFingerprint) {
        state.lastFingerprint = current;
        scheduleCompile(state);
      }
    }, 650);
    state.pollTimer.unref?.();
  }

  async function ensureReady(state: ProjectState): Promise<void> {
    if (state.snapshot) return;
    if (state.compiling && state.runningPromise) {
      await state.runningPromise;
      return;
    }
    await compileState(state, false);
  }

  async function ensureAllForList(): Promise<StudioProjectSummary[]> {
    const states = [...projects.values()];
    await Promise.all(states.map((s) => ensureReady(s)));
    return states
      .map((state) => {
        const snap = state.snapshot;
        const title = snap?.scene.name ?? prettyName(state.id);
        return {
          id: state.id,
          title,
          ...(snap?.scene.meta.subject ? { subtitle: snap.scene.meta.subject } : {}),
          ok: state.ok,
          pages: snap?.scene.pages.length ?? 0,
          diagnostics: state.diagnostics.length,
          ...(state.updatedAt ? { updatedAt: state.updatedAt } : {}),
        } satisfies StudioProjectSummary;
      })
      .sort((a, b) => {
        const rank = (item: StudioProjectSummary) => (item.id === "current" ? 0 : 1);
        return rank(a) - rank(b) || a.title.localeCompare(b.title, "zh-CN");
      });
  }

  async function exportProject(state: ProjectState): Promise<{ bytes: Uint8Array; record: ExportRecord }> {
    await ensureReady(state);
    // Serialize with watcher-triggered compiles; exporting must reflect the latest source.
    await compileState(state, true);
    const snap = state.snapshot;
    if (!state.ok || !snap) {
      const diagnostics = state.diagnostics.filter((d) => d.severity === "error");
      const err = new Error(`编译存在 ${diagnostics.length} 个错误，已阻止导出`);
      throw Object.assign(err, { code: "ERR_EXPORT_BLOCKED", diagnostics });
    }
    const outDir = join(state.dir, "out");
    mkdirSync(outDir, { recursive: true });
    const safeName = state.id === "current" ? "current.pptx" : `${basename(state.dir).replace(/[^a-zA-Z0-9_-]+/g, "-") || "deck"}.pptx`;
    const outPath = join(outDir, safeName);
    let bytes: Uint8Array;
    try {
      bytes = await writePptx(snap.scene, { fonts: snap.fonts, images: snap.assets }, { deterministic: true, title: snap.doc.meta.title, creator: snap.doc.meta.author });
    } catch (error) {
      if (error instanceof PptxUnsupportedError) throw Object.assign(new Error(error.message), { code: "ERR_EXPORT_UNSUPPORTED" });
      throw error;
    }
    writeFileSync(outPath, bytes);
    const record: ExportRecord = { name: safeName, path: outPath, bytes: bytes.byteLength, pages: snap.scene.pages.length, createdAt: new Date().toISOString() };
    state.exporting = record;
    state.lastFingerprint = fingerprintDir(state.dir);
    broadcast(state);
    return { bytes, record };
  }

  function parseProjectRoute(pathname: string): { id: string; tail: string } | null {
    const prefix = "/api/projects/";
    if (!pathname.startsWith(prefix)) return null;
    const rest = pathname.slice(prefix.length);
    const slash = rest.indexOf("/");
    if (slash < 0) {
      try {
        return { id: decodeURIComponent(rest), tail: "" };
      } catch {
        return null;
      }
    }
    try {
      return { id: decodeURIComponent(rest.slice(0, slash)), tail: rest.slice(slash) };
    } catch {
      return null;
    }
  }

  function serveStatic(pathname: string, res: http.ServerResponse): void {
    const indexFile = join(studioDist, "index.html");
    if (!existsSync(indexFile)) {
      const body = ENCODER.encode("FaSlide Studio 前端尚未构建。请先运行 `npm run build:studio`。\n");
      res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", "Content-Length": String(body.byteLength) });
      res.end(body);
      return;
    }
    let rel = decodeURIComponent(pathname).replace(/^\/+/, "");
    if (!rel || rel === "/") rel = "index.html";
    let file = resolve(studioDist, rel);
    const distPrefix = studioDist.endsWith(sep) ? studioDist : studioDist + sep;
    if (!file.startsWith(distPrefix) && file !== studioDist) {
      res.writeHead(403).end();
      return;
    }
    let isFile = false;
    try {
      isFile = statSync(file).isFile();
    } catch {
      isFile = false;
    }
    if (!isFile) {
      if (extname(rel) === "" || !rel.startsWith("assets/")) {
        file = indexFile; // SPA fallback for client-side routes
      } else {
        res.writeHead(404).end();
        return;
      }
    }
    try {
      const bytes = readFileSync(file);
      res.writeHead(200, { "Content-Type": mimeType(file), "Content-Length": String(bytes.byteLength), "Cache-Control": "no-store" });
      res.end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  }

  function attachSse(state: ProjectState, req: http.IncomingMessage, res: http.ServerResponse): void {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write("retry: 1000\n\n");
    let set = sseClients.get(state.id);
    if (!set) {
      set = new Set();
      sseClients.set(state.id, set);
    }
    set.add(res);
    const send = () => {
      if (!res.writableEnded) res.write(`event: project\ndata: ${JSON.stringify(payload(state))}\n\n`);
    };
    send();
    const heartbeat = setInterval(() => {
      if (!res.writableEnded) res.write(": ping\n\n");
    }, 15000);
    heartbeat.unref?.();
    req.on("close", () => {
      clearInterval(heartbeat);
      set?.delete(res);
      if (set && set.size === 0) sseClients.delete(state.id);
    });
  }

  const server = http.createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const pathname = url.pathname;
      const method = req.method ?? "GET";
      try {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Referrer-Policy", "no-referrer");
        res.setHeader("X-Frame-Options", "DENY");
        // Local tool without auth: reject cross-origin browser writes (CSRF/DNS-rebinding protection).
        // Non-browser clients (CLI/curl/tests) send no Origin header and remain supported.
        if (method !== "GET" && method !== "HEAD") {
          const origin = req.headers.origin;
          if (origin) {
            let allowed = false;
            try {
              const parsed = new URL(origin);
              const loopback = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost" || parsed.hostname === "[::1]";
              allowed = loopback && parsed.host === req.headers.host;
            } catch {
              allowed = false;
            }
            if (!allowed) {
              sendJson(res, 403, { ok: false, error: { code: "CROSS_ORIGIN_FORBIDDEN", message: "仅允许同源本机 Studio 请求触发重编译、字体预热或导出" } });
              return;
            }
          }
        }
        if (pathname === "/api/health" && method === "GET") {
          sendJson(res, 200, { ok: true, product: "faslide-studio", version: "0.1.0" });
          return;
        }
        if (pathname === "/api/font-library" && method === "GET") {
          const registry = loadFontLibraryRegistry();
          const fonts = registry.fonts.map((entry) => ({
            key: entry.key,
            family: entry.family,
            file: entry.file,
            format: entry.file.toLowerCase().endsWith(".otf") ? "otf" : "ttf",
            weight: entry.weight,
            italic: entry.italic,
            category: entry.category,
            style: entry.style,
            usage: entry.usage,
            license: entry.license,
            status: libraryFontAvailability(entry.file).status,
          }));
          sendJson(res, 200, { ok: true, fonts, systemFonts: registry.systemFonts });
          return;
        }
        if (pathname === "/api/font-library/ensure" && method === "POST") {
          try {
            const body = (await readJsonBody(req)) as { file?: unknown };
            if (!body || typeof body.file !== "string" || !body.file.trim()) {
              sendJson(res, 400, { ok: false, error: { code: "BAD_REQUEST", message: "请求体必须是 {file}" } });
              return;
            }
            const bytes = await resolveLibraryFontBytes(body.file);
            const availability = libraryFontAvailability(body.file);
            const entry = availability.entry;
            if (!entry || !isBuiltinFontEntry(entry)) throw new Error(`字体库未返回内置字体：${body.file}`);
            sendJson(res, 200, {
              ok: true,
              font: {
                key: entry.key,
                family: entry.family,
                file: entry.file,
                format: entry.file.toLowerCase().endsWith(".otf") ? "otf" : "ttf",
                weight: entry.weight,
                italic: entry.italic,
                category: entry.category,
                style: entry.style,
                usage: entry.usage,
                license: entry.license,
                bytes: bytes.byteLength,
                status: availability.status,
              },
            });
          } catch (error) {
            const e = error as FontLibraryError;
            const status = e.code === "ERR_FONT_NOT_FOUND" ? 404 : e.code === "ERR_FONT_SYSTEM_ONLY" || e.code === "ERR_FONT_DOWNLOAD_DISABLED" ? 422 : 502;
            sendJson(res, status, { ok: false, error: { code: e.code ?? "FONT_ENSURE_FAILED", message: e.message } });
          }
          return;
        }
        if (pathname.startsWith("/api/fonts/") && method === "GET") {
          const name = pathname.slice("/api/fonts/".length);
          if (name === "SourceHanSerifCN.ttf" || name === "LXGWXinXiHei.ttf" || name === "AlimamaShuHeiTi-Bold.ttf") {
            const fontFile = join(repoRoot, "assets", "fonts", name);
            if (existsSync(fontFile)) {
              sendBytes(res, 200, new Uint8Array(readFileSync(fontFile)), { "Content-Type": "font/ttf" });
              return;
            }
          }
          sendJson(res, 404, { ok: false, error: { code: "FONT_NOT_FOUND", message: "内置 UI 字体不存在" } });
          return;
        }
        if (pathname === "/api/projects" && method === "GET") {
          sendJson(res, 200, { projects: await ensureAllForList() });
          return;
        }
        const route = parseProjectRoute(pathname);
        if (route) {
          const state = projects.get(route.id);
          if (!state) {
            sendJson(res, 404, { ok: false, error: { code: "PROJECT_NOT_FOUND", message: `项目不存在：${route.id}` } });
            return;
          }
          const tail = route.tail;
          if (tail === "" && method === "GET") {
            await ensureReady(state);
            sendJson(res, 200, payload(state));
            return;
          }
          if (tail === "/events" && method === "GET") {
            await ensureReady(state);
            attachSse(state, req, res);
            return;
          }
          if (tail === "/recompile" && method === "POST") {
            await compileState(state, true);
            sendJson(res, 200, payload(state));
            return;
          }
          if (tail === "/export" && method === "POST") {
            try {
              const { record } = await exportProject(state);
              sendJson(res, 200, { ok: true, name: record.name, bytes: record.bytes, pages: record.pages, createdAt: record.createdAt, outPath: record.path, downloadUrl: `/api/projects/${encodeURIComponent(state.id)}/export/latest` });
            } catch (error) {
              const e = error as Error & { code?: string; diagnostics?: Diagnostic[] };
              sendJson(res, e.code === "ERR_EXPORT_BLOCKED" ? 409 : 422, {
                ok: false,
                error: { code: e.code ?? "ERR_EXPORT_FAILED", message: e.message, diagnostics: e.diagnostics ?? [] },
              });
            }
            return;
          }
          if (tail === "/export/latest" && method === "GET") {
            const record = state.exporting;
            if (!record || !existsSync(record.path)) {
              sendJson(res, 404, { ok: false, error: { code: "EXPORT_NOT_FOUND", message: "尚未导出 PPTX" } });
              return;
            }
            sendBytes(res, 200, new Uint8Array(readFileSync(record.path)), {
              "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
              "Content-Disposition": `attachment; filename="${record.name}"`,
            });
            return;
          }
          if (tail.startsWith("/font/") && method === "GET") {
            await ensureReady(state);
            let faceId: string;
            try {
              faceId = decodeURIComponent(tail.slice("/font/".length));
            } catch {
              sendJson(res, 400, { ok: false, error: { code: "BAD_REQUEST", message: "非法字体名" } });
              return;
            }
            const snap = state.snapshot;
            if (!snap || !snap.fonts.has(faceId)) {
              sendJson(res, 404, { ok: false, error: { code: "FONT_NOT_FOUND", message: `字体不存在：${faceId}` } });
              return;
            }
            const font = snap.fonts.get(faceId);
            sendBytes(res, 200, new Uint8Array(font.bytes), { "Content-Type": "font/ttf" });
            return;
          }
          if (tail === "/image" && method === "GET") {
            await ensureReady(state);
            const key = url.searchParams.get("key") ?? "";
            const asset = state.snapshot?.assets.get(key);
            if (asset?.kind === "image") {
              sendBytes(res, 200, new Uint8Array(asset.bytes), { "Content-Type": asset.mime ?? "application/octet-stream" });
              return;
            }
            let served = false;
            if (/^assets\/[a-zA-Z0-9._/-]+\.(png|jpe?g|gif)$/i.test(key) && !key.includes("..")) {
              const candidate = join(state.dir, key);
              if (existsSync(candidate)) {
                try {
                  const bytes = readFileSync(candidate);
                  const info = imageSizeAndMime(new Uint8Array(bytes));
                  if (info) {
                    sendBytes(res, 200, new Uint8Array(bytes), { "Content-Type": info.mime });
                    served = true;
                  }
                } catch { /* fall through to 404 */ }
              }
            }
            if (!served) {
              sendJson(res, 404, { ok: false, error: { code: "ASSET_NOT_FOUND", message: `图片不存在：${key}` } });
            }
            return;
          }
          sendJson(res, 404, { ok: false, error: { code: "NOT_FOUND", message: "未知 API" } });
          return;
        }
        if (pathname.startsWith("/api/")) {
          sendJson(res, 404, { ok: false, error: { code: "NOT_FOUND", message: "未知 API" } });
          return;
        }
        if (method !== "GET" && method !== "HEAD") {
          res.writeHead(405).end();
          return;
        }
        serveStatic(pathname, res);
      } catch (error) {
        if (!res.headersSent) sendJson(res, 500, { ok: false, error: { code: "INTERNAL_ERROR", message: error instanceof Error ? error.message : String(error) } });
        else res.end();
      }
    })();
  });

  const port = options.port ?? 0;
  await new Promise<void>((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolveListen();
    });
  });
  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  const url = `http://${host}:${actualPort}/`;

  const cleanupProject = (state: ProjectState): void => {
    if (state.debounceTimer) clearTimeout(state.debounceTimer);
    if (state.pollTimer) clearInterval(state.pollTimer);
    try {
      state.watcher?.close();
    } catch {
      /* ignore */
    }
  };

  const close = async (): Promise<void> => {
    for (const state of projects.values()) cleanupProject(state);
    for (const set of sseClients.values()) for (const res of set) {
      try {
        res.end();
      } catch {
        /* ignore */
      }
    }
    sseClients.clear();
    await new Promise<void>((resolveClose) => {
      server.close(() => resolveClose());
      server.closeAllConnections?.();
    });
  };

  return {
    server,
    port: actualPort,
    url,
    close,
    async recompile(id?: string) {
      const targets = id ? [projects.get(id)].filter(Boolean) as ProjectState[] : [...projects.values()];
      for (const state of targets) await compileState(state, true);
    },
    listProjects: ensureAllForList,
    payload(id) {
      const state = projects.get(id);
      if (!state) throw new Error(`项目不存在：${id}`);
      return payload(state);
    },
  };
}
