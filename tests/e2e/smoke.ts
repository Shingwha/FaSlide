/**
 * Zero-third-party real-Chrome smoke: launches local Chrome, drives it over the built-in
 * WebSocket/CDP APIs and verifies Home preview, native rendering, basic managed editing
 * (select + arrow-key nudge + autosave) and PPTX-only export.
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { unzipSync, strFromU8 } from "@faslide/core/zip";
import { startStudioServer, type StudioServer } from "@faslide/studio-server";
import { Cdp, pickPort, sleep, waitFor } from "./cdp";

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
  cpSync(join(repoRoot, "tests", "fixtures", "projects", "signal-review"), fixtureRoot, { recursive: true });
  const chrome = spawn(chromePath, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
    "--window-size=1440,900", `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: "ignore" });
  let studio: StudioServer | undefined;
  let cdp: Cdp | undefined;
  let projectId: string | undefined;
  try {
    studio = await startStudioServer({ port: 0, projectDir: fixtureRoot });
    const base = studio.url.replace(/\/$/, "");
    const created = await fetch(`${base}/api/projects`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "Smoke Managed", theme: "signal" }) });
    assert.equal(created.status, 201);
    const createdBody = (await created.json()) as any;
    projectId = createdBody.projectId;
    assert.ok(projectId?.startsWith("projects/"));
    if (projectId!.startsWith("projects/")) projectId = projectId!.slice("projects/".length).replace(/^/, "projects/");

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

    /* 1. Home gallery + native Scene covers */
    await go("/");
    await waitFor("Home 项目卡片与原生封面", () => cdp!.evaluate<number>("document.querySelectorAll('.project-card .sf-page').length"), (n) => n >= 2);
    const titles = await cdp.evaluate<string[]>("Array.from(document.querySelectorAll('.project-card-info h3')).map((el) => el.textContent ?? '')");
    assert.ok(titles.some((title) => title.includes("远川科技")) && titles.some((title) => title.includes("Smoke Managed")));
    log(`Home：${titles.length} 个项目卡片（外部只读项目 + 托管项目）由真实 Scene 渲染，无 Playwright/React 测试驱动依赖`);

    /* 2. Read-only Signal preview: native table/chart DOM + 6 pages */
    await go("/project?id=current&page=0");
    await waitFor("Signal 预览", () => cdp!.evaluate<number>("document.querySelectorAll('.story-item').length"), (n) => n === 6);
    const preview = await cdp.evaluate<{ text: boolean; table: boolean; chart: boolean; readOnly: boolean }>(`(() => {
      const stage = document.querySelector('.stage-viewport');
      return {
        text: !!stage?.querySelector('.sf-node[data-node-id="cover-title"] .sf-text'),
        table: !!document.querySelector('.story-thumb .sf-node[data-node-id="mix-table"] .sf-table-cell'),
        chart: !!document.querySelector('.story-thumb .sf-node[data-node-id="mix-pie"] svg'),
        readOnly: document.body.innerText.includes('CODE · 只读'),
      };
    })()`);
    assert.deepEqual(preview, { text: true, table: true, chart: true, readOnly: true });
    log("只读预览：Signal 6 页缩略图，文字/原生表格/原生 SVG 图表均由 Scene 投影");

    /* 3. Managed basic editing: select a Shape, arrow-key nudge, autosave + compile */
    const docUrl = `/api/projects/${encodeURIComponent(projectId!.replace(/\/$/, ""))}`;
    const before = await (await fetch(`${base}${docUrl}`)).json() as any;
    const beforeX = before.document.sections[0].slides[0].nodes.find((n: any) => n.id === "cover-title").frame.x as number;
    await go(`/project?id=${encodeURIComponent(projectId!.replace(/^projects\//, "projects/"))}&page=0`);
    await waitFor("托管项目可编辑模式", () => cdp!.evaluate<boolean>("document.body.innerText.includes('STUDIO · 可编辑') && !!document.querySelector('.stage-viewport .sf-node[data-node-id=\"cover-title\"]')"), Boolean);
    await cdp.evaluate(`(() => {
      const node = document.querySelector('.stage-viewport .sf-node[data-node-id="cover-title"]');
      node?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    })()`);
    await waitFor("选中元素", () => cdp!.evaluate<boolean>("!!document.querySelector('.editor-overlay')"), Boolean);
    await cdp.evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); true");
    const saved = await waitFor("方向键微调自动保存并重编译", async () => {
      const p = await (await fetch(`${base}${docUrl}`)).json() as any;
      const node = p.document?.sections?.[0]?.slides?.[0]?.nodes?.find((n: any) => n.id === "cover-title");
      return { x: node?.frame?.x, ok: p.ok, saved: await cdp!.evaluate<boolean>("!!document.querySelector('.save-pill.saved')") };
    }, (v) => v.x === beforeX + 1 && v.ok && v.saved);
    assert.equal(saved.x, beforeX + 1);
    log(`托管编辑：舞台点选 cover-title → ArrowRight 微调 x ${beforeX}→${saved.x} → 自动保存并重编译`);

    /* 4. Only PPTX export remains; remove old buttons/routes from UI/API */
    const removed = await cdp.evaluate<{ png: boolean; bundle: boolean; pdf: boolean; html: boolean }>(`({
      png: !!document.querySelector('.png-export-btn'), bundle: !!document.querySelector('.bundle-export-btn'),
      pdf: !!document.querySelector('.pdf-export-btn'), html: !!document.querySelector('.html-export-btn'),
    })`);
    assert.deepEqual(removed, { png: false, bundle: false, pdf: false, html: false });
    for (const endpoint of ["export/pngs", "export/bundle", "export/pdf", "export/html"]) {
      const res = await fetch(`${base}${docUrl}/${endpoint}`, { method: "POST" });
      assert.equal(res.status, 404, `${endpoint} 应已移除`);
    }
    await cdp.evaluate("document.querySelector('.export-btn')?.click(); true");
    await waitFor("PPTX 导出成功提示", () => cdp!.evaluate<boolean>("Array.from(document.querySelectorAll('.toast-success')).some((el) => el.textContent?.includes('已导出原生 PPTX'))"), Boolean, 30000);
    const output = join(repoRoot, "projects", projectId!.slice("projects/".length), "out", "smoke-managed.pptx");
    assert.equal(existsSync(output), true, "导出写盘 out/smoke-managed.pptx");
    const zip = unzipSync(new Uint8Array(readFileSync(output)));
    const slides = Object.keys(zip).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
    assert.equal(slides.length, 2);
    assert.ok(strFromU8(zip["ppt/presentation.xml"]!).includes("<p:sldIdLst>"));
    assert.equal(existsSync(join(repoRoot, "projects", projectId!.slice("projects/".length), "out", "png")), false);
    log(`导出：唯一导出按钮写出 ${slides.length} 页原生 PPTX（ZIP/OOXML 可解），PNG/ZIP/PDF/HTML 按钮与 API 均已移除`);

    /* 5. Restored insert pickers: 81 preset shapes + Lucide-only 394 icons insert native editable Shapes */
    const getProject = async () => (await (await fetch(`${base}${docUrl}`)).json()) as any;
    const beforeInsert = await getProject();
    const slideNodesBefore = beforeInsert.document.sections[0].slides[0].nodes.length as number;
    await cdp.evaluate("document.querySelector('.editor-tools button[title=\"插入预置形状\"]')?.click(); true");
    await waitFor("预置形状选择器", () => cdp!.evaluate<number>("document.querySelectorAll('.insert-picker-item').length"), (n) => n === 81);
    await cdp.evaluate("document.querySelector('[data-insert-name=\"triangle\"]')?.click(); true");
    await waitFor("插入预置形状 triangle", async () => {
      const p = await getProject();
      const nodes = p.document?.sections?.[0]?.slides?.[0]?.nodes ?? [];
      const last = nodes[nodes.length - 1];
      return nodes.length === slideNodesBefore + 1 && last?.name === "预置形状 · triangle" && last?.geometry?.kind === "path" && last?.geometry?.viewBox?.width === 100 && p.ok && p.scene?.pages?.[0]?.nodes?.some((n: any) => n.id === last.id);
    }, Boolean, 15000);
    await cdp.evaluate("document.querySelector('.editor-tools button[title=\"插入矢量图标\"]')?.click(); true");
    await waitFor("Lucide 图标选择器动态加载", () => cdp!.evaluate<number>("document.querySelectorAll('.insert-picker-item').length"), (n) => n === 394);
    await cdp.evaluate(`(() => {
      const input = document.querySelector('.insert-picker-search input');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, 'rocket');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await waitFor("Lucide 搜索 rocket", () => cdp!.evaluate<string[]>("Array.from(document.querySelectorAll('.insert-picker-item')).map((el) => el.getAttribute('data-insert-name'))"), (names) => names.length === 1 && names[0] === "rocket");
    await cdp.evaluate("document.querySelector('[data-insert-name=\"rocket\"]')?.click(); true");
    const inserted = await waitFor("插入 Lucide 图标 rocket", async () => {
      const p = await getProject();
      const nodes = p.document?.sections?.[0]?.slides?.[0]?.nodes ?? [];
      const last = nodes[nodes.length - 1];
      return nodes.length === slideNodesBefore + 2 && last?.name === "图标 · rocket" && last?.geometry?.kind === "path" && last?.geometry?.viewBox?.width === 24 && last?.geometry?.viewBox?.height === 24 && last?.fill == null && last?.stroke?.color === "ink.primary" && p.ok && p.scene?.pages?.[0]?.nodes?.some((n: any) => n.id === last.id) ? p : null;
    }, Boolean, 15000) as any;
    assert.equal(inserted.document.sections[0].slides[0].nodes.at(-1).geometry.viewBox.height, 24, "Lucide 图标为 24×24 原生路径");
    await waitFor("图标插入后自动保存", () => cdp!.evaluate<boolean>("!!document.querySelector('.save-pill.saved')"), Boolean);
    log("插入选择器：81 个动态计数预置形状 + 仅 Lucide 的 394 个图标；搜索 rocket 精确命中并插入原生 path Shape（fill 为空、ink.primary 描边），自动保存重编译");

    /* 6. Restored transition dropdown + presentation CSS transition class */
    await cdp.evaluate("Array.from(document.querySelectorAll('.inspector-tabs button[role=\"tab\"]')).find((el) => el.textContent?.includes('设计'))?.click(); true");
    await waitFor("设计面板切换效果下拉", () => cdp!.evaluate<number>("document.querySelectorAll('.design-transition-row select[aria-label=\"页面切换效果\"] option').length"), (n) => n === 7);
    await cdp.evaluate(`(() => {
      const select = document.querySelector('#design-transition-select');
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(select, 'fade');
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    await waitFor("切换效果 fade 自动保存并重编译", async () => {
      const p = await getProject();
      return p.document?.sections?.[0]?.slides?.[0]?.transition === "fade" && p.scene?.pages?.[0]?.transition === "fade" && p.ok && await cdp!.evaluate<boolean>("!!document.querySelector('.save-pill.saved')");
    }, Boolean, 15000);
    await cdp.evaluate("document.querySelector('.present-btn')?.click(); true");
    await waitFor("放映模式与 fade 切换类", () => cdp!.evaluate<boolean>("!!document.querySelector('.present-root .scene-frame.present-transition-fade')"), Boolean);
    await cdp.evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true");
    await waitFor("退出放映", () => cdp!.evaluate<boolean>("!document.querySelector('.present-root')"), Boolean);
    log("页面切换：设计面板 7 个选项（none + 6 种）写入文档并被内核编译到 Scene；放映舞台应用 present-transition-fade");

    /* 7. Multi-select (Shift+click) + group nudge + batch style controls on the hosted slide */
    const browser = cdp!;
    const multiBefore = await getProject();
    const multiNodes = multiBefore.document.sections[0].slides[0].nodes as any[];
    const triangleId = multiNodes[slideNodesBefore]!.id as string;
    const rocketId = multiNodes[multiNodes.length - 1]!.id as string;
    assert.equal(multiNodes[slideNodesBefore]!.name, "预置形状 · triangle");
    assert.equal(multiNodes[multiNodes.length - 1]!.name, "图标 · rocket");
    const beforeMultiFrames = {
      triangle: { ...multiNodes[slideNodesBefore]!.frame },
      rocket: { ...multiNodes[multiNodes.length - 1]!.frame },
    };
    await browser.evaluate(`document.querySelector('.stage-viewport .sf-node[data-node-id="${rocketId}"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })); true`);
    await waitFor("普通点击单选 rocket（8 个缩放手柄）", () => browser.evaluate<boolean>("document.querySelectorAll('.stage-viewport .editor-overlay .editor-handle').length === 8"), Boolean);
    await browser.evaluate(`document.querySelector('.stage-viewport .sf-node[data-node-id="${triangleId}"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true })); true`);
    await waitFor("Shift+点击加入多选", () => browser.evaluate<boolean>("!!document.querySelector('.multi-edit-panel') && document.querySelectorAll('.editor-overlay .editor-handle').length === 0 && document.querySelectorAll('.editor-group-frame').length >= 1"), Boolean);
    const multiUi = await browser.evaluate<{ hint: string; align: number; distributeDisabled: boolean }>("({ hint: document.querySelector('.stage-hint')?.textContent ?? '', align: document.querySelectorAll('.multi-align-actions button').length, distributeDisabled: document.querySelector('.multi-distribute-actions button[data-distribute=\"horizontal\"]')?.disabled ?? false })");
    assert.ok(multiUi.hint.includes("2 个元素"), "多选提示显示 2 个元素");
    assert.equal(multiUi.align, 6);
    assert.equal(multiUi.distributeDisabled, true, "2 个元素时等距分布禁用");
    await browser.evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true })); true");
    const multiMoved = await waitFor<any>("Shift+→ 多选整体移动 10px 并保存", async () => {
      const p = await getProject();
      const nodes = p.document?.sections?.[0]?.slides?.[0]?.nodes ?? [];
      const triangle = nodes.find((n: any) => n.id === triangleId);
      const rocket = nodes.find((n: any) => n.id === rocketId);
      const sceneTriangle = p.scene?.pages?.[0]?.nodes?.find((n: any) => n.id === triangleId);
      const sceneRocket = p.scene?.pages?.[0]?.nodes?.find((n: any) => n.id === rocketId);
      const ok = triangle?.frame?.x === beforeMultiFrames.triangle.x + 10 && rocket?.frame?.x === beforeMultiFrames.rocket.x + 10
        && triangle?.frame?.y === beforeMultiFrames.triangle.y && rocket?.frame?.y === beforeMultiFrames.rocket.y
        && sceneTriangle?.frame?.x === triangle.frame.x && sceneRocket?.frame?.x === rocket.frame.x && p.ok && await browser.evaluate<boolean>("!!document.querySelector('.save-pill.saved')");
      return ok ? p : null;
    }, Boolean, 15000);
    assert.deepEqual(multiMoved.diagnostics.filter((d: any) => d.severity === "error"), []);
    const setSelect = (selector: string, value: string) => browser.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; setter.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await setSelect('.multi-batch-fill select[aria-label="批量设置选中元素不透明度"]', "0.65");
    await waitFor("批量不透明度保存", async () => {
      const p = await getProject();
      const nodes = p.document?.sections?.[0]?.slides?.[0]?.nodes ?? [];
      const triangle = nodes.find((n: any) => n.id === triangleId);
      const rocket = nodes.find((n: any) => n.id === rocketId);
      return triangle?.opacity === 0.65 && rocket?.opacity === 0.65 && p.ok && await browser.evaluate<boolean>("!!document.querySelector('.save-pill.saved')");
    }, Boolean, 15000);
    await setSelect('.multi-batch-fill select[aria-label="批量设置选中 Shape 填充"]', "accent.soft");
    await waitFor("批量填充保存", async () => {
      const p = await getProject();
      const nodes = p.document?.sections?.[0]?.slides?.[0]?.nodes ?? [];
      return nodes.find((n: any) => n.id === triangleId)?.fill?.color === "accent.soft" && nodes.find((n: any) => n.id === rocketId)?.fill?.color === "accent.soft" && p.ok && await browser.evaluate<boolean>("!!document.querySelector('.save-pill.saved')");
    }, Boolean, 15000);
    await setSelect('.multi-batch-fill select[aria-label="批量设置选中 Shape 描边"]', "accent.base|2");
    await setSelect('.multi-batch-fill select[aria-label="批量设置选中 Shape 阴影"]', "soft");
    const batchStyled = await waitFor<any>("批量描边+阴影保存并重编译", async () => {
      const p = await getProject();
      const nodes = p.document?.sections?.[0]?.slides?.[0]?.nodes ?? [];
      const triangle = nodes.find((n: any) => n.id === triangleId);
      const rocket = nodes.find((n: any) => n.id === rocketId);
      const ok = triangle?.stroke?.color === "accent.base" && triangle?.stroke?.width === 2 && rocket?.stroke?.color === "accent.base" && rocket?.stroke?.width === 2 && triangle?.shadow === "soft" && rocket?.shadow === "soft" && p.ok && await browser.evaluate<boolean>("!!document.querySelector('.save-pill.saved')");
      return ok ? p : null;
    }, Boolean, 15000);
    const softShadow = batchStyled.document.theme.shadows.soft;
    const resolvedSoftColor = String(softShadow.color).startsWith("#") ? String(softShadow.color) : String((softShadow.color as string).split(".").reduce((cursor: any, key: string) => cursor?.[key], batchStyled.document.theme.colors[batchStyled.scene.pages[0].colorScheme ?? batchStyled.document.theme.defaultScheme]));
    assert.equal(batchStyled.scene.pages[0].nodes.find((n: any) => n.id === triangleId)?.shadow?.color?.toLowerCase(), resolvedSoftColor.toLowerCase(), "Scene 阴影按主题 token 解析为十六进制颜色");
    await browser.evaluate(`document.querySelector('.stage-viewport .sf-node[data-node-id="${rocketId}"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })); true`);
    await waitFor("普通点击恢复单选 8 手柄并关闭多选面板", () => browser.evaluate<boolean>("!document.querySelector('.multi-edit-panel') && document.querySelectorAll('.stage-viewport .editor-overlay .editor-handle').length === 8 && document.querySelectorAll('.editor-group-frame').length === 0"), Boolean);
    log("多选：真实 click/Shift+click 选中预置形状与 Lucide 图标 → 8 手柄隐藏/分组虚线框/多选面板 6 对齐 + 2 元素时分布禁用 → Shift+→ 整体 +10px 并保存 → 批量不透明度 65%、填充 accent.soft、描边 accent.base 2px、阴影 soft 全部写入文档并重编译，普通点击恢复单选");

    /* 8. New native chart types: ChartEditDialog opens without runtime errors, untouched apply is lossless, edits & validation work */
    const chartBefore = await getProject();
    const chartDoc = structuredClone(chartBefore.document) as any;
    const chartSpecs: Record<string, { id: string; name: string; frame: { x: number; y: number; width: number; height: number }; spec: any }> = {
      "chart-scatter": { id: "chart-scatter", name: "散点图", frame: { x: 40, y: 30, width: 560, height: 300 }, spec: { type: "scatter", title: "价格与销量", categories: ["P1", "P2", "P3", "P4"], series: [{ name: "Alpha", values: [20, 35, 28, 42], xValues: [1, 2, 3, 4] }, { name: "Beta", values: [12, 18, 25, 30], xValues: [1.5, 2.5, 3.5, 4.5], color: "ink.muted" }], showLegend: true, legendPosition: "bottom", showDataLabels: true, yAxis: { title: "销量", min: 0, max: 50, numberFormat: "number" } } },
      "chart-bubble": { id: "chart-bubble", name: "气泡图", frame: { x: 640, y: 30, width: 560, height: 300 }, spec: { type: "bubble", title: "市场规模", categories: ["A", "B", "C", "D"], series: [{ name: "Segment A", values: [10, 24, 18, 32], xValues: [1, 2, 3, 4], sizeValues: [10, 25, 40, 100] }, { name: "Segment B", values: [15, 20, 26, 22], xValues: [1.5, 2.5, 3.5, 4.5], sizeValues: [20, 50, 5, 80], color: "accent.soft" }], showLegend: false, yAxis: { title: "增长", numberFormat: "percent" } } },
      "chart-radar": { id: "chart-radar", name: "雷达图", frame: { x: 40, y: 370, width: 560, height: 300 }, spec: { type: "radar", title: "团队能力", categories: ["速度", "质量", "成本", "服务", "交付"], series: [{ name: "Team A", values: [4, 3, 5, 2, 4] }, { name: "Team B", values: [3, 4, 3, 5, 3], color: "ink.muted" }], showLegend: true, legendPosition: "bottom", showDataLabels: false, radarStyle: "filled", yAxis: { min: 0, max: 5, numberFormat: "number" } } },
      "chart-candlestick": { id: "chart-candlestick", name: "股价图", frame: { x: 640, y: 370, width: 560, height: 300 }, spec: { type: "candlestick", title: "ACME 股价", categories: ["D1", "D2", "D3", "D4"], series: [{ name: "ACME", values: [104, 106, 103, 110], openValues: [100, 104, 107, 103], highValues: [108, 109, 108, 112], lowValues: [98, 101, 101, 102] }, { name: "Beta", values: [104, 106, 103, 110], openValues: [100, 104, 102, 105], highValues: [108, 109, 108, 112], lowValues: [98, 101, 101, 102], color: "accent.base" }], showLegend: true, legendPosition: "bottom", showDataLabels: false, yAxis: { numberFormat: "integer" } } },
    };
    const chartSection = chartDoc.sections[chartDoc.sections.length - 1];
    chartSection.slides.push({ id: "smoke-charts", name: "扩展图表", colorScheme: chartDoc.theme.defaultScheme, nodes: Object.values(chartSpecs).map((chart) => ({ kind: "chart", ...chart })) });
    const seededChartRes = await fetch(`${base}${docUrl}/document`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doc: chartDoc, baseHash: chartBefore.documentHash }) });
    const seededChartBody = (await seededChartRes.json()) as any;
    assert.equal(seededChartRes.status, 200, `fixture 追加扩展图表页保存：${JSON.stringify(seededChartBody?.error ?? seededChartBody).slice(0, 300)}`);
    assert.equal(seededChartBody.ok, true);
    assert.deepEqual(seededChartBody.diagnostics.filter((d: any) => d.severity === "error"), []);
    await go(`/project?id=${encodeURIComponent(projectId!)}&page=2`);
    await waitFor("扩展图表页原生 Scene SVG 渲染", () => browser.evaluate<boolean>("['chart-scatter','chart-bubble','chart-radar','chart-candlestick'].every((id) => !!document.querySelector('.stage-viewport .sf-node[data-node-id=\"' + id + '\"] svg')) && !!document.querySelector('.save-pill.saved')"), Boolean, 20000);
    const flattenChartSpec = (doc: any, id: string) => doc.sections.flatMap((section: any) => section.slides).flatMap((slide: any) => slide.nodes).find((node: any) => node.id === id)?.spec;
    const openChartDialog = async (id: string) => {
      await browser.evaluate(`document.querySelector('.stage-viewport .sf-node[data-node-id="${id}"]')?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); true`);
      await waitFor(`打开图表编辑器 ${id}`, () => browser.evaluate<boolean>("!!document.querySelector('.chart-edit-dialog')"), Boolean, 8000);
    };
    const dialogGone = () => waitFor("图表编辑器关闭并保存", async () => (await browser.evaluate<boolean>("!document.querySelector('.chart-edit-dialog')")) && await browser.evaluate<boolean>("!!document.querySelector('.save-pill.saved')"), Boolean, 15000);
    const chartInputs = (selector: string) => browser.evaluate<string[]>(`Array.from(document.querySelectorAll(${JSON.stringify(selector)})).map((el) => el.value)`);
    for (const [id, expected] of Object.entries(chartSpecs)) {
      await openChartDialog(id);
      const view = await browser.evaluate<{ type: string; radar: string | null }>("({ type: document.querySelector('.chart-edit-dialog select[aria-label=\"图表类型\"]')?.value ?? '', radar: document.querySelector('.chart-edit-dialog select[aria-label=\"雷达图样式\"]')?.value ?? null })");
      assert.equal(view.type, expected.spec.type, `${id} 打开类型正确`);
      if (expected.spec.type === "scatter") {
        assert.deepEqual(await chartInputs(".chart-edit-dialog .chart-xvalues-input"), ["1, 2, 3, 4", "1.5, 2.5, 3.5, 4.5"]);
        assert.deepEqual(await chartInputs(".chart-edit-dialog .chart-sizevalues-input"), []);
      } else if (expected.spec.type === "bubble") {
        assert.deepEqual(await chartInputs(".chart-edit-dialog .chart-xvalues-input"), ["1, 2, 3, 4", "1.5, 2.5, 3.5, 4.5"]);
        assert.deepEqual(await chartInputs(".chart-edit-dialog .chart-sizevalues-input"), ["10, 25, 40, 100", "20, 50, 5, 80"]);
      } else if (expected.spec.type === "radar") {
        assert.equal(view.radar, "filled");
        assert.deepEqual(await chartInputs(".chart-edit-dialog .chart-xvalues-input"), []);
      } else {
        assert.deepEqual(await chartInputs(".chart-edit-dialog .chart-open-input"), ["100, 104, 107, 103", "100, 104, 102, 105"], "OHLC 多系列开盘价完整回显");
        assert.deepEqual(await chartInputs(".chart-edit-dialog .chart-high-input"), ["108, 109, 108, 112", "108, 109, 108, 112"]);
        assert.deepEqual(await chartInputs(".chart-edit-dialog .chart-low-input"), ["98, 101, 101, 102", "98, 101, 101, 102"]);
      }
      await browser.evaluate("document.querySelector('.chart-edit-dialog .chart-apply-btn')?.click(); true");
      await dialogGone();
      const applied = await getProject();
      assert.equal(applied.ok, true);
      assert.deepEqual(flattenChartSpec(applied.document, id), expected.spec, `${id} 未修改直接应用应无损保留全部既有字段`);
      assert.ok(applied.scene.pages[2].nodes.some((n: any) => n.id === id && n.kind === "chart" && n.chart.type === expected.spec.type), `${id} 应用后 Scene 重新编译`);
    }
    await openChartDialog("chart-scatter");
    await browser.evaluate(`(() => { const el = document.querySelector('.chart-edit-dialog input[aria-label="系列 1 X 数值"]'); const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(el, '1, 2.5, 3, 4'); el.dispatchEvent(new Event('input', { bubbles: true })); return el.value; })()`);
    await browser.evaluate("document.querySelector('.chart-edit-dialog .chart-apply-btn')?.click(); true");
    await dialogGone();
    const scatterEdited = await waitFor<any>("散点图 X 通道编辑保存并重编译", async () => {
      const p = await getProject();
      const spec = flattenChartSpec(p.document, "chart-scatter");
      const sceneNode = p.scene?.pages?.[2]?.nodes?.find((n: any) => n.id === "chart-scatter");
      const ok = JSON.stringify(spec?.series?.[0]?.xValues) === JSON.stringify([1, 2.5, 3, 4]) && JSON.stringify(spec?.series?.[0]?.values) === JSON.stringify([20, 35, 28, 42]) && spec?.series?.[1]?.color === "ink.muted" && spec?.yAxis?.title === "销量" && p.ok && sceneNode?.chart?.type === "scatter";
      return ok ? { p, spec } : null;
    }, Boolean, 15000);
    assert.equal(scatterEdited.spec.yAxis.max, 50);
    assert.deepEqual(scatterEdited.spec.series[1].xValues, [1.5, 2.5, 3.5, 4.5]);
    // Invalid bubble size is rejected in the dialog without writing the document or throwing.
    const beforeInvalidBubble = flattenChartSpec((await getProject()).document, "chart-bubble");
    await openChartDialog("chart-bubble");
    await browser.evaluate(`(() => { const el = document.querySelector('.chart-edit-dialog input[aria-label="系列 1 气泡大小"]'); const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(el, '10, -2, 40, 100'); el.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.chart-edit-dialog .chart-apply-btn')?.click(); return true; })()`);
    const bubbleError = await waitFor("气泡大小负数校验", () => browser.evaluate<string>("document.querySelector('.chart-edit-dialog .new-error')?.textContent ?? ''"), (text) => text.includes("气泡大小不能为负数"), 6000);
    assert.ok(bubbleError.includes("系列「Segment A」"));
    assert.equal(await browser.evaluate<boolean>("!!document.querySelector('.chart-edit-dialog')"), true, "校验失败时对话框保持打开");
    await browser.evaluate("document.querySelector('.chart-edit-dialog .new-dialog-actions .btn-secondary')?.click(); true");
    await dialogGone();
    assert.deepEqual(flattenChartSpec((await getProject()).document, "chart-bubble"), beforeInvalidBubble, "取消非法编辑不改写气泡图 spec");
    await openChartDialog("chart-radar");
    await browser.evaluate(`(() => { const el = document.querySelector('.chart-edit-dialog select[aria-label="雷达图样式"]'); const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; setter.call(el, 'standard'); el.dispatchEvent(new Event('change', { bubbles: true })); return el.value; })()`);
    await browser.evaluate("document.querySelector('.chart-edit-dialog .chart-apply-btn')?.click(); true");
    await dialogGone();
    const radarEdited = await waitFor<any>("雷达图样式编辑保存", async () => {
      const p = await getProject();
      const spec = flattenChartSpec(p.document, "chart-radar");
      return spec?.radarStyle === "standard" && p.ok ? { p, spec } : null;
    }, Boolean, 15000);
    assert.deepEqual(radarEdited.spec.series, chartSpecs["chart-radar"]!.spec.series, "修改雷达样式不改写系列原始通道");
    assert.deepEqual(radarEdited.p.diagnostics.filter((d: any) => d.severity === "error"), []);
    log("扩展图表：真实双击 scatter / bubble / radar / OHLC 双系列股价图 → 编辑器显示对应 X/气泡大小/高低开盘通道与雷达样式；四类未修改应用 spec 深度逐一相等且 Scene 重编译；散点 X 通道 1,2,3,4→1,2.5,3,4 保存且 Y/轴/第二系列保留；气泡负数显示「气泡大小不能为负数」并保持对话框、取消不改写；雷达 filled→standard 保存");
    assert.deepEqual(cdp.exceptions, [], "真实浏览器交互全程无未捕获 JS 异常");

    log("FaSlide zero-dependency CDP browser smoke PASS");
  } finally {
    cdp?.close();
    if (studio) await studio.close().catch(() => undefined);
    if (chrome.pid) {
      spawnSync("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
    }
    if (projectId) rmSync(join(repoRoot, projectId), { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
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
