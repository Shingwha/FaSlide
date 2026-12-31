import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const BROWSER_CANDIDATES: Partial<Record<NodeJS.Platform, string[]>> = {
  win32: [
    `${process.env["PROGRAMFILES(X86)"] ?? "C:\\Program Files (x86)"}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${process.env["PROGRAMFILES"] ?? "C:\\Program Files"}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${process.env["PROGRAMFILES"] ?? "C:\\Program Files"}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env["LOCALAPPDATA"] ?? ""}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env["LOCALAPPDATA"] ?? ""}\\Chromium\\Application\\chrome.exe`,
  ],
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  ],
  linux: [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge",
    "/usr/bin/brave-browser",
  ],
};

/** Resolve the Chromium-family browser used for rendering. */
export function findBrowser(explicit?: string): string {
  const env = process.env.FASLIDE_BROWSER?.trim();
  const requested = explicit?.trim() || (env ? env : undefined);
  if (requested) {
    if (!existsSync(requested)) throw new Error(`Browser executable not found: ${requested}`);
    return requested;
  }
  for (const candidate of BROWSER_CANDIDATES[process.platform] ?? []) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  throw new Error("No Chrome, Edge, or Chromium executable found. Pass --browser <path> or set FASLIDE_BROWSER.");
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface CdpWaiter {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

class CdpClient {
  private nextId = 1;
  private readonly pending = new Map<number, CdpWaiter>();

  private constructor(private readonly socket: WebSocket) {
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: { message?: string } };
      if (message.id === undefined) return;
      const waiter = this.pending.get(message.id);
      if (!waiter) return;
      this.pending.delete(message.id);
      if (message.error) waiter.reject(new Error(message.error.message ?? "DevTools protocol error."));
      else waiter.resolve(message.result);
    });
    socket.addEventListener("close", () => {
      for (const waiter of this.pending.values()) waiter.reject(new Error("Browser connection closed."));
      this.pending.clear();
    });
  }

  static connect(url: string): Promise<CdpClient> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      socket.addEventListener("open", () => resolve(new CdpClient(socket)), { once: true });
      socket.addEventListener("error", () => reject(new Error(`Could not connect to browser DevTools at ${url}`)), { once: true });
    });
  }

  send<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close(): void {
    this.socket.close();
  }
}

async function waitForDevTools(profileDir: string, child: ChildProcess, stderr: () => string, timeoutMs: number): Promise<number> {
  const file = join(profileDir, "DevToolsActivePort");
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Browser exited before DevTools was ready (code ${child.exitCode}).${stderr() ? `\n${stderr().trim()}` : ""}`);
    }
    try {
      const lines = readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean);
      const port = Number(lines[0]);
      if (Number.isFinite(port) && port > 0) return port;
    } catch {
      /* not written yet */
    }
    await delay(50);
  }
  throw new Error("Timed out waiting for the headless browser to start.");
}

async function waitForPageSocket(port: number, timeoutMs: number): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (response.ok) {
        const targets = await response.json() as Array<{ type?: string; webSocketDebuggerUrl?: string }>;
        const page = targets.find((target) => target.type === "page" && target.webSocketDebuggerUrl);
        if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
      }
    } catch {
      /* retry */
    }
    await delay(50);
  }
  throw new Error("Timed out waiting for a browser page target.");
}

async function waitForReady(client: CdpClient, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const result = await client.send<{ result?: { value?: string } }>("Runtime.evaluate", {
        expression: "window.__FASLIDE_ERROR__ ? 'error:' + window.__FASLIDE_ERROR__ : window.__FASLIDE_READY__ === true ? 'ready' : ''",
        returnByValue: true,
      });
      const value = result.result?.value ?? "";
      if (value === "ready") return;
      if (value.startsWith("error:")) throw new Error(`Page failed to render: ${value.slice("error:".length)}`);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Page failed to render:")) throw error;
      /* navigation may still be replacing the execution context */
    }
    await delay(100);
  }
  throw new Error("Timed out waiting for the page to finish rendering.");
}

function waitForExit(child: ChildProcess, timeoutMs: number): Promise<void> {
  if (child.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.kill();
      resolve();
    }, timeoutMs);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

export interface CaptureOptions {
  browser: string;
  html: string;
  pageSize: { width: number; height: number };
  /** Zero-based page indexes to capture. */
  pageIndexes: number[];
  scale: number;
  timeoutMs?: number;
}

/** Render the self-contained HTML in headless Chrome/Edge and capture one PNG per requested page. */
export async function capturePages(options: CaptureOptions): Promise<Map<number, Uint8Array>> {
  const workDir = mkdtempSync(join(tmpdir(), "faslide-render-"));
  const profileDir = join(workDir, "profile");
  mkdirSync(profileDir, { recursive: true });
  const htmlPath = join(workDir, "deck.html");
  writeFileSync(htmlPath, options.html, "utf8");
  const child = spawn(options.browser, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--mute-audio",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`,
    `--window-size=${options.pageSize.width},${options.pageSize.height}`,
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
  let stderr = "";
  child.stderr?.on("data", (chunk: unknown) => {
    stderr += String(chunk);
  });
  let client: CdpClient | undefined;
  try {
    const port = await waitForDevTools(profileDir, child, () => stderr, 20000);
    const socketUrl = await waitForPageSocket(port, 10000);
    client = await CdpClient.connect(socketUrl);
    await client.send("Page.enable");
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: options.pageSize.width,
      height: options.pageSize.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await client.send("Page.navigate", { url: pathToFileURL(htmlPath).href });
    await waitForReady(client, options.timeoutMs ?? 60000);
    const shots = new Map<number, Uint8Array>();
    for (const index of options.pageIndexes) {
      const result = await client.send<{ data: string }>("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
        clip: {
          x: 0,
          y: index * options.pageSize.height,
          width: options.pageSize.width,
          height: options.pageSize.height,
          scale: options.scale,
        },
      });
      shots.set(index, new Uint8Array(Buffer.from(result.data, "base64")));
    }
    return shots;
  } finally {
    try {
      await client?.send("Browser.close");
    } catch {
      /* browser may already be closing */
    }
    client?.close();
    await waitForExit(child, 3000);
    rmSync(workDir, { recursive: true, force: true });
  }
}
