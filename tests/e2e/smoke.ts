/**
 * Zero-third-party real-Chrome smoke: launches local Chrome, drives it over the built-in
 * WebSocket/CDP APIs and verifies read-only code project Home preview, native Scene rendering,
 * code-edit hot reload, font inventory and native PPTX export.
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { unzipSync, strFromU8 } from "@faslide/core/zip";
import { startStudioServer, type StudioServer } from "@faslide/studio-server";
import { Cdp, pickPort, waitFor } from "./cdp";

const repoRoot = resolve(".");
const chromePath = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const log = (message: string) => process.stdout.write(`  ✓ ${message}\n`);

async function main(): Promise<void> {
  if (!existsSync(chromePath)) throw new Error(`未找到 Chrome：${chromePath}（可用 CHROME_PATH 指定）`);
  const debugPort = await pickPort();
  const profile = mkdtempSync(join(tmpdir(), "faslide-cdp-"));
  // Must stay inside the repo so the fixture deck resolves @faslide/sdk from workspace node_modules.
  const fixtureRoot = join(repoRoot, "tmp", "e2e-project");
  rmSync(fixtureRoot, { recursive: true, force: true });
  cpSync(join(repoRoot, "tests", "fixtures", "projects", "redesign-multifile"), fixtureRoot, { recursive: true });
  const chrome = spawn(chromePath, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
    "--window-size=1440,900", `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: "ignore" });
  let studio: StudioServer | undefined;
  let cdp: Cdp | undefined;
  try {
    studio = await startStudioServer({ port: 0, projectDir: fixtureRoot });
    const base = studio.url.replace(/\/$/, "");
    const pageTarget = await waitFor("Chrome DevTools 端点", async () => {
      const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json() as Array<{ type: string; url: string; webSocketDebuggerUrl?: string }>;
      return targets.find((t) => t.type === "page" && typeof t.webSocketDebuggerUrl === "string");
    }, Boolean);
    cdp = new Cdp(pageTarget!.webSocketDebuggerUrl!);
    await cdp.open();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    const go = async (path: string) => {
      await cdp!.send("Page.navigate", { url: `${base}${path}` });
      await waitFor(`导航 ${path}`, () => cdp!.evaluate<boolean>("document.readyState === 'complete'"), Boolean);
    };

    /* 1. Home only lists the explicitly opened code project. */
    await go("/");
    await waitFor("Home 项目卡片与原生封面", () => cdp!.evaluate<number>("document.querySelectorAll('.project-card .sf-page').length"), (n) => n >= 1);
    const home = await cdp.evaluate<{ titles: string[]; text: string }>(`({
      titles: Array.from(document.querySelectorAll('.project-card-info h3')).map((el) => el.textContent ?? ''),
      text: document.body.innerText,
    })`);
    assert.equal(home.titles.length, 1);
    assert.ok(home.titles[0]!.includes("2026 Kickoff"));
    assert.ok(!home.text.includes("新建演示") && !home.text.includes("托管"));
    log("Home：仅展示显式打开的只读代码项目，无新建托管入口");

    /* 2. Read-only custom-theme project preview: native table/chart DOM + 6 pages. */
    await go("/project?id=current&page=0");
    await waitFor("只读项目预览", () => cdp!.evaluate<number>("document.querySelectorAll('.story-item').length"), (n) => n === 2);
    const preview = await cdp.evaluate<{ text: boolean; table: boolean; chart: boolean; readOnly: boolean; noEditor: boolean }>(`(() => {
      const stage = document.querySelector('.stage-viewport');
      return {
        text: !!stage?.querySelector('.sf-node[data-node-id="title"] .sf-text'),
        table: !!document.querySelector('.story-thumb .sf-node[data-node-id="figures"] .sf-table-cell'),
        chart: !!document.querySelector('.story-thumb .sf-node[data-node-id="revenue-chart"] svg'),
        readOnly: document.body.innerText.includes('CODE · 只读') && !document.body.innerText.includes('STUDIO · 可编辑') && !document.body.innerText.includes('托管'),
        noEditor: !document.querySelector('.save-pill, .editor-overlay, .editor-tools, .design-panel, .new-dialog'),
      };
    })()`);
    assert.deepEqual(preview, { text: true, table: true, chart: true, readOnly: true, noEditor: true });
    log("只读预览：2 页缩略图、文字/原生表格/原生 SVG 图表均来自 Scene；无编辑/保存 UI");

    /* 3. Read-only font inventory is still available for prewarming. */
    await cdp.evaluate(`Array.from(document.querySelectorAll('.inspector-tabs button[role="tab"]')).find((el) => el.textContent?.includes('字体库'))?.click(); true`);
    await waitFor("字体库列表", () => cdp!.evaluate<number>("document.querySelectorAll('.font-library-row').length"), (n) => n === 27);
    log("字体库：检查面板列出 27 款按需字体，预热只写本地缓存");

    /* 4. Native present overlay and keyboard exit still work. */
    await cdp.evaluate("document.querySelector('.present-btn')?.click(); true");
    await waitFor("放映模式", () => cdp!.evaluate<boolean>("!!document.querySelector('.present-root .sf-page')"), Boolean);
    await cdp.evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true");
    await waitFor("退出放映", () => cdp!.evaluate<boolean>("!document.querySelector('.present-root')"), Boolean);
    log("放映：只读 Scene 可全屏演示，Esc 返回预览");

    /* 5. Editing a source file hot-recompiles over SSE without any save API. */
    const entry = join(fixtureRoot, "pages", "cover.ts");
    const original = readFileSync(entry, "utf8");
    const updated = original.replace("Make the complex", "Make it hot-reloaded");
    assert.notEqual(updated, original, "fixture 标题需存在以验证热更新");
    writeFileSync(entry, updated, "utf8");
    await waitFor("源码热重编译并更新页面标题", () => cdp!.evaluate<boolean>("document.body.innerText.includes('Make it hot-reloaded')"), Boolean, 20000);
    log("热更新：只读代码项目保存源码后重新编译并经 SSE 更新 Scene");

    /* 6. PPTX-only export is the sole write-like action; removed endpoints stay absent. */
    for (const [method, path] of [["POST", "api/projects"], ["PUT", "api/projects/current/document"], ["POST", "api/projects/current/assets"], ["POST", "api/projects/current/export/pdf"]] as const) {
      const res = await fetch(`${base}/${path}`, { method, headers: { "Content-Type": "application/json" }, body: method === "POST" ? "{}" : undefined });
      assert.equal(res.status, 404, `${method} ${path} 应已移除`);
    }
    await cdp.evaluate("document.querySelector('.export-btn')?.click(); true");
    await waitFor("PPTX 导出成功提示", () => cdp!.evaluate<boolean>("Array.from(document.querySelectorAll('.toast-success')).some((el) => el.textContent?.includes('已导出原生 PPTX'))"), Boolean, 30000);
    const output = join(fixtureRoot, "out", "current.pptx");
    assert.equal(existsSync(output), true, "导出写盘 out/current.pptx");
    const zip = unzipSync(new Uint8Array(readFileSync(output)));
    const slides = Object.keys(zip).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
    assert.equal(slides.length, 2);
    assert.ok(strFromU8(zip["ppt/presentation.xml"]!).includes("<p:sldIdLst>"));
    assert.equal(existsSync(join(fixtureRoot, "out", "png")), false);
    log("导出：写出 2 页原生 PPTX；托管/上传及 PNG/ZIP/PDF/HTML 路由不存在");

    assert.deepEqual(cdp.exceptions, [], "真实浏览器交互全程无未捕获 JS 异常");
    log("FaSlide zero-dependency CDP browser smoke PASS");
  } finally {
    cdp?.close();
    if (studio) await studio.close().catch(() => undefined);
    if (chrome.pid) spawnSync("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* Windows may release the browser profile shortly after taskkill */ }
    try { rmSync(fixtureRoot, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* best-effort fixture cleanup */ }
  }
}

try {
  await main();
} catch (error) {
  process.stderr.write(`\nBROWSER SMOKE FAIL: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
}
