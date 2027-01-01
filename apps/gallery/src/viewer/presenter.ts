import { SceneFrame } from "../scene-frame";
import type { SceneBundle } from "../types";
import { createIdleController } from "./idle";
import { createPageCursor } from "./page-cursor";
import { pad2, type ViewerRefs } from "./view";

const CONTROLS_IDLE_DELAY = 2600;

type FullscreenTarget = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export interface PresenterOptions {
  refs: ViewerRefs;
  bundle: SceneBundle;
  signal: AbortSignal;
  /** Invoked once whenever the presentation overlay closes, including failed starts. */
  onExit(index: number): void;
}

export interface Presenter {
  readonly active: boolean;
  start(index: number): Promise<void>;
  stop(): Promise<void>;
  next(): void;
  prev(): void;
  first(): void;
  last(): void;
  step(direction: 1 | -1): void;
  toggleFullscreen(): Promise<void>;
  suspend(): void;
  resume(): void;
  destroy(): void;
}

async function requestFullscreen(target: FullscreenTarget): Promise<boolean> {
  try {
    if (typeof target.requestFullscreen === "function") {
      await target.requestFullscreen();
      return true;
    }
    if (typeof target.webkitRequestFullscreen === "function") {
      await target.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // Try the next fullscreen target before falling back to the overlay.
  }
  return false;
}

export function createPresenter(options: PresenterOptions): Presenter {
  const { refs, bundle, signal } = options;
  const pages = bundle.scene.pages;
  const total = pages.length;
  const shell = refs.shell;
  const cursor = createPageCursor(total, 0);
  const controlsIdle = createIdleController({
    target: refs.presenter,
    idleClass: "is-idle",
    delay: CONTROLS_IDLE_DELAY,
  });

  let presenting = false;
  let suspended = false;
  let token = 0;
  let frame: SceneFrame | null = null;

  cursor.subscribe((index) => {
    refs.presenterCount.textContent = `${pad2(index + 1)} / ${pad2(total)}`;
    refs.presenterProgress.style.width = `${((index + 1) / total) * 100}%`;
    refs.presenterPrev.disabled = index === 0;
    refs.presenterNext.disabled = index === total - 1;
    if (presenting) {
      frame?.setPage(pages[index]!.id);
      controlsIdle.wake();
    }
  });

  function onFullscreenChange(): void {
    const fullscreen = Boolean(document.fullscreenElement);
    shell.classList.toggle("is-browser-fullscreen", fullscreen);
    refs.presenterFullscreen.setAttribute("aria-pressed", String(fullscreen));
  }

  async function toggleFullscreen(): Promise<void> {
    if (signal.aborted || !presenting) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    for (const target of [document.documentElement, shell]) {
      if (await requestFullscreen(target)) return;
    }
    console.warn("Browser fullscreen unavailable; presentation overlay remains active");
  }

  function wake(): void {
    if (presenting) controlsIdle.wake();
  }

  function teardown(): void {
    presenting = false;
    token++;
    frame?.destroy();
    frame = null;
    controlsIdle.suspend();
    refs.presenter.hidden = true;
    refs.presenter.classList.remove("is-idle");
    shell.classList.remove("is-presenting", "is-browser-fullscreen");
  }

  async function stop(): Promise<void> {
    if (!presenting) return;
    const index = cursor.index;
    teardown();
    if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
      await document.exitFullscreen().catch(() => {});
    }
    options.onExit(index);
  }

  async function start(index: number): Promise<void> {
    if (presenting || signal.aborted) return;
    presenting = true;
    const run = ++token;
    shell.classList.add("is-presenting");
    refs.presenter.hidden = false;
    refs.presenterLoading.hidden = false;
    controlsIdle.resume();
    cursor.goTo(index);
    try {
      const nextFrame = await SceneFrame.mount(refs.presenterMain, bundle, pages[cursor.index]!.id, {
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
        signal,
      });
      if (signal.aborted || !presenting || run !== token) {
        nextFrame.destroy();
        return;
      }
      if (suspended) nextFrame.suspend();
      frame = nextFrame;
      frame.setPage(pages[cursor.index]!.id);
      refs.presenterLoading.hidden = true;
      refs.presenterStage.focus();
      controlsIdle.wake();
    } catch (error) {
      if (signal.aborted) return;
      console.error("Failed to start presentation", error);
      if (run === token) {
        const failedAt = cursor.index;
        teardown();
        options.onExit(failedAt);
      }
    }
  }

  function onStagePointerDown(event: PointerEvent): void {
    if (!presenting) return;
    if (event.button !== 0 || !event.isPrimary) return;
    controlsIdle.wake();
    const rect = refs.presenterStage.getBoundingClientRect();
    if (event.clientX - rect.left < rect.width * 0.25) presenter.prev();
    else presenter.next();
  }

  const presenter: Presenter = {
    get active() {
      return presenting;
    },
    start,
    stop,
    next: () => cursor.step(1),
    prev: () => cursor.step(-1),
    first: () => cursor.first(),
    last: () => cursor.last(),
    step: (direction) => cursor.step(direction),
    toggleFullscreen,
    suspend: () => {
      suspended = true;
      frame?.suspend();
      controlsIdle.suspend();
    },
    resume: () => {
      if (signal.aborted) return;
      suspended = false;
      frame?.resume();
      if (presenting) controlsIdle.resume();
    },
    destroy: () => {
      teardown();
      controlsIdle.destroy();
    },
  };

  refs.presenterPrev.addEventListener("click", () => presenter.prev(), { signal });
  refs.presenterNext.addEventListener("click", () => presenter.next(), { signal });
  refs.presenterFullscreen.addEventListener("click", () => { void toggleFullscreen(); }, { signal });
  refs.presenterExit.addEventListener("click", () => { void stop(); }, { signal });
  refs.presenterStage.addEventListener("pointerdown", onStagePointerDown, { signal });
  refs.presenter.addEventListener("pointermove", wake, { signal });
  refs.presenter.addEventListener("pointerdown", wake, { signal });
  document.addEventListener("fullscreenchange", onFullscreenChange, { signal });

  return presenter;
}
