import { useCallback, useEffect, useRef, useState } from "react";
import type { Diagnostic } from "@faslide/core";
import { SceneRenderer } from "@faslide/scene-web";
import { exportProject, fetchFontLibrary, fetchProject, projectEventsUrl, projectUrl, recompileProject, triggerDownload } from "./api";
import type { FontLibraryEntryView, StudioPayload } from "./types";
import { Icon } from "./icons";
import { SceneFrame } from "./SceneFrame";
import { FontLibraryPanel } from "./FontLibraryPanel";
import { PresentationMotionController } from "./motion-preview";

interface ProjectViewProps {
  id: string;
  initialPage?: number;
  initialPresent?: boolean;
  navigate: (url: string, replace?: boolean) => void;
}

type Connection = "connecting" | "online" | "reconnecting";
type InspectorTab = "issues" | "fonts";
interface ExportState {
  status: "idle" | "running" | "done" | "error";
  message?: string;
  name?: string;
  bytes?: number;
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const formatBytes = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function IssueList({ payload, onFocus }: { payload: StudioPayload; onFocus: (diagnostic: Diagnostic) => void }) {
  const errors = payload.diagnostics.filter((d) => d.severity === "error");
  const warnings = payload.diagnostics.filter((d) => d.severity === "warning");
  const infos = payload.diagnostics.filter((d) => d.severity !== "error" && d.severity !== "warning");
  const pageName = (pageId?: string) => {
    const index = payload.scene?.pages.findIndex((p) => p.id === pageId) ?? -1;
    return index >= 0 ? `第 ${index + 1} 页` : pageId ?? "全稿";
  };
  if (!payload.diagnostics.length) {
    return (
      <div className="issues-empty">
        <div className="success-seal"><Icon name="check" size={22} /></div>
        <h3>全稿预检通过</h3>
        <p>当前代码项目已编译成 Scene，没有错误、警告或提示。</p>
        <div className="issues-empty-facts">
          <div><span>Scene 版本</span><strong>r{payload.revision}</strong></div>
          <div><span>检查对象</span><strong>{payload.scene?.pages.length ?? 0} 页</strong></div>
          <div><span>错误 / 警告</span><strong>0 / 0</strong></div>
        </div>
      </div>
    );
  }
  const renderGroup = (label: string, items: Diagnostic[], severityClass: string) => {
    if (!items.length) return null;
    return (
      <div className={`issue-group ${severityClass}`}>
        <div className="issue-group-head"><span className="issue-group-dot" /><span>{label}</span><span className="issue-group-count">{items.length}</span></div>
        {items.map((item, i) => (
          <button type="button" className="issue-item" key={`${item.code}-${i}`} onClick={() => onFocus(item)} title="点击定位到对应页面">
            <div className="issue-item-top"><code>{item.code}</code><span className="issue-where">{pageName(item.pageId)}{item.nodeId ? ` · ${item.nodeId}` : ""}</span></div>
            <p>{item.message}</p>
          </button>
        ))}
      </div>
    );
  };
  return (
    <div className="issues-list">
      {payload.ok ? null : <div className="issues-error-note"><Icon name="alert" size={15} /><span>最近一次编译失败。舞台保留上一次成功的 Scene；修复源码并保存后会自动恢复。</span></div>}
      {renderGroup("错误", errors, "error")}
      {renderGroup("警告", warnings, "warning")}
      {renderGroup("提示", infos, "info")}
    </div>
  );
}

export function ProjectView({ id, initialPage = 0, initialPresent = false, navigate }: ProjectViewProps) {
  const [payload, setPayload] = useState<StudioPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [stageRenderer, setStageRenderer] = useState<SceneRenderer | null>(null);
  const [thumbRenderer, setThumbRenderer] = useState<SceneRenderer | null>(null);
  const stageRef = useRef<SceneRenderer | null>(null);
  const thumbRef = useRef<SceneRenderer | null>(null);
  const [revision, setRevision] = useState(0);
  const [pageIndex, setPageIndex] = useState(Math.max(0, initialPage));
  const [present, setPresent] = useState(initialPresent);
  const [presentNotesOpen, setPresentNotesOpen] = useState(false);
  const [pendingMotions, setPendingMotions] = useState(0);
  const presentRootRef = useRef<HTMLDivElement>(null);
  const motionControllerRef = useRef<PresentationMotionController | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("issues");
  const [railOpen, setRailOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [exportState, setExportState] = useState<ExportState>({ status: "idle" });
  const [flash, setFlash] = useState(false);
  const [recompiling, setRecompiling] = useState(false);
  const [fonts, setFonts] = useState<FontLibraryEntryView[]>([]);
  const [fontError, setFontError] = useState<string | null>(null);
  const firstPayload = useRef(true);
  const lastRevision = useRef(0);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyPayload = useCallback((data: StudioPayload) => {
    if (data.scene) {
      if (!stageRef.current) {
        const stage = new SceneRenderer(data.scene, data.resources);
        const thumbs = new SceneRenderer(data.scene, data.resources);
        stageRef.current = stage;
        thumbRef.current = thumbs;
        setStageRenderer(stage);
        setThumbRenderer(thumbs);
      } else {
        stageRef.current.update(data.scene, data.resources);
        thumbRef.current?.update(data.scene, data.resources);
      }
      setRevision((v) => v + 1);
      setPageIndex((current) => Math.max(0, Math.min(current, data.scene!.pages.length - 1)));
    }
    setPayload(data);
    if (!firstPayload.current && data.revision > lastRevision.current) {
      setFlash(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(false), 1900);
    }
    firstPayload.current = false;
    lastRevision.current = data.revision;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setConnection("connecting");
    fetchProject(id)
      .then((data) => {
        if (!cancelled) applyPayload(data);
      })
      .catch((error: Error) => {
        if (!cancelled) setLoadError(error.message);
      });
    const source = new EventSource(projectEventsUrl(id));
    source.onopen = () => {
      if (!cancelled) setConnection("online");
    };
    source.onerror = () => {
      if (!cancelled) setConnection("reconnecting");
    };
    source.addEventListener("project", (event) => {
      if (cancelled) return;
      try {
        applyPayload(JSON.parse((event as MessageEvent<string>).data) as StudioPayload);
        setConnection("online");
      } catch {
        /* ignore malformed frame; EventSource will stay connected */
      }
    });
    return () => {
      cancelled = true;
      source.close();
      if (flashTimer.current) clearTimeout(flashTimer.current);
      if (exportTimer.current) clearTimeout(exportTimer.current);
    };
  }, [id, applyPayload]);

  useEffect(() => {
    let alive = true;
    fetchFontLibrary()
      .then((res) => { if (alive) setFonts(res.fonts); })
      .catch((error: Error) => { if (alive) setFontError(`字体库加载失败：${error.message}`); });
    return () => { alive = false; };
  }, []);

  const scene = payload?.scene ?? null;
  const pages = scene?.pages ?? [];
  const safePageIndex = pages.length ? Math.max(0, Math.min(pageIndex, pages.length - 1)) : 0;
  const currentPage = pages[safePageIndex] ?? null;
  const errors = payload?.diagnostics.filter((d) => d.severity === "error") ?? [];
  const warnings = payload?.diagnostics.filter((d) => d.severity === "warning") ?? [];
  const pageIssues = (() => {
    const map = new Map<string, { errors: number; warnings: number }>();
    for (const d of payload?.diagnostics ?? []) {
      if (!d.pageId) continue;
      const entry = map.get(d.pageId) ?? { errors: 0, warnings: 0 };
      if (d.severity === "error") entry.errors += 1;
      else if (d.severity === "warning") entry.warnings += 1;
      map.set(d.pageId, entry);
    }
    return map;
  })();

  const goPage = useCallback(
    (next: number) => {
      if (!pages.length) return;
      const clamped = Math.max(0, Math.min(next, pages.length - 1));
      setPageIndex(clamped);
      window.history.replaceState(null, "", projectUrl(id, clamped, present));
      if (!present) {
        const active = window.document.querySelector<HTMLElement>(`[data-story-page="${clamped}"]`);
        active?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      }
    },
    [id, pages.length, present],
  );

  const advancePresentation = useCallback(() => {
    if (motionControllerRef.current?.next()) return;
    goPage(safePageIndex + 1);
  }, [goPage, safePageIndex]);

  useEffect(() => {
    if (!present || !currentPage || !scene || !presentRootRef.current) {
      setPendingMotions(0);
      return;
    }
    const controller = new PresentationMotionController({
      animations: currentPage.motion?.animations ?? [],
      sceneWidth: scene.size.width,
      sceneHeight: scene.size.height,
      root: presentRootRef.current,
      onPendingChange: setPendingMotions,
    });
    motionControllerRef.current = controller;
    controller.start();
    return () => {
      controller.dispose();
      if (motionControllerRef.current === controller) motionControllerRef.current = null;
      setPendingMotions(0);
    };
  }, [present, currentPage?.id, revision, scene?.size.width, scene?.size.height]);

  const enterPresent = useCallback(() => {
    setPresent(true);
    window.history.replaceState(null, "", projectUrl(id, safePageIndex, true));
  }, [id, safePageIndex]);

  const exitPresent = useCallback(() => {
    setPresent(false);
    window.history.replaceState(null, "", projectUrl(id, safePageIndex, false));
  }, [id, safePageIndex]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (present) {
        if (event.key === "Escape") {
          event.preventDefault();
          exitPresent();
        } else if (event.key === "n" || event.key === "N") {
          event.preventDefault();
          setPresentNotesOpen((open) => !open);
        } else if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(event.key)) {
          event.preventDefault();
          advancePresentation();
        } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)) {
          event.preventDefault();
          goPage(safePageIndex - 1);
        } else if (event.key === "Home") {
          event.preventDefault();
          goPage(0);
        } else if (event.key === "End") {
          event.preventDefault();
          goPage(pages.length - 1);
        }
      } else if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        goPage(safePageIndex + 1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        goPage(safePageIndex - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [present, safePageIndex, pages.length, goPage, advancePresentation, exitPresent]);

  const onRecompile = async () => {
    if (recompiling) return;
    setRecompiling(true);
    try {
      const data = await recompileProject(id);
      applyPayload(data);
    } catch (error) {
      setExportState({ status: "error", message: `重新编译失败：${(error as Error).message}` });
    } finally {
      setRecompiling(false);
    }
  };

  const onExport = async () => {
    if (exportState.status === "running") return;
    setExportState({ status: "running" });
    try {
      const result = await exportProject(id);
      triggerDownload(result.downloadUrl);
      setExportState({ status: "done", name: result.name, bytes: result.bytes });
      if (exportTimer.current) clearTimeout(exportTimer.current);
      exportTimer.current = setTimeout(() => setExportState({ status: "idle" }), 6000);
    } catch (error) {
      setExportState({ status: "error", message: (error as Error).message });
    }
  };

  const onFontUpdated = (updated: FontLibraryEntryView) => {
    setFonts((list) => list.map((font) => (font.file === updated.file ? { ...font, ...updated } : font)));
  };

  if (!payload && !loadError) {
    return (
      <div className="loading-screen">
        <div className="loading-brand"><span className="brand-mark" aria-hidden="true"><span /></span><span className="brand-word">FaSlide</span></div>
        <div className="loading-card"><span className="spinner" /><div><strong>正在加载代码项目</strong><p>编译源码、加载主题与字体，并建立只读实时预览…</p></div></div>
      </div>
    );
  }

  if (!payload && loadError) {
    return (
      <div className="loading-screen">
        <div className="state-panel state-error compact" role="alert">
          <Icon name="alert" size={20} />
          <div><strong>无法打开项目</strong><p>{loadError}</p></div>
        </div>
        <div className="error-actions"><button className="btn btn-secondary" onClick={() => navigate("/")}>返回 Home</button><button className="btn btn-primary" onClick={() => window.location.reload()}>重试</button></div>
      </div>
    );
  }

  if (!payload) return null;

  if (!currentPage || !stageRenderer || !scene) {
    return (
      <div className="loading-screen">
        <div className="loading-brand"><span className="brand-mark" aria-hidden="true"><span /></span><span className="brand-word">FaSlide</span></div>
        <div className="state-panel state-error compact" role="alert">
          <Icon name="alert" size={20} />
          <div><strong>项目尚未成功编译，无法显示 Scene</strong><p>请先修复以下源码诊断，然后重新编译。当前项目：{payload.project.title}</p></div>
        </div>
        {payload.diagnostics.length > 0 && (
          <div className="blocking-diagnostics">
            {payload.diagnostics.map((d, i) => (
              <div className={`blocking-diag ${d.severity}`} key={`${d.code}-${i}`}><code>{d.code}</code><p>{d.message}</p></div>
            ))}
          </div>
        )}
        <div className="error-actions">
          <button className="btn btn-secondary" onClick={() => navigate("/")}>返回 Home</button>
          <button className="btn btn-primary" onClick={() => { void onRecompile(); }} disabled={recompiling}>{recompiling ? <span className="spinner light" /> : <Icon name="refresh" size={16} />}重新编译</button>
        </div>
      </div>
    );
  }

  if (present) {
    return (
      <div className="present-root" ref={presentRootRef} role="dialog" aria-modal="true" aria-label={`${payload.project.title} 放映`}>
        <div className="present-stage" onClick={() => { if (pendingMotions > 0) advancePresentation(); }}>
          <SceneFrame key={currentPage.id} renderer={stageRenderer} pageId={currentPage.id} sceneWidth={scene.size.width} sceneHeight={scene.size.height} mode="contain" revision={revision} className={`present-transition-${currentPage.transition ?? "none"}`} />
        </div>
        <div className="present-overlay-top">
          <span className="present-brand"><span className="brand-mark tiny" aria-hidden="true"><span /></span>FaSlide</span>
          <div className="present-top-actions">
            <button type="button" className="present-notes-toggle" aria-pressed={presentNotesOpen} onClick={() => setPresentNotesOpen((open) => !open)}><Icon name="file" size={14} />备注 <kbd>N</kbd></button>
            <button type="button" className="present-exit" onClick={exitPresent}><Icon name="collapse" size={15} />退出放映 <kbd>Esc</kbd></button>
          </div>
        </div>
        <div className="present-controls">
          <button type="button" aria-label="上一页" onClick={() => goPage(safePageIndex - 1)} disabled={safePageIndex === 0}><Icon name="chevron-left" size={18} /></button>
          <span className="present-counter"><strong>{pad2(safePageIndex + 1)}</strong><i>/</i>{pad2(pages.length)}</span>
          <button type="button" aria-label="下一页" onClick={advancePresentation} disabled={safePageIndex === pages.length - 1 && pendingMotions === 0}><Icon name="chevron-right" size={18} /></button>
          {pendingMotions > 0 ? <span className="present-motion-pending" role="status">对象动画：还有 {pendingMotions} 步 · 点击画面 / 空格 / → 继续</span> : null}
        </div>
        {presentNotesOpen ? (
          <aside className="present-notes" aria-label="放映演讲者备注">
            <strong>演讲者备注 · {pad2(safePageIndex + 1)} / {pad2(pages.length)}</strong>
            <div>{currentPage.notes?.trim() ? currentPage.notes : "本页没有演讲者备注。"}</div>
          </aside>
        ) : null}
      </div>
    );
  }

  const statusTone = !payload.ok ? "error" : flash ? "fresh" : "ok";
  const statusText = !payload.ok ? "编译失败" : flash ? "已更新" : connection === "online" ? "已同步" : connection === "reconnecting" ? "重连中…" : "连接中…";
  const focusDiagnostic = (diagnostic: Diagnostic) => {
    if (!diagnostic.pageId) return;
    const index = pages.findIndex((p) => p.id === diagnostic.pageId);
    if (index >= 0) goPage(index);
  };

  return (
    <div className="studio-shell">
      <header className="studio-top">
        <div className="studio-top-left">
          <a className="mini-brand" href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }} aria-label="回到 FaSlide Home">
            <span className="brand-mark small" aria-hidden="true"><span /></span>
            <span className="brand-word">FaSlide</span>
          </a>
          <span className="top-slash">/</span>
          <div className="project-crumb">
            <span className="project-crumb-name" title={payload.project.title}>{payload.project.title}</span>
            <span className="mode-badge">CODE · 只读</span>
          </div>
        </div>
        <div className="studio-top-center">
          <div className={`sync-pill ${statusTone}`} aria-live="polite">
            <span className={`sync-dot ${statusTone}`} />
            <span>{statusText}</span>
            {flash && payload.ok ? <span className="sync-rev">r{payload.revision}</span> : null}
            {connection === "reconnecting" && payload.ok ? <span className="sync-rev">SSE</span> : null}
          </div>
        </div>
        <div className="studio-top-actions">
          <button type="button" className={`icon-btn${railOpen ? " is-on" : ""}`} onClick={() => setRailOpen((v) => !v)} aria-label={railOpen ? "隐藏大纲栏" : "显示大纲栏"} title={railOpen ? "隐藏大纲栏" : "显示大纲栏"}><Icon name="panel-left" size={18} /></button>
          <button type="button" className="icon-btn" onClick={() => { void onRecompile(); }} disabled={recompiling} aria-label="重新编译" title="重新编译"><Icon name="refresh" size={17} className={recompiling ? "spin" : ""} /></button>
          <span className="top-action-divider" />
          <button type="button" className="btn btn-secondary btn-sm present-btn" onClick={enterPresent}><Icon name="play" size={14} />放映</button>
          <button type="button" className="btn btn-primary btn-sm export-btn" onClick={() => { void onExport(); }} disabled={exportState.status === "running" || !payload.ok} title={payload.ok ? "导出原生可编辑 PPTX" : "修复编译错误后可导出"}>
            {exportState.status === "running" ? <span className="spinner light small" /> : <Icon name="export" size={15} />}
            {exportState.status === "running" ? "导出中…" : "导出 PPTX"}
          </button>
          <button type="button" className={`icon-btn${inspectorOpen ? " is-on" : ""}`} onClick={() => setInspectorOpen((v) => !v)} aria-label={inspectorOpen ? "隐藏检查面板" : "显示检查面板"} title={inspectorOpen ? "隐藏检查面板" : "显示检查面板"}><Icon name="panel-right" size={18} /></button>
        </div>
      </header>

