import { createCoverLoader } from "./covers";
import { loadManifest } from "./deck-source";
import { escapeHtml } from "./html";
import { createLifecycleScope, throwIfAborted, type AppHandle } from "./lifecycle";
import { createMasonry } from "./masonry";
import { bindThemeControls, themeToggleHtml } from "./theme";
import type { GalleryEntry } from "./types";

function cardHtml(entry: GalleryEntry): string {
  const tags = entry.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
  const ratio = (entry.size.width / entry.size.height).toFixed(6);
  const pages = `${entry.pages} ${entry.pages === 1 ? "page" : "pages"} · ${entry.size.width}×${entry.size.height}`;
  return `
    <a class="deck-card" href="deck/${encodeURIComponent(entry.id)}/" style="--ratio: ${ratio}" aria-label="Open ${escapeHtml(entry.title)}">
      <div class="deck-card-cover loading">
        <div class="deck-card-canvas" data-canvas="${escapeHtml(entry.id)}"></div>
        <span class="deck-card-open" aria-hidden="true">↗</span>
        <div class="deck-card-caption">
          <div class="deck-card-caption-row">
            <h3>${escapeHtml(entry.title)}</h3>
            <span>${pages}</span>
          </div>
          <div class="deck-card-tags">${tags}</div>
        </div>
      </div>
    </a>`;
}

function galleryHtml(entries: GalleryEntry[]): string {
  const body = entries.length
    ? `<div class="deck-grid" data-grid>${entries.map(cardHtml).join("")}</div>`
    : `<div class="empty-state"><p>No decks yet.</p></div>`;
  return `
    <div class="gallery-shell">
      <header class="site-header">
        <div class="site-header-inner">
          <a class="wordmark" href="./">FaSlide<span>Gallery</span></a>
          <nav aria-label="Primary">
            ${themeToggleHtml()}
            <a href="https://github.com/Shingwha/FaSlide" target="_blank" rel="noreferrer">GitHub ↗</a>
          </nav>
        </div>
      </header>
      <main class="gallery-main">
        <section class="gallery-masthead">
          <h1>Drawn in code,<br><em>editable in PowerPoint.</em></h1>
        </section>
        <section id="work" aria-labelledby="work-title">
          <h2 id="work-title" class="visually-hidden">All work</h2>
          ${body}
        </section>
      </main>
    </div>`;
}

export async function mountGallery(root: HTMLElement, signal: AbortSignal): Promise<AppHandle> {
  const scope = createLifecycleScope(signal);
  const manifest = await loadManifest(scope.signal);
  throwIfAborted(scope.signal);
  document.title = "FaSlide Gallery";
  root.innerHTML = galleryHtml(manifest.entries);

  const unbindTheme = bindThemeControls(root, scope.signal);
  const grid = root.querySelector<HTMLElement>("[data-grid]");
  const masonry = grid ? createMasonry(grid) : null;
  const covers = createCoverLoader(root, manifest.entries, scope.signal);
  covers.observe();

  scope.onDispose(() => {
    masonry?.destroy();
    covers.destroy();
    unbindTheme();
    root.replaceChildren();
  });

  return {
    destroy: () => scope.destroy(),
    suspend: () => {
      masonry?.suspend();
      covers.suspend();
    },
    resume: () => {
      if (scope.signal.aborted) return;
      masonry?.resume();
      covers.resume();
    },
  };
}
