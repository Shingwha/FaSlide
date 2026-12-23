import { loadCoverBundle, loadManifest } from "./deck-source";
import { escapeHtml } from "./html";
import { createLifecycleScope, throwIfAborted, type AppHandle } from "./lifecycle";
import { SceneFrame } from "./scene-frame";
import { bindThemeControls } from "./theme";
import type { GalleryEntry } from "./types";

function cardHtml(entry: GalleryEntry): string {
  const tags = entry.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
  return `
    <a class="deck-card" href="deck/${encodeURIComponent(entry.id)}/" data-kind="${entry.kind}" aria-label="Open ${escapeHtml(entry.title)}">
      <div class="deck-card-cover loading" data-cover="${escapeHtml(entry.id)}">
        <div class="deck-card-canvas" data-canvas="${escapeHtml(entry.id)}"></div>
        <span class="deck-card-open" aria-hidden="true">↗</span>
      </div>
      <div class="deck-card-meta">
        <div class="deck-card-title-row">
          <h3>${escapeHtml(entry.title)}</h3>
          <span>${entry.pages} ${entry.pages === 1 ? "page" : "pages"} · ${entry.size.width}×${entry.size.height}</span>
        </div>
        <div class="deck-card-tags">${tags}</div>
      </div>
    </a>`;
}

export async function mountGallery(root: HTMLElement, signal: AbortSignal): Promise<AppHandle> {
  const scope = createLifecycleScope(signal);
  const manifest = await loadManifest(scope.signal);
  throwIfAborted(scope.signal);
  document.title = "FaSlide Gallery";
  root.innerHTML = `
    <div class="gallery-shell">
      <header class="site-header">
        <div class="site-header-inner">
          <a class="wordmark" href="./">FaSlide<span>Gallery</span></a>
          <nav aria-label="Primary">
            <button type="button" class="theme-toggle" data-theme-toggle aria-label="Switch theme">
              <svg class="theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4-1.4"/></svg>
              <svg class="theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
            </button>
            <a href="https://github.com/Shingwha/FaSlide" target="_blank" rel="noreferrer">GitHub ↗</a>
          </nav>
        </div>
      </header>
      <main class="gallery-main">
        <section class="gallery-masthead">
          <h1>Presentations,<br><em>not templates.</em></h1>
          <p>Native editable decks compiled from TypeScript.</p>
        </section>
        <section id="work" class="work-section" aria-labelledby="work-title">
          <h2 id="work-title" class="visually-hidden">All work</h2>
          <div class="deck-grid" data-grid>${manifest.entries.map(cardHtml).join("")}</div>
          ${manifest.entries.length ? "" : `<div class="empty-state"><p>No decks yet.</p></div>`}
        </section>
      </main>
    </div>`;

  const unbindTheme = bindThemeControls(root, scope.signal);
  const frames = new Map<HTMLElement, SceneFrame>();
  let suspended = false;
  const covers = new IntersectionObserver((entries) => {
    if (scope.signal.aborted) return;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      covers.unobserve(entry.target);
      const canvas = entry.target as HTMLElement;
      const id = canvas.dataset.canvas;
      const deck = manifest.entries.find((item) => item.id === id);
      if (deck) void mountCover(canvas, deck);
    }
  }, { rootMargin: "300px" });

  async function mountCover(canvas: HTMLElement, entry: GalleryEntry): Promise<void> {
    if (scope.signal.aborted || !canvas.isConnected) return;
    try {
      const bundle = await loadCoverBundle(entry, scope.signal);
      throwIfAborted(scope.signal);
      if (!canvas.isConnected) return;
      const frame = await SceneFrame.mount(canvas, bundle, entry.coverPageId, { signal: scope.signal });
      if (scope.signal.aborted || !canvas.isConnected) {
        frame.destroy();
        return;
      }
      if (suspended) frame.suspend();
      frames.set(canvas, frame);
      canvas.closest(".loading")?.classList.remove("loading");
    } catch (error) {
      if (scope.signal.aborted) return;
      canvas.closest(".loading")?.classList.remove("loading");
      canvas.textContent = "Preview unavailable";
      console.error(`Failed to mount cover for ${entry.id}`, error);
    }
  }

  const observeCovers = (): void => {
    root.querySelectorAll<HTMLElement>("[data-canvas]").forEach((canvas) => {
      if (!frames.has(canvas)) covers.observe(canvas);
    });
  };
  observeCovers();

  scope.onDispose(() => {
    covers.disconnect();
    for (const frame of frames.values()) frame.destroy();
    frames.clear();
    unbindTheme();
    root.replaceChildren();
  });

  return {
    destroy: () => scope.destroy(),
    suspend: () => {
      suspended = true;
      covers.disconnect();
      for (const frame of frames.values()) frame.suspend();
    },
    resume: () => {
      if (scope.signal.aborted) return;
      suspended = false;
      for (const frame of frames.values()) frame.resume();
      observeCovers();
    },
  };
}