      <div className="studio-body">
        {railOpen && (
          <aside className="rail" aria-label="项目大纲">
            <div className="rail-scroll">
              <div className="rail-kicker">OUTLINE <span>·</span> 只读</div>
              <div className="rail-heading"><h2>页面大纲</h2><span className="rail-count">{pages.length} 页</span></div>
              <ol className="outline-list">
                {pages.map((page, i) => {
                  const issues = pageIssues.get(page.id);
                  return (
                    <li key={page.id}>
                      <button type="button" className={`outline-item${i === safePageIndex ? " active" : ""}`} onClick={() => goPage(i)} aria-current={i === safePageIndex ? "page" : undefined}>
                        <span className="outline-index">{pad2(i + 1)}</span>
                        <span className="outline-text"><span className="outline-title">{page.name ?? `第 ${i + 1} 页`}</span><code>{page.id}</code></span>
                        {issues ? <span className={`outline-issue ${issues.errors ? "error" : "warning"}`} title={`${issues.errors} 错误 · ${issues.warnings} 警告`} /> : null}
                      </button>
                    </li>
                  );
                })}
              </ol>
              <div className="rail-divider" />
              <div className="rail-kicker">PROJECT</div>
              <dl className="fact-list">
                <div><dt>入口</dt><dd><code>{payload.project.entry}</code></dd></div>
                <div><dt>主题</dt><dd>{payload.theme?.name ?? "—"}</dd></div>
                <div><dt>模式</dt><dd>代码项目 · 只读实时预览</dd></div>
                <div><dt>Scene 版本</dt><dd>revision {payload.revision}</dd></div>
                <div><dt>实时连接</dt><dd><span className={`inline-status ${connection}`} />{connection === "online" ? "SSE 已连接" : connection === "reconnecting" ? "正在重连…" : "连接中…"}</dd></div>
              </dl>
              <div className="rail-divider" />
              <div className="rail-kicker">PIPELINE</div>
              <div className="pipeline-list">
                <div className="pipeline-item"><span className="pipeline-dot done" /><div><strong>源码已连接</strong><small>保存文件后自动重新编译</small></div></div>
                <div className="pipeline-item"><span className={`pipeline-dot ${payload.ok ? "done" : "error"}`} /><div><strong>Scene {payload.ok ? "已生成" : "编译失败"}</strong><small>{payload.ok ? `${pages.length} 页 · 主题、排版与图表已解析` : "保留上一次成功画面"}</small></div></div>
                <div className="pipeline-item"><span className={`pipeline-dot ${payload.ok ? "ready" : "idle"}`} /><div><strong>PPTX 原生导出</strong><small>{payload.ok ? "随时可导出结构可编辑文件" : "修复诊断后可恢复"}</small></div></div>
              </div>
            </div>
            <div className="rail-bottom">
              <span className="font-note"><Icon name="info" size={13} />只读预览：Studio 不修改源码或资源</span>
            </div>
          </aside>
        )}

