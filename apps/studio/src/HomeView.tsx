import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { SceneRenderer } from "@faslide/scene-web";
import type { Scene } from "@faslide/core";
import { fetchProject, fetchProjects, projectUrl } from "./api";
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
    setFailed(false);
    setRenderer(null);
    setPayload(null);
    fetchProject(id)
      .then((data) => {
        if (cancelled) return;
        setPayload(data);
        if (data.scene) setRenderer(new SceneRenderer(data.scene, data.resources));
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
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

function HeroPreview({ project, loading, navigate }: { project: ProjectSummary | null; loading: boolean; navigate: HomeProps["navigate"] }) {
  const preview = useProjectPreview(project?.ok ? project.id : null);
  const scene = preview.payload?.scene;
  if (!project) {
    return (
      <div className="hero-preview-card hero-preview-empty">
        {loading ? <><span className="spinner" /><span>正在发现代码项目…</span></> : <><Icon name="code" size={18} /><span>尚未打开代码项目。使用 faslide studio &lt;项目目录&gt; 打开包含 deck.ts 的项目。</span></>}
      </div>
    );
  }
  return (
    <div className="hero-preview">
      <div className="hero-preview-frame">
        <div className="hero-preview-chrome">
          <div className="hero-chrome-dots"><i /><i /><i /></div>
          <span className="hero-chrome-label">Scene 只读预览 · {preview.payload?.project.entry ?? "deck.ts"}</span>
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
        <div className="hero-pipeline-step"><span className="step-index">01</span><div><strong>代码即源</strong><small>deck.ts · SDK</small></div></div>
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
        <div className="project-cover-canvas">
          <CoverPreview projectId={project.id} />
        </div>
        <div className="project-cover-top">
          <span className="source-tag code">本地代码项目</span>
          {!project.ok && <span className="issue-tag"><Icon name="alert" size={12} />需处理</span>}
        </div>
        <span className="project-open-icon"><Icon name="arrow-up-right" size={16} /></span>
      </a>
      <div className="project-card-info">
        <h3><a href={href} onClick={open}>{project.title}</a></h3>
        <p>{project.subtitle ?? "本地代码项目 · 只读预览"}</p>
        <div className="project-card-meta">
          <span><Icon name="file" size={13} />{project.pages} 页</span>
          <span><Icon name="code" size={13} />CODE</span>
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
  const [projectQuery, setProjectQuery] = useState("");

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
    return projects.filter((project) => `${project.title} ${project.subtitle ?? ""} ${project.id}`.toLowerCase().includes(q));
  }, [projects, projectQuery]);

  return (
    <div className="home-shell">
      <header className="home-top">
        <a className="brand" href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }}>
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span className="brand-word">FaSlide</span>
          <span className="brand-suffix">STUDIO</span>
        </a>
        <div className="home-top-right">
          <span className="local-indicator"><span className="live-dot"><span /></span>本地只读工作台</span>
          <span className="top-sep" />
          <span className="top-version">CODE · PREVIEW</span>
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
              ) : loading ? (
                <button className="btn btn-primary btn-lg" disabled><span className="spinner light" />正在准备…</button>
              ) : null}
              {projects.length > 0 ? (
                <a className="text-link" href="#projects" onClick={(e) => { e.preventDefault(); document.getElementById("projects")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                  浏览代码项目 <Icon name="arrow-right" size={15} />
                </a>
              ) : null}
            </div>
            <div className="hero-facts">
              <div><strong>01</strong><span>代码即源<br /><small>TS SDK · 只读预览</small></span></div>
              <div><strong>02</strong><span>Scene 唯一真值<br /><small>同一画面 · 原生呈现</small></span></div>
              <div><strong>03</strong><span>原生 PPTX<br /><small>可编辑结构对象</small></span></div>
            </div>
          </div>
          <div className="hero-visual">
            <HeroPreview project={heroProject} loading={loading} navigate={navigate} />
          </div>
        </section>

        <section id="projects" className="projects-section" aria-labelledby="projects-title">
          <div className="section-head">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" />CODE PROJECTS</div>
              <h2 id="projects-title">代码项目</h2>
            </div>
            <p className="section-note">打开一个代码项目，实时查看它编译后的原生画面。只读预览 · 导出 PPTX。</p>
          </div>
          {!loading && !error && projects.length > 0 ? (
            <label className="home-project-search">
              <Icon name="search" size={15} />
              <input type="search" value={projectQuery} onChange={(event) => setProjectQuery(event.target.value)} placeholder="搜索项目名称或路径…" aria-label="搜索项目" />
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
              <Icon name="code" size={20} />
              <div>
                <strong>尚未打开代码项目</strong>
                <p>使用 <code>faslide studio &lt;项目目录&gt;</code> 打开包含 <code>deck.ts</code> 的本地项目；源码只读，修改文件后预览会自动重编译。也可以在项目目录直接运行 <code>faslide studio</code>。</p>
              </div>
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
        <span>FaSlide Studio · 只读代码预览</span>
        <span className="foot-dot">·</span>
        <span>代码 → Scene → 原生 PPTX</span>
      </footer>
    </div>
  );
}
