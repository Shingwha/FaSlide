import { renderScenePage } from "@faslide/scene-web";
import { findEntry, loadManifest, loadSceneBundle, siteUrl } from "./deck-source";
import { escapeHtml } from "./html";
import { SceneFrame } from "./scene-frame";
import { bindThemeControls } from "./theme";

const ICONS = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7Z" fill="currentColor" stroke="none"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  fullscreen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/></svg>',
  exit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function thumbnail(bundle: Awaited<ReturnType<typeof loadSceneBundle>>, index: number): HTMLButtonElement {
  const page = bundle.scene.pages[index]!;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "filmstrip-item";
  button.dataset.page = String(index);
  button.setAttribute("aria-label", `Go to page ${index + 1}`);
  const viewport = document.createElement("span");
  viewport.className = "filmstrip-viewport";
  const width = 104;
  const height = Math.max(1, width * bundle.scene.size.height / bundle.scene.size.width);
  const scale = width / bundle.scene.size.width;
  button.style.width = `${width}px`;
  button.style.height = `${height}px`;
  const pageElement = renderScenePage(bundle.scene, page, bundle.resources);
  pageElement.style.position = "absolute";
  pageElement.style.left = "0";
  pageElement.style.top = "0";
  pageElement.style.transform = `scale(${scale})`;
  pageElement.style.transformOrigin = "top left";
  viewport.style.width = `${bundle.scene.size.width * scale}px`;
  viewport.style.height = `${height}px`;
  viewport.appendChild(pageElement);
  button.appendChild(viewport);
  const label = document.createElement("span");
  label.className = "filmstrip-label";
  label.textContent = String(index + 1).padStart(2, "0");
  button.appendChild(label);
  return button;
}

