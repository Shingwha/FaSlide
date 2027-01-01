import { siteUrl } from "../deck-source";
import { escapeHtml } from "../html";
import type { SceneFrameInsets } from "../scene-frame";
import { themeToggleHtml } from "../theme";
import type { GalleryEntry } from "../types";

const ICONS = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7Z" fill="currentColor" stroke="none"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
  fullscreen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/></svg>',
  exit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

export interface ViewerRefs {
  shell: HTMLElement;
  top: HTMLElement;
  stage: HTMLElement;
  main: HTMLElement;
  loading: HTMLElement;
  bottom: HTMLElement;
  thumbs: HTMLElement;
  count: HTMLElement;
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
  present: HTMLButtonElement;
  presenter: HTMLElement;
  presenterStage: HTMLElement;
  presenterMain: HTMLElement;
  presenterLoading: HTMLElement;
  presenterCount: HTMLElement;
  presenterProgress: HTMLElement;
  presenterPrev: HTMLButtonElement;
  presenterNext: HTMLButtonElement;
  presenterFullscreen: HTMLButtonElement;
  presenterExit: HTMLButtonElement;
}

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function viewerHtml(entry: GalleryEntry, total: number): string {
  return `
    <div class="viewer-shell" data-viewer>
      <header class="viewer-top">
        <a class="viewer-back" href="./">← Gallery</a>
        <div class="viewer-title">
          <strong>${escapeHtml(entry.title)}</strong>
          <span>${total} pages · ${formatBytes(entry.pptxBytes)}</span>
        </div>
        <div class="viewer-actions">
          <a class="export-button" href="${escapeHtml(siteUrl(entry.pptx))}" download="${escapeHtml(entry.id)}.pptx">Export PPTX ↓</a>
          ${themeToggleHtml()}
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
          <button type="button" class="icon-button" data-prev aria-label="Previous page" title="Previous page (←)">${ICONS.prev}</button>
          <span class="page-count" data-count aria-live="polite">01 / ${pad2(total)}</span>
          <button type="button" class="icon-button" data-next aria-label="Next page" title="Next page (→)">${ICONS.next}</button>
        </div>
      </footer>
      <div class="presenter" data-presenter hidden>
        <div class="presenter-progress" aria-hidden="true"><i data-presenter-progress></i></div>
        <main class="presenter-stage" data-presenter-stage tabindex="-1" aria-label="Presentation">
          <div class="presenter-canvas" data-presenter-main></div>
          <div class="presenter-loading" data-presenter-loading>Loading presentation…</div>
        </main>
        <div class="presenter-controls">
          <button type="button" class="presenter-button" data-presenter-prev aria-label="Previous page" title="Previous page (←)">${ICONS.prev}</button>
          <span class="presenter-count" data-presenter-count aria-live="polite">01 / ${pad2(total)}</span>
          <button type="button" class="presenter-button" data-presenter-next aria-label="Next page" title="Next page (→)">${ICONS.next}</button>
          <button type="button" class="presenter-button" data-presenter-fullscreen aria-label="Toggle browser fullscreen" aria-pressed="false" title="Browser fullscreen (F)">${ICONS.fullscreen}</button>
          <button type="button" class="presenter-button" data-presenter-exit aria-label="Exit presentation" title="Exit presentation (Esc)">${ICONS.exit}</button>
        </div>
      </div>
    </div>`;
}

function must<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Viewer markup is missing: ${selector}`);
  return element;
}

export function queryViewerRefs(root: HTMLElement): ViewerRefs {
  return {
    shell: must(root, "[data-viewer]"),
    top: must(root, ".viewer-top"),
    stage: must(root, "[data-stage]"),
    main: must(root, "[data-main]"),
    loading: must(root, "[data-loading]"),
    bottom: must(root, ".viewer-bottom"),
    thumbs: must(root, "[data-thumbs]"),
    count: must(root, "[data-count]"),
    prev: must(root, "[data-prev]"),
    next: must(root, "[data-next]"),
    present: must(root, "[data-present]"),
    presenter: must(root, "[data-presenter]"),
    presenterStage: must(root, "[data-presenter-stage]"),
    presenterMain: must(root, "[data-presenter-main]"),
    presenterLoading: must(root, "[data-presenter-loading]"),
    presenterCount: must(root, "[data-presenter-count]"),
    presenterProgress: must(root, "[data-presenter-progress]"),
    presenterPrev: must(root, "[data-presenter-prev]"),
    presenterNext: must(root, "[data-presenter-next]"),
    presenterFullscreen: must(root, "[data-presenter-fullscreen]"),
    presenterExit: must(root, "[data-presenter-exit]"),
  };
}

export function measureViewerInsets(shell: HTMLElement, top: HTMLElement, bottom: HTMLElement): SceneFrameInsets {
  const style = getComputedStyle(shell);
  const gap = Number.parseFloat(style.getPropertyValue("--viewer-gap")) || 0;
  const insetX = Number.parseFloat(style.getPropertyValue("--viewer-inset-x")) || 0;
  return {
    top: top.offsetHeight + gap,
    right: insetX,
    bottom: bottom.offsetHeight + gap,
    left: insetX,
  };
}