        <main className="stage-column" aria-label="幻灯片实时预览">
          <div className="stage-header">
            <div className="stage-title-group">
              <span className="stage-kicker">PAGE {pad2(safePageIndex + 1)} <i>/</i> {pad2(pages.length)}</span>
              <h1>{currentPage.name ?? `第 ${safePageIndex + 1} 页`}</h1>
            </div>
            <div className="stage-header-right">
              <span className="stage-scheme">{payload.theme?.name ?? "Deck theme"}</span>
              <span className="stage-dim">{scene.size.width} × {scene.size.height}</span>
            </div>
          </div>

          {!payload.ok && (
            <div className="stage-error-banner" role="alert">
              <span className="banner-icon"><Icon name="alert" size={15} /></span>
              <span><strong>最近一次编译未通过。</strong> 舞台保留上一次成功的画面；{errors.length} 个错误待修复，详情见右侧检查。</span>
            </div>
          )}

          <div className="stage-viewport">
            <SceneFrame
              renderer={stageRenderer}
              pageId={currentPage.id}
              sceneWidth={scene.size.width}
              sceneHeight={scene.size.height}
              mode="contain"
              revision={revision}
              className="stage-frame"
            />
          </div>

          <div className="stage-footer">
            <div className="stage-nav">
              <button type="button" className="icon-btn subtle" onClick={() => goPage(safePageIndex - 1)} disabled={safePageIndex === 0} aria-label="上一页"><Icon name="chevron-left" size={17} /></button>
              <span className="stage-page-count"><strong>{pad2(safePageIndex + 1)}</strong> / {pad2(pages.length)}</span>
              <button type="button" className="icon-btn subtle" onClick={() => goPage(safePageIndex + 1)} disabled={safePageIndex === pages.length - 1} aria-label="下一页"><Icon name="chevron-right" size={17} /></button>
            </div>
            <span className="stage-hint">只读预览 · 修改源码后自动重编译 · ← → 翻页</span>
            <div className="stage-footer-right">
              <span className="stage-pill"><span className={`sync-dot ${statusTone}`} />只读实时预览</span>
            </div>
          </div>
        </main>

