import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { SceneRenderer } from "@faslide/scene-web";
import type { Scene } from "@faslide/core";
import { ApiError, createProject, fetchProject, fetchProjects, projectUrl } from "./api";
import type { ProjectSummary, StudioPayload } from "./types";
import { Icon } from "./icons";
import { SceneFrame } from "./SceneFrame";

interface HomeProps {
  navigate: (url: string, replace?: boolean) => void;
}

function useProjectPreview(id: string | null) {
  const [renderer, setRenderer] = useState<SceneRenderer | null>(null);
  const [payload, setPayload] = useState<StudioPayload | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let created: SceneRenderer | null = null;
    setFailed(false);
    fetchProject(id)
      .then((data) => {
        if (cancelled) return;
        setPayload(data);
        if (data.scene) {
          created = new SceneRenderer(data.scene, data.resources);
          setRenderer(created);
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      void created;
    };
  }, [id]);
  return { renderer, payload, failed };
}

function CoverPreview({ projectId }: { projectId: string }) {
  const preview = useProjectPreview(projectId);
  const scene = preview.payload?.scene as Scene | null | undefined;
  if (!preview.renderer || !scene || !scene.pages[0]) {
    return <div className="cover-placeholder" aria-hidden="true">{preview.failed ? "预览不可用" : <span className="spinner" />}</div>;
  }
  return <SceneFrame renderer={preview.renderer} pageId={scene.pages[0].id} sceneWidth={scene.size.width} sceneHeight={scene.size.height} mode="width" className="cover-scene" />;
}

function HeroPreview({ project, navigate }: { project: ProjectSummary | null; navigate: HomeProps["navigate"] }) {
  const preview = useProjectPreview(project?.id ?? null);
  const scene = preview.payload?.scene;
  if (!project) return <div className="hero-preview-card hero-preview-empty"><span className="spinner" /><span>正在发现项目…</span></div>;
  return (
    <div className="hero-preview">
      <div className="hero-preview-frame">
        <div className="hero-preview-chrome">
          <div className="hero-chrome-dots"><i /><i /><i /></div>
          <span className="hero-chrome-label">Scene 实时渲染 · {preview.payload?.project.entry ?? "deck.ts"}</span>
          <span className="live-dot"><span />LIVE</span>
        </div>
        <div className="hero-preview-stage">
          {preview.renderer && scene?.pages[0] ? (
            <SceneFrame renderer={preview.renderer} pageId={scene.pages[0].id} sceneWidth={scene.size.width} sceneHeight={scene.size.height} mode="width" />
          ) : (
            <div className="hero-stage-skeleton"><span className="spinner" /></div>
          )}
        </div>
      </div>
      <div className="hero-pipeline" aria-label="FaSlide 编译流程">
        <div className="hero-pipeline-step"><span className="step-index">01</span><div><strong>代码即源</strong><small>deck.ts · SDK 组件</small></div></div>
        <Icon name="chevron-right" size={15} />
        <div className="hero-pipeline-step"><span className="step-index">02</span><div><strong>统一 Scene</strong><small>主题 · 排版 · 校验</small></div></div>
        <Icon name="chevron-right" size={15} />
        <div className="hero-pipeline-step"><span className="step-index">03</span><div><strong>原生 PPTX</strong><small>可编辑结构对象</small></div></div>
      </div>
      <button type="button" className="hero-open-hint" onClick={() => navigate(projectUrl(project.id))}>
        <span>打开这个演示</span>
        <Icon name="arrow-up-right" size={15} />
      </button>
    </div>
  );
}

function ProjectCard({ project, navigate }: { project: ProjectSummary; navigate: HomeProps["navigate"] }) {
  const href = projectUrl(project.id);
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  };
  return (
    <article className="project-card">
      <a className="project-card-cover" href={href} onClick={open} aria-label={`打开项目：${project.title}`}>
        <div className="project-cover-paper">
          <CoverPreview projectId={project.id} />
        </div>
        <div className="project-cover-top">
          <span className={`source-tag ${project.kind}`}>{project.kind === "managed" ? "托管 · 可编辑" : "本地项目"}</span>
          {!project.ok && <span className="issue-tag"><Icon name="alert" size={12} />需处理</span>}
        </div>
        <span className="project-open-icon"><Icon name="arrow-up-right" size={16} /></span>
      </a>
      <div className="project-card-info">
        <h3><a href={href} onClick={open}>{project.title}</a></h3>
        <p>{project.subtitle ?? (project.kind === "managed" ? "Studio 托管文档 · 可视化编辑" : "本地代码项目 · 只读预览")}</p>
        <div className="project-card-meta">
          <span><Icon name="file" size={13} />{project.pages} 页</span>
          <span><Icon name="code" size={13} />{project.kind === "managed" ? "STUDIO DOC" : "CODE"}</span>
          {project.diagnostics > 0 ? <span className="meta-warn">{project.diagnostics} 条诊断</span> : <span className="meta-ok"><Icon name="check" size={12} />无诊断</span>}
        </div>
      </div>
    </article>
  );
}

