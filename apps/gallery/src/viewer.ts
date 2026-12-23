import { renderScenePage } from "@faslide/scene-web";
import { findEntry, loadManifest, loadSceneBundle, siteUrl } from "./deck-source";
import { escapeHtml } from "./html";
import { createLifecycleScope, throwIfAborted, type AppHandle } from "./lifecycle";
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

type SceneBundle = Awaited<ReturnType<typeof loadSceneBundle>>;

const THUMBNAIL_MAX_WIDTH = 104;
const THUMBNAIL_MAX_HEIGHT = 64;

function thumbnailSize(size: { width: number; height: number }) {
  const scale = Math.min(THUMBNAIL_MAX_WIDTH / size.width, THUMBNAIL_MAX_HEIGHT / size.height);
  return { width: size.width * scale, height: size.height * scale, scale };
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function thumbnailShell(bundle: SceneBundle, index: number): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "filmstrip-item";
  button.dataset.page = String(index);
  button.setAttribute("aria-label", `Go to page ${index + 1}`);
  const viewport = document.createElement("span");
  viewport.className = "filmstrip-viewport";
  const { width, height } = thumbnailSize(bundle.scene.size);
  button.style.width = `${width}px`;
  button.style.height = `${height}px`;
  viewport.style.width = `${width}px`;
  viewport.style.height = `${height}px`;
  button.appendChild(viewport);
  const label = document.createElement("span");
  label.className = "filmstrip-label";
  label.textContent = String(index + 1).padStart(2, "0");
  button.appendChild(label);
  return button;
}

function renderThumbnail(button: HTMLButtonElement, bundle: SceneBundle, index: number): void {
  if (button.dataset.rendered === "true") return;
  const page = bundle.scene.pages[index]!;
  const viewport = button.querySelector<HTMLElement>(".filmstrip-viewport")!;
  const { scale } = thumbnailSize(bundle.scene.size);
  const pageElement = renderScenePage(bundle.scene, page, bundle.resources);
  pageElement.style.position = "absolute";
  pageElement.style.left = "0";
  pageElement.style.top = "0";
  pageElement.style.transform = `scale(${scale})`;
  pageElement.style.transformOrigin = "top left";
  viewport.replaceChildren(pageElement);
  button.dataset.rendered = "true";
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("button, a, input, textarea, select, [contenteditable='true']"));
}