        {inspectorOpen && (
          <aside className="inspector" aria-label="预检与字体">
            <div className="inspector-head">
              <div>
                <div className="rail-kicker">INSPECTOR</div>
                <h2>预检与字体</h2>
              </div>
              <div className="inspector-head-actions">
                <span className={`diag-summary ${errors.length ? "error" : warnings.length ? "warning" : "ok"}`}>{errors.length ? `${errors.length} 错误` : warnings.length ? `${warnings.length} 警告` : "全部通过"}</span>
                <button type="button" className="icon-btn subtle" onClick={() => setInspectorOpen(false)} aria-label="关闭检查面板"><Icon name="x" size={16} /></button>
              </div>
            </div>
            <div className="inspector-tabs" role="tablist" aria-label="检查面板视图">
              <button type="button" role="tab" aria-selected={inspectorTab === "issues"} className={inspectorTab === "issues" ? "active" : ""} onClick={() => setInspectorTab("issues")}>预检诊断{payload.diagnostics.length ? <span>{payload.diagnostics.length}</span> : null}</button>
              <button type="button" role="tab" aria-selected={inspectorTab === "fonts"} className={inspectorTab === "fonts" ? "active" : ""} onClick={() => setInspectorTab("fonts")}>字体库{fonts.length ? <span>{fonts.length}</span> : null}</button>
            </div>
            <div className="inspector-scroll">
              {inspectorTab === "issues" ? <IssueList payload={payload} onFocus={focusDiagnostic} /> : <FontLibraryPanel fonts={fonts} fontError={fontError} onFontUpdated={onFontUpdated} />}
            </div>
          </aside>
        )}
      </div>