export function HomeView({ navigate }: HomeProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [projectQuery, setProjectQuery] = useState("");
  const [newTitle, setNewTitle] = useState("未命名演示");
  const [newTheme, setNewTheme] = useState<"atelier" | "signal">("atelier");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchProjects()
      .then((list) => {
        if (cancelled) return;
        setProjects(list);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setError(err.message);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const heroProject = useMemo(() => projects.find((p) => p.ok) ?? null, [projects]);
  const filteredProjects = useMemo(() => {
    const q = projectQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((project) => `${project.title} ${project.subtitle ?? ""} ${project.id} ${project.kind}`.toLowerCase().includes(q));
  }, [projects, projectQuery]);

  useEffect(() => {
    if (!newOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !creating) setNewOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newOpen, creating]);

  const submitNew = async () => {
    if (creating) return;
    setCreating(true);
    setCreateError(null);
    try {
      const created = await createProject({ title: newTitle.trim() || "未命名演示", theme: newTheme });
      setNewOpen(false);
      navigate(projectUrl(created.projectId));
    } catch (err) {
      const apiError = err as ApiError;
      setCreateError(apiError.diagnostics?.filter((d) => d.severity === "error").map((d) => d.message).join("；") || apiError.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="home-shell">
      <header className="home-top">
        <a className="brand" href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }}>
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span className="brand-word">FaSlide</span>
          <span className="brand-suffix">STUDIO</span>
        </a>
        <div className="home-top-right">
          <button type="button" className="btn btn-secondary btn-sm home-new-top" onClick={() => { setNewTitle("未命名演示"); setCreateError(null); setNewOpen(true); }}>
            <Icon name="plus" size={14} />新建演示
          </button>
          <span className="top-sep" />
          <span className="local-indicator"><span className="live-dot"><span /></span>本地工作台</span>
          <span className="top-sep" />
          <span className="top-version">P2 · LIVE PREVIEW</span>
        </div>
      </header>
      <main className="home-main">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" />CODE-DRIVEN PRESENTATIONS</div>
            <h1>把想法，<br /><span className="hero-em">编译成演示。</span></h1>
            <p className="hero-lead">用代码定义演示，FaSlide 将主题、字体、排版与数据编译为同一份 Scene，<br className="wide-only" />实时呈现原生画面，并导出真正可编辑的 PPTX。</p>
            <div className="hero-actions">
              {heroProject ? (
                <a className="btn btn-primary btn-lg" href={projectUrl(heroProject.id)} onClick={(e) => { e.preventDefault(); navigate(projectUrl(heroProject.id)); }}>
                  打开示例工作台 <Icon name="arrow-right" size={17} />
                </a>
              ) : (
                <button className="btn btn-primary btn-lg" disabled><span className="spinner light" />正在准备…</button>
              )}
              <button type="button" className="btn btn-secondary btn-lg" onClick={() => { setNewTitle("未命名演示"); setCreateError(null); setNewOpen(true); }}>
                <Icon name="plus" size={16} />新建演示
              </button>
              <a className="text-link" href="#projects" onClick={(e) => { e.preventDefault(); document.getElementById("projects")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                浏览项目与示例 <Icon name="arrow-right" size={15} />
              </a>
            </div>
            <div className="hero-facts">
              <div><strong>01</strong><span>代码即源<br /><small>TS SDK · 类型安全</small></span></div>
              <div><strong>02</strong><span>Scene 唯一真值<br /><small>同一画面 · 原生呈现</small></span></div>
              <div><strong>03</strong><span>原生 PPTX<br /><small>可编辑结构对象</small></span></div>
            </div>
          </div>
          <div className="hero-visual">
            <HeroPreview project={heroProject} navigate={navigate} />
          </div>
        </section>

        <section id="projects" className="projects-section" aria-labelledby="projects-title">
          <div className="section-head">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" />LIBRARY</div>
              <h2 id="projects-title">项目与示例</h2>
            </div>
            <p className="section-note">打开一个代码项目，实时查看它编译后的原生画面。只读预览 · 导出 PPTX。</p>
          </div>
          {!loading && !error && projects.length > 0 ? (
            <label className="home-project-search">
              <Icon name="search" size={15} />
              <input type="search" value={projectQuery} onChange={(event) => setProjectQuery(event.target.value)} placeholder="搜索项目名称、路径或类型…" aria-label="搜索项目" />
              <span>{filteredProjects.length} / {projects.length}</span>
              {projectQuery ? <button type="button" onClick={() => setProjectQuery("")} aria-label="清除项目搜索"><Icon name="x" size={13} /></button> : null}
            </label>
          ) : null}
          {error && (
            <div className="state-panel state-error" role="alert">
              <Icon name="alert" size={18} />
              <div><strong>无法连接 Studio 服务</strong><p>{error}</p></div>
            </div>
          )}
          {loading && !error && (
            <div className="project-grid">
              {[0, 1].map((i) => <div className="project-card project-card-skeleton" key={i}><div className="skeleton-cover"><span className="spinner" /></div><div className="skeleton-line" /></div>)}
            </div>
          )}
          {!loading && !error && projects.length === 0 && (
            <div className="state-panel">
              <Icon name="layers" size={20} />
              <div><strong>还没有可预览的项目</strong><p>点击「新建演示」创建可编辑的托管项目，或使用 <code>faslide studio &lt;项目目录&gt;</code> 打开包含 <code>deck.ts</code> 的本地项目。</p></div>
            </div>
          )}
          <div className="project-grid">
            {filteredProjects.map((project) => <ProjectCard key={project.id} project={project} navigate={navigate} />)}
          </div>
          {!loading && !error && projects.length > 0 && filteredProjects.length === 0 ? (
            <div className="state-panel home-project-empty"><Icon name="search" size={18} /><div><strong>没有匹配「{projectQuery}」的项目</strong><p>试试更短的名称或清空搜索条件。</p></div></div>
          ) : null}
        </section>
      </main>
      <footer className="home-foot">
        <span>FaSlide Studio · 静态内核 1.0 · Phase 2 只读实时预览</span>
        <span className="foot-dot">·</span>
        <span>代码 → Scene → 原生 PPTX</span>
      </footer>

      {newOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !creating) setNewOpen(false); }}>
          <div className="new-dialog" role="dialog" aria-modal="true" aria-labelledby="new-dialog-title">
            <div className="new-dialog-head">
              <div>
                <div className="eyebrow"><span className="eyebrow-line" />NEW DOCUMENT</div>
                <h2 id="new-dialog-title">新建一份演示</h2>
                <p>创建一个可拖拽、可编辑、可导出原生 PPTX 的 Studio 托管文档。</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setNewOpen(false)} disabled={creating} aria-label="关闭新建对话框"><Icon name="x" size={17} /></button>
            </div>
            <label className="new-field">
              <span>演示标题</span>
              <input type="text" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} maxLength={120} autoFocus placeholder="例如：2026 产品发布计划" />
            </label>
            <div className="new-field">
              <span>视觉主题</span>
              <div className="new-theme-grid" role="radiogroup" aria-label="选择主题">
                <button type="button" role="radio" aria-checked={newTheme === "atelier"} className={`new-theme-card atelier${newTheme === "atelier" ? " active" : ""}`} onClick={() => setNewTheme("atelier")}>
                  <span className="new-theme-preview"><i /><i /><i /></span>
                  <strong>Atelier</strong><small>暖纸 · 陶土橙 · 衬线标题<br />品牌手册、提案、品牌叙事</small>
                </button>
                <button type="button" role="radio" aria-checked={newTheme === "signal"} className={`new-theme-card signal${newTheme === "signal" ? " active" : ""}`} onClick={() => setNewTheme("signal")}>
                  <span className="new-theme-preview"><i /><i /><i /></span>
                  <strong>Signal</strong><small>冷白 · 海军蓝 · 几何粗黑<br />经营复盘、数据汇报、结论</small>
                </button>
              </div>
            </div>
            {createError && <div className="new-error" role="alert"><Icon name="alert" size={15} /><span>{createError}</span></div>}
            <div className="new-dialog-foot">
              <span className="new-hint">将保存到本地 <code>projects/</code> 工作区，随后即可进入 Studio 编辑。</span>
              <div className="new-dialog-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setNewOpen(false)} disabled={creating}>取消</button>
                <button type="button" className="btn btn-primary" onClick={submitNew} disabled={creating}>
                  {creating ? <span className="spinner light small" /> : <Icon name="arrow-right" size={15} />}
                  {creating ? "正在创建…" : "创建并开始编辑"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
