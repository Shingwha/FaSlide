/**
 * Real-Chrome smoke (installed Chrome over built-in CDP): project listing and read-only Scene
 * preview, source hot reload, and native PPTX export. Font inventory and embedding bytes are
 * covered by deterministic Vitest suites; presentation keyboard behavior stays manual.
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { unzipSync } from "@faslide/core/zip";
import { startStudioServer, type StudioServer } from "@faslide/studio-server";
import { Cdp, pickPort, waitFor } from "./cdp";

const repoRoot = resolve(".");
const chromePath = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const log = (message: string) => process.stdout.write(`  ✓ ${message}\n`);

async function main(): Promise<void> {
  if (!existsSync(chromePath)) throw new Error(`Chrome not found: ${chromePath} (set CHROME_PATH)`);
  const debugPort = await pickPort();
  const profile = mkdtempSync(join(tmpdir(), "faslide-cdp-"));
  // Keep the project inside the repo so its @faslide/sdk imports resolve from workspace node_modules.
  const projectDir = join(repoRoot, "tmp", "e2e-project");
  rmSync(projectDir, { recursive: true, force: true });
  cpSync(join(repoRoot, "tests", "fixtures", "projects", "multifile-deck"), projectDir, { recursive: true });
  const chrome = spawn(chromePath, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
    "--window-size=1440,900", `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: "ignore" });
  let studio: StudioServer | undefined;
  let cdp: Cdp | undefined;
  try {
    studio = await startStudioServer({ port: 0, projectDir });
    const base = studio.url.replace(/\/$/, "");
    const pageTarget = await waitFor("Chrome DevTools endpoint", async () => {
      const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json() as Array<{ type: string; url: string; webSocketDebuggerUrl?: string }>;
      return targets.find((target) => target.type === "page" && typeof target.webSocketDebuggerUrl === "string");
    }, Boolean);
    cdp = new Cdp(pageTarget!.webSocketDebuggerUrl!);
    await cdp.open();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    const go = async (path: string) => {
      await cdp!.send("Page.navigate", { url: `${base}${path}` });
      await waitFor(`navigation to ${path}`, () => cdp!.evaluate<boolean>("document.readyState === 'complete'"), Boolean);
    };

    /* 1. Home lists the opened project; its read-only preview renders Scene text, table and SVG chart. */
    await go("/");
    await waitFor("Home project card and cover", () => cdp!.evaluate<number>("document.querySelectorAll('.project-card .sf-page').length"), (count) => count >= 1);
    const home = await cdp.evaluate<{ titles: string[] }>(`({
      titles: Array.from(document.querySelectorAll('.project-card-info h3')).map((el) => el.textContent ?? ''),
    })`);
    assert.equal(home.titles.length, 1);
    assert.ok(home.titles[0]!.includes("2026 Kickoff"));
    await go("/project?id=current&page=0");
    await waitFor("two-page read-only project preview", () => cdp!.evaluate<number>("document.querySelectorAll('.story-item').length"), (count) => count === 2);
    const preview = await cdp.evaluate<{ text: boolean; table: boolean; chart: boolean }>(`(() => {
      const stage = document.querySelector('.stage-viewport');
      return {
        text: !!stage?.querySelector('.sf-node[data-node-id="title"] .sf-text'),
        table: !!document.querySelector('.story-thumb .sf-node[data-node-id="figures"] .sf-table-cell'),
        chart: !!document.querySelector('.story-thumb .sf-node[data-node-id="revenue-chart"] svg'),
      };
    })()`);
    assert.deepEqual(preview, { text: true, table: true, chart: true });
    log("Home and preview: project cover plus Scene text, table and SVG chart in a 2-page storyboard");

    /* 2. Editing an imported page module hot-recompiles the displayed Scene over SSE. */
    const entry = join(projectDir, "pages", "cover.ts");
    const original = readFileSync(entry, "utf8");
    const updated = original.replace("Make the complex", "Make it hot-reloaded");
    assert.notEqual(updated, original, "fixture title must exist for the hot-reload check");
    writeFileSync(entry, updated, "utf8");
    const titleUpdated = `Array.from(document.querySelectorAll('.sf-node[data-node-id="title"]')).some((el) => el.textContent?.includes('Make it hot-reloaded'))`;
    await waitFor("hot-recompiled title in the browser", () => cdp!.evaluate<boolean>(titleUpdated), Boolean, 20000);
    log("Hot reload: saving source updates the rendered title through SSE");

    /* 3. Export writes a native two-slide PPTX to the project output directory. */
    await cdp.evaluate("document.querySelector('.export-btn')?.click(); true");
    const output = join(projectDir, "out", "current.pptx");
    const zip = await waitFor("complete exported PPTX", async () => {
      try {
        return unzipSync(new Uint8Array(readFileSync(output)));
      } catch {
        return undefined;
      }
    }, (value) => value !== undefined, 30000);
    assert.ok(zip);
    const slides = Object.keys(zip).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
    assert.equal(slides.length, 2);
    assert.ok(zip["ppt/presentation.xml"] instanceof Uint8Array);
    log("Export: writes a readable 2-slide native PPTX to the project output directory");

    assert.deepEqual(cdp.exceptions, [], "browser interaction produced no uncaught JS exceptions");
    log("FaSlide real-Chrome smoke PASS");
  } finally {
    cdp?.close();
    if (studio) await studio.close().catch(() => undefined);
    if (chrome.pid) spawnSync("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* Windows may release the profile shortly after taskkill */ }
    try { rmSync(projectDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* best-effort cleanup */ }
  }
}

try {
  await main();
} catch (error) {
  process.stderr.write(`\nBROWSER SMOKE FAIL: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
}