      <section className="storyboard" aria-label="故事板">
        <div className="storyboard-label">
          <span className="rail-kicker">STORYBOARD</span>
          <strong>故事板</strong>
          <small>{pages.length} 页 · 实时缩略图</small>
        </div>
        <div className="storyboard-track">
          {pages.map((page, i) => {
            const aspect = scene.size.width / scene.size.height;
            const w = Math.min(136, 76 * aspect);
            const h = w / aspect;
            const issues = pageIssues.get(page.id);
            return (
              <button
                type="button"
                key={page.id}
                data-story-page={i}
                className={`story-item${i === safePageIndex ? " active" : ""}`}
                onClick={() => goPage(i)}
                aria-label={`转到第 ${i + 1} 页：${page.name ?? ""}`}
                aria-current={i === safePageIndex ? "page" : undefined}
              >
                <span className="story-thumb" style={{ width: w, height: h }}>
                  {thumbRenderer ? <SceneFrame renderer={thumbRenderer} pageId={page.id} sceneWidth={scene.size.width} sceneHeight={scene.size.height} mode="width" /> : null}
                  {issues ? <i className={`story-issue ${issues.errors ? "error" : "warning"}`} /> : null}
                </span>
                <span className="story-caption"><span className="story-number">{pad2(i + 1)}</span><span className="story-name">{page.name ?? `第 ${i + 1} 页`}</span></span>
              </button>
            );
          })}
        </div>
      </section>

      {exportState.status === "done" && (
        <div className="toast toast-success" role="status">
          <span className="toast-icon"><Icon name="check" size={15} /></span>
          <div><strong>已导出原生 PPTX</strong><span>{exportState.name} · {exportState.bytes ? formatBytes(exportState.bytes) : ""} · {pages.length} 页</span></div>
        </div>
      )}
      {exportState.status === "error" && (
        <div className="toast toast-error" role="alert">
          <span className="toast-icon"><Icon name="alert" size={15} /></span>
          <div><strong>导出未完成</strong><span>{exportState.message}</span></div>
          <button type="button" className="toast-close" onClick={() => setExportState({ status: "idle" })} aria-label="关闭提示"><Icon name="x" size={14} /></button>
        </div>
      )}
    </div>
  );
}