export async function mountViewer(root: HTMLElement, id: string, signal: AbortSignal): Promise<AppHandle> {
  const scope = createLifecycleScope(signal);
  const manifest = await loadManifest(scope.signal);
  throwIfAborted(scope.signal);
  const entry = findEntry(manifest, id);
  const bundle = await loadSceneBundle(entry, scope.signal);
  throwIfAborted(scope.signal);
  document.title = `${entry.title} · FaSlide Gallery`;
  root.innerHTML = `
    <div class="viewer-shell" data-viewer>
      <header class="viewer-top">
        <a class="viewer-back" href="./">← Gallery</a>
        <div class="viewer-title">
          <strong>${escapeHtml(entry.title)}</strong>
          <span>${entry.pages} pages · ${formatBytes(entry.pptxBytes)}</span>
        </div>
        <div class="viewer-actions">
          <a class="export-button" href="${escapeHtml(siteUrl(entry.pptx))}" download="${escapeHtml(entry.id)}.pptx">Export PPTX ↓</a>
          <button type="button" class="icon-button theme-toggle" data-theme-toggle aria-label="Switch theme">
            <svg class="theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4-1.4"/></svg>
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

  const unbindTheme = bindThemeControls(root, scope.signal);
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
  let suspended = false;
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
    signal: scope.signal,
  });
  throwIfAborted(scope.signal);
  loading.hidden = true;

  const thumbButtons = bundle.scene.pages.map((_, index) => thumbnailShell(bundle, index));
  thumbs.append(...thumbButtons);
  const thumbObserver = new IntersectionObserver((entries) => {
    if (scope.signal.aborted) return;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      thumbObserver.unobserve(entry.target);
      const button = entry.target as HTMLButtonElement;
      renderThumbnail(button, bundle, Number(button.dataset.page));
    }
  }, { root: thumbs, rootMargin: "300px" });
  const observeThumbs = (): void => {
    for (const button of thumbButtons) {
      if (button.dataset.rendered !== "true") thumbObserver.observe(button);
    }
  };
  observeThumbs();

  function goTo(index: number): void {
    if (scope.signal.aborted) return;
    current = Math.max(0, Math.min(bundle.scene.pages.length - 1, index));
    frame.setPage(bundle.scene.pages[current]!.id);
    count.textContent = `${String(current + 1).padStart(2, "0")} / ${String(entry.pages).padStart(2, "0")}`;
    thumbButtons.forEach((button, buttonIndex) => {
      const active = buttonIndex === current;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-current", active ? "page" : "false");
    });
    const activeThumb = thumbButtons[current]!;
    activeThumb.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    history.replaceState(null, "", `${location.pathname}${location.search}#page=${current + 1}`);
    wake();
  }

  function wake(): void {
    if (scope.signal.aborted) return;
    shell.classList.remove("is-idle");
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => shell.classList.add("is-idle"), 2600);
  }

  function wakePresenter(): void {
    if (scope.signal.aborted) return;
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
    if (presenting || scope.signal.aborted) return;
    presenting = true;
    presenterIndex = current;
    const token = ++presentationToken;
    shell.classList.add("is-presenting");
    presenter.hidden = false;
    presenterLoading.hidden = false;
    updatePresenterMeta();
    wakePresenter();
    try {
      const nextFrame = await SceneFrame.mount(presenterMain, bundle, bundle.scene.pages[presenterIndex]!.id, {
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
        signal: scope.signal,
      });
      if (scope.signal.aborted || !presenting || token !== presentationToken) {
        nextFrame.destroy();
        return;
      }
      if (suspended) nextFrame.suspend();
      presenterFrame = nextFrame;
      presenterLoading.hidden = true;
      presenterStage.focus();
    } catch (error) {
      if (scope.signal.aborted) return;
      presenting = false;
      presentationToken++;
      presenter.hidden = true;
      shell.classList.remove("is-presenting");
      console.error("Failed to start presentation", error);
    }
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
    if (!scope.signal.aborted) goTo(presenterIndex);
  }

  async function toggleBrowserFullscreen(): Promise<void> {
    if (scope.signal.aborted) return;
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

  root.querySelector("[data-prev]")?.addEventListener("click", () => goTo(current - 1), { signal: scope.signal });
  root.querySelector("[data-next]")?.addEventListener("click", () => goTo(current + 1), { signal: scope.signal });
  root.querySelector("[data-zoom-in]")?.addEventListener("click", () => { frame.zoomBy(1.15); wake(); }, { signal: scope.signal });
  root.querySelector("[data-zoom-out]")?.addEventListener("click", () => { frame.zoomBy(1 / 1.15); wake(); }, { signal: scope.signal });
  root.querySelector("[data-fit]")?.addEventListener("click", () => { frame.fit(); wake(); }, { signal: scope.signal });
  root.querySelector("[data-present]")?.addEventListener("click", () => { void startPresentation(); }, { signal: scope.signal });
  root.querySelector("[data-presenter-prev]")?.addEventListener("click", () => presenterGoTo(presenterIndex - 1), { signal: scope.signal });
  root.querySelector("[data-presenter-next]")?.addEventListener("click", () => presenterGoTo(presenterIndex + 1), { signal: scope.signal });
  root.querySelector("[data-presenter-fullscreen]")?.addEventListener("click", () => { void toggleBrowserFullscreen(); }, { signal: scope.signal });
  root.querySelector("[data-presenter-exit]")?.addEventListener("click", () => { void stopPresentation(); }, { signal: scope.signal });
  thumbs.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-page]");
    if (button) goTo(Number(button.dataset.page));
  }, { signal: scope.signal });
  stage.addEventListener("pointermove", wake, { signal: scope.signal });
  presenterStage.addEventListener("pointermove", wakePresenter, { signal: scope.signal });
  presenterStage.addEventListener("pointerdown", onPresenterPointer, { signal: scope.signal });
  presenterStage.addEventListener("wheel", onWheel, { passive: false, signal: scope.signal });
  window.addEventListener("resize", onResize, { signal: scope.signal });
  document.addEventListener("keydown", onKeyDown, { signal: scope.signal });
  document.addEventListener("fullscreenchange", onFullscreenChange, { signal: scope.signal });
  scope.onDispose(() => window.clearTimeout(idleTimer));

  wake();
  const initialPage = Number(new URLSearchParams(location.hash.slice(1)).get("page") ?? 1);
  goTo(Number.isFinite(initialPage) && initialPage > 0 ? initialPage - 1 : 0);

  function onKeyDown(event: KeyboardEvent): void {
    if (isInteractiveTarget(event.target)) return;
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
    if (scope.signal.aborted) return;
    frame.setInsets(viewerInsets());
  }

  scope.onDispose(() => {
    presentationToken++;
    presenting = false;
    thumbObserver.disconnect();
    presenterFrame?.destroy();
    presenterFrame = null;
    frame.destroy();
    unbindTheme();
    root.replaceChildren();
  });

  return {
    destroy: () => scope.destroy(),
    suspend: () => {
      suspended = true;
      window.clearTimeout(idleTimer);
      thumbObserver.disconnect();
      frame.suspend();
      presenterFrame?.suspend();
    },
    resume: () => {
      if (scope.signal.aborted) return;
      suspended = false;
      frame.resume();
      presenterFrame?.resume();
      observeThumbs();
      onResize();
      wake();
    },
  };
}