export async function mountViewer(root: HTMLElement, id: string): Promise<() => void> {
  const manifest = await loadManifest();
  const entry = findEntry(manifest, id);
  const bundle = await loadSceneBundle(entry);
  document.title = `${entry.title} · FaSlide Gallery`;
  root.innerHTML = `
    <div class="viewer-shell" data-viewer>
      <header class="viewer-top">
        <a class="viewer-back" href="../">← Gallery</a>
        <div class="viewer-title">
          <strong>${escapeHtml(entry.title)}</strong>
          <span>${entry.pages} pages · ${formatBytes(entry.pptxBytes)}</span>
        </div>
        <div class="viewer-actions">
          <a class="export-button" href="${escapeHtml(siteUrl(entry.pptx))}" download="${escapeHtml(entry.id)}.pptx">Export PPTX ↓</a>
          <button type="button" class="icon-button theme-toggle" data-theme-toggle aria-label="Switch theme">
            <svg class="theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>
            <svg class="theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          </button>
          <button type="button" class="icon-button" data-present aria-label="Start presentation" title="Start presentation (F5)">${ICONS.play}</button>
        </div>
      </header>
      <main class="viewer-stage" data-stage aria-label="Presentation preview">
        <div class="viewer-canvas" data-main></div>
        <div class="viewer-loading" data-loading><span></span>Loading Scene…</div>
      </main>
      <footer class="viewer-bottom">
        <div class="filmstrip" data-thumbs aria-label="Page thumbnails"></div>
        <div class="viewer-controls">
          <button type="button" class="icon-button" data-prev aria-label="Previous page">${ICONS.prev}</button>
          <span class="page-count" data-count>01 / ${String(entry.pages).padStart(2, "0")}</span>
          <button type="button" class="icon-button" data-next aria-label="Next page">${ICONS.next}</button>
          <span class="control-divider"></span>
          <button type="button" class="icon-button" data-zoom-out aria-label="Zoom out">${ICONS.minus}</button>
          <span class="zoom-label" data-zoom>100%</span>
          <button type="button" class="icon-button" data-zoom-in aria-label="Zoom in">${ICONS.plus}</button>
          <button type="button" class="icon-button" data-fit aria-label="Fit to window">Fit</button>
        </div>
      </footer>
      <div class="presenter" data-presenter hidden>
        <div class="presenter-progress" aria-hidden="true"><i data-presenter-progress></i></div>
        <main class="presenter-stage" data-presenter-stage tabindex="-1" aria-label="Presentation">
          <div class="presenter-canvas" data-presenter-main></div>
          <div class="presenter-loading" data-presenter-loading>Loading presentation…</div>
        </main>
        <div class="presenter-controls" data-presenter-controls>
          <button type="button" class="presenter-button" data-presenter-prev aria-label="Previous page">${ICONS.prev}</button>
          <span class="presenter-count" data-presenter-count>01 / ${String(entry.pages).padStart(2, "0")}</span>
          <button type="button" class="presenter-button" data-presenter-next aria-label="Next page">${ICONS.next}</button>
          <button type="button" class="presenter-button" data-presenter-fullscreen aria-label="Toggle browser fullscreen" title="Browser fullscreen (F)">${ICONS.fullscreen}</button>
          <button type="button" class="presenter-button" data-presenter-exit aria-label="Exit presentation" title="Exit presentation (Esc)">${ICONS.exit}</button>
        </div>
      </div>
    </div>`;

  const unbindTheme = bindThemeControls(root);
  const shell = root.querySelector<HTMLElement>("[data-viewer]")!;
  const stage = root.querySelector<HTMLElement>("[data-stage]")!;
  const main = root.querySelector<HTMLElement>("[data-main]")!;
  const loading = root.querySelector<HTMLElement>("[data-loading]")!;
  const thumbs = root.querySelector<HTMLElement>("[data-thumbs]")!;
  const count = root.querySelector<HTMLElement>("[data-count]")!;
  const zoom = root.querySelector<HTMLElement>("[data-zoom]")!;
  const presenter = root.querySelector<HTMLElement>("[data-presenter]")!;
  const presenterStage = root.querySelector<HTMLElement>("[data-presenter-stage]")!;
  const presenterMain = root.querySelector<HTMLElement>("[data-presenter-main]")!;
  const presenterLoading = root.querySelector<HTMLElement>("[data-presenter-loading]")!;
  const presenterCount = root.querySelector<HTMLElement>("[data-presenter-count]")!;
  const presenterProgress = root.querySelector<HTMLElement>("[data-presenter-progress]")!;

  let current = 0;
  let presenterIndex = 0;
  let presenterFrame: SceneFrame | null = null;
  let presenting = false;
  let presentationToken = 0;
  let idleTimer = 0;
  let wheelLock = 0;

  function viewerInsets(): { top: number; right: number; bottom: number; left: number } {
    return window.innerWidth <= 860
      ? { top: 80, right: 16, bottom: 132, left: 16 }
      : { top: 88, right: 32, bottom: 112, left: 32 };
  }

  const frame = await SceneFrame.mount(main, bundle, bundle.scene.pages[0]!.id, {
    insets: viewerInsets(),
    onScale: (scale) => { zoom.textContent = `${Math.round(scale * 100)}%`; },
  });
  loading.hidden = true;
  for (let index = 0; index < bundle.scene.pages.length; index++) thumbs.appendChild(thumbnail(bundle, index));

  function goTo(index: number): void {
    current = Math.max(0, Math.min(bundle.scene.pages.length - 1, index));
    frame.setPage(bundle.scene.pages[current]!.id);
    count.textContent = `${String(current + 1).padStart(2, "0")} / ${String(entry.pages).padStart(2, "0")}`;
    thumbs.querySelectorAll<HTMLButtonElement>("[data-page]").forEach((button) => {
      const active = Number(button.dataset.page) === current;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-current", active ? "page" : "false");
    });
    const activeThumb = thumbs.querySelector<HTMLButtonElement>(`[data-page="${current}"]`);
    activeThumb?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    history.replaceState(null, "", `${location.pathname}${location.search}#page=${current + 1}`);
    wake();
  }

  function wake(): void {
    shell.classList.remove("is-idle");
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => shell.classList.add("is-idle"), 2600);
  }

  function wakePresenter(): void {
    presenter.classList.remove("is-idle");
  }

  function updatePresenterMeta(): void {
    presenterCount.textContent = `${String(presenterIndex + 1).padStart(2, "0")} / ${String(entry.pages).padStart(2, "0")}`;
    presenterProgress.style.width = `${((presenterIndex + 1) / entry.pages) * 100}%`;
  }

  function presenterGoTo(index: number): void {
    presenterIndex = Math.max(0, Math.min(bundle.scene.pages.length - 1, index));
    presenterFrame?.setPage(bundle.scene.pages[presenterIndex]!.id);
    updatePresenterMeta();
    wakePresenter();
  }

  async function startPresentation(): Promise<void> {
    if (presenting) return;
    presenting = true;
    presenterIndex = current;
    const token = ++presentationToken;
    shell.classList.add("is-presenting");
    presenter.hidden = false;
    presenterLoading.hidden = false;
    updatePresenterMeta();
    wakePresenter();
    presenterFrame = await SceneFrame.mount(presenterMain, bundle, bundle.scene.pages[presenterIndex]!.id, {
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    if (!presenting || token !== presentationToken) {
      presenterFrame.destroy();
      presenterFrame = null;
      return;
    }
    presenterLoading.hidden = true;
    presenterStage.focus();
  }

  async function stopPresentation(): Promise<void> {
    if (!presenting) return;
    presenting = false;
    presentationToken++;
    presenterFrame?.destroy();
    presenterFrame = null;
    presenter.hidden = true;
    shell.classList.remove("is-presenting", "is-browser-fullscreen");
    if (document.fullscreenElement && typeof document.exitFullscreen === "function") await document.exitFullscreen().catch(() => {});
    goTo(presenterIndex);
  }

  async function toggleBrowserFullscreen(): Promise<void> {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    const candidates = [document.documentElement, shell] as HTMLElement[];
    for (const element of candidates) {
      try {
        if (typeof element.requestFullscreen === "function") {
          await element.requestFullscreen();
          return;
        }
        const webkitElement = element as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
        if (typeof webkitElement.webkitRequestFullscreen === "function") {
          await webkitElement.webkitRequestFullscreen();
          return;
        }
      } catch {
        // Try the next fullscreen target before falling back to the overlay.
      }
    }
    console.warn("Browser fullscreen unavailable; presentation overlay remains active");
  }

  function onFullscreenChange(): void {
    const fullscreen = Boolean(document.fullscreenElement);
    shell.classList.toggle("is-browser-fullscreen", fullscreen);
    root.querySelector("[data-presenter-fullscreen]")?.setAttribute("aria-pressed", String(fullscreen));
  }

  root.querySelector("[data-prev]")?.addEventListener("click", () => goTo(current - 1));
  root.querySelector("[data-next]")?.addEventListener("click", () => goTo(current + 1));
  root.querySelector("[data-zoom-in]")?.addEventListener("click", () => { frame.zoomBy(1.15); wake(); });
  root.querySelector("[data-zoom-out]")?.addEventListener("click", () => { frame.zoomBy(1 / 1.15); wake(); });
  root.querySelector("[data-fit]")?.addEventListener("click", () => { frame.fit(); wake(); });
  root.querySelector("[data-present]")?.addEventListener("click", () => { void startPresentation(); });
  root.querySelector("[data-presenter-prev]")?.addEventListener("click", () => presenterGoTo(presenterIndex - 1));
  root.querySelector("[data-presenter-next]")?.addEventListener("click", () => presenterGoTo(presenterIndex + 1));
  root.querySelector("[data-presenter-fullscreen]")?.addEventListener("click", () => { void toggleBrowserFullscreen(); });
  root.querySelector("[data-presenter-exit]")?.addEventListener("click", () => { void stopPresentation(); });
  thumbs.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-page]");
    if (button) goTo(Number(button.dataset.page));
  });
  stage.addEventListener("pointermove", wake);
  presenterStage.addEventListener("pointermove", wakePresenter);
  presenterStage.addEventListener("pointerdown", onPresenterPointer);
  presenterStage.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("resize", onResize);
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("fullscreenchange", onFullscreenChange);
  wake();
  const initialPage = Number(new URLSearchParams(location.hash.slice(1)).get("page") ?? 1);
  goTo(Number.isFinite(initialPage) && initialPage > 0 ? initialPage - 1 : 0);

  function onKeyDown(event: KeyboardEvent): void {
    const target = event.target;
    if (target instanceof HTMLElement && (target.matches("input, textarea, select") || target.isContentEditable)) return;
    if (presenting) {
      if (event.key === "Escape") { event.preventDefault(); void stopPresentation(); }
      else if (event.key === "Tab") event.preventDefault();
      else if (event.key === "f" || event.key === "F") { event.preventDefault(); void toggleBrowserFullscreen(); }
      else if (event.key === "Home") { event.preventDefault(); presenterGoTo(0); }
      else if (event.key === "End") { event.preventDefault(); presenterGoTo(entry.pages - 1); }
      else if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "PageDown" || event.key === " " || event.key === "Enter") { event.preventDefault(); presenterGoTo(presenterIndex + 1); }
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp" || event.key === "PageUp" || event.key === "Backspace") { event.preventDefault(); presenterGoTo(presenterIndex - 1); }
      return;
    }
    if (event.key === "F5") { event.preventDefault(); void startPresentation(); }
    else if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "PageDown" || event.key === " ") { event.preventDefault(); goTo(current + 1); }
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp" || event.key === "PageUp") { event.preventDefault(); goTo(current - 1); }
    else if (event.key === "+" || event.key === "=") { event.preventDefault(); frame.zoomBy(1.15); wake(); }
    else if (event.key === "-") { event.preventDefault(); frame.zoomBy(1 / 1.15); wake(); }
    else if (event.key === "0") { event.preventDefault(); frame.fit(); wake(); }
  }

  function onPresenterPointer(event: PointerEvent): void {
    wakePresenter();
    if ((event.target as HTMLElement).closest("button, a")) return;
    const rect = presenterStage.getBoundingClientRect();
    if (event.clientX - rect.left < rect.width * 0.25) presenterGoTo(presenterIndex - 1);
    else presenterGoTo(presenterIndex + 1);
  }

  function onWheel(event: WheelEvent): void {
    if (!presenting) return;
    event.preventDefault();
    const now = performance.now();
    if (now - wheelLock < 600) return;
    wheelLock = now;
    if (event.deltaY > 0 || event.deltaX > 0) presenterGoTo(presenterIndex + 1);
    else presenterGoTo(presenterIndex - 1);
  }

  function onResize(): void {
    frame.setInsets(viewerInsets());
  }

  return () => {
    presentationToken++;
    unbindTheme();
    window.clearTimeout(idleTimer);
    document.removeEventListener("keydown", onKeyDown);
    document.removeEventListener("fullscreenchange", onFullscreenChange);
    window.removeEventListener("resize", onResize);
    presenterFrame?.destroy();
    frame.destroy();
  };
}
