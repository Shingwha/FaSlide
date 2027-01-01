import { findEntry, loadManifest, loadSceneBundle } from "../deck-source";
import { createLifecycleScope, throwIfAborted, type AppHandle } from "../lifecycle";
import { SceneFrame } from "../scene-frame";
import { bindThemeControls } from "../theme";
import { createFilmstrip } from "./filmstrip";
import { createIdleController } from "./idle";
import { bindKeyboard, type KeyCommand } from "./input/keyboard";
import { createSwipeRecognizer } from "./input/swipe";
import { createWheelStepper } from "./input/wheel";
import { createPageCursor } from "./page-cursor";
import { createPresenter } from "./presenter";
import { measureViewerInsets, pad2, queryViewerRefs, viewerHtml } from "./view";

const CHROME_IDLE_DELAY = 2600;

function initialIndexFromHash(total: number): number {
  const raw = Number(new URLSearchParams(location.hash.slice(1)).get("page") ?? 1);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.max(0, Math.min(total - 1, Math.floor(raw) - 1));
}

function isChromeTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest(".viewer-top, .viewer-bottom"));
}

export async function mountViewer(root: HTMLElement, id: string, signal: AbortSignal): Promise<AppHandle> {
  const scope = createLifecycleScope(signal);
  const manifest = await loadManifest(scope.signal);
  throwIfAborted(scope.signal);
  const entry = findEntry(manifest, id);
  const bundle = await loadSceneBundle(entry, scope.signal);
  throwIfAborted(scope.signal);

  const pages = bundle.scene.pages;
  const total = pages.length;
  document.title = `${entry.title} · FaSlide Gallery`;
  root.innerHTML = viewerHtml(entry, total);
  const refs = queryViewerRefs(root);
  const unbindTheme = bindThemeControls(root, scope.signal);

  const measure = () => measureViewerInsets(refs.shell, refs.top, refs.bottom);
  const reading = createPageCursor(total, initialIndexFromHash(total));
  const frame = await SceneFrame.mount(refs.main, bundle, pages[reading.index]!.id, {
    insets: measure(),
    signal: scope.signal,
    selectable: true,
  });
  throwIfAborted(scope.signal);
  refs.loading.hidden = true;

  const filmstrip = createFilmstrip({
    container: refs.thumbs,
    bundle,
    onSelect: (index) => reading.goTo(index),
    signal: scope.signal,
  });

  let pointerInChrome = false;
  const chromeIdle = createIdleController({
    target: refs.shell,
    idleClass: "is-idle",
    delay: CHROME_IDLE_DELAY,
    isHeld: () => pointerInChrome || isChromeTarget(document.activeElement),
  });

  const wheel = createWheelStepper({
    onStep: (direction) => (presenter.active ? presenter.step(direction) : reading.step(direction)),
  });

  const presenter = createPresenter({
    refs,
    bundle,
    signal: scope.signal,
    onExit: (index) => {
      wheel.reset();
      chromeIdle.resume();
      reading.goTo(index);
    },
  });

  reading.subscribe((index) => {
    frame.setPage(pages[index]!.id);
    refs.count.textContent = `${pad2(index + 1)} / ${pad2(total)}`;
    refs.prev.disabled = index === 0;
    refs.next.disabled = index === total - 1;
    filmstrip.setActive(index);
    history.replaceState(null, "", `${location.pathname}${location.search}#page=${index + 1}`);
    chromeIdle.wake();
  });

  function startPresentation(): void {
    if (presenter.active) return;
    wheel.reset();
    chromeIdle.suspend();
    void presenter.start(reading.index);
  }

  function dispatch(command: KeyCommand): void {
    const presenting = presenter.active;
    switch (command) {
      case "next":
        if (presenting) presenter.next();
        else reading.step(1);
        break;
      case "prev":
        if (presenting) presenter.prev();
        else reading.step(-1);
        break;
      case "first":
        if (presenting) presenter.first();
        else reading.first();
        break;
      case "last":
        if (presenting) presenter.last();
        else reading.last();
        break;
      case "start":
        startPresentation();
        break;
      case "exit":
        void presenter.stop();
        break;
      case "fullscreen":
        void presenter.toggleFullscreen();
        break;
    }
  }

  bindKeyboard({
    host: document,
    signal: scope.signal,
    isPresenting: () => presenter.active,
    dispatch,
  });

  refs.shell.addEventListener("wheel", (event) => {
    if (filmstrip.scrollByWheel(event)) return;
    if (wheel.handle(event)) event.preventDefault();
  }, { passive: false, signal: scope.signal });

  const swipe = createSwipeRecognizer({
    onSwipe: (direction) => {
      if (!presenter.active) reading.step(direction);
    },
  });
  refs.stage.addEventListener("pointerdown", (event) => swipe.down(event), { signal: scope.signal });
  refs.stage.addEventListener("pointerup", (event) => swipe.up(event), { signal: scope.signal });
  refs.stage.addEventListener("pointercancel", (event) => swipe.cancel(event), { signal: scope.signal });

  refs.prev.addEventListener("click", () => reading.step(-1), { signal: scope.signal });
  refs.next.addEventListener("click", () => reading.step(1), { signal: scope.signal });
  refs.present.addEventListener("click", startPresentation, { signal: scope.signal });

  refs.shell.addEventListener("pointermove", (event) => {
    pointerInChrome = isChromeTarget(event.target);
    chromeIdle.wake();
  }, { signal: scope.signal });
  refs.shell.addEventListener("pointerdown", (event) => {
    pointerInChrome = isChromeTarget(event.target);
    chromeIdle.wake();
  }, { signal: scope.signal });
  refs.shell.addEventListener("pointerup", (event) => {
    if (event.pointerType === "mouse") return;
    pointerInChrome = false;
    chromeIdle.wake();
  }, { signal: scope.signal });
  refs.shell.addEventListener("pointerleave", () => {
    pointerInChrome = false;
    chromeIdle.wake();
  }, { signal: scope.signal });
  root.addEventListener("focusin", () => chromeIdle.wake(), { signal: scope.signal });
  root.addEventListener("focusout", () => {
    setTimeout(() => {
      if (!scope.signal.aborted) chromeIdle.wake();
    }, 0);
  }, { signal: scope.signal });

  window.addEventListener("resize", () => {
    if (!scope.signal.aborted) frame.setInsets(measure());
  }, { signal: scope.signal });

  chromeIdle.wake();

  scope.onDispose(() => {
    presenter.destroy();
    filmstrip.destroy();
    chromeIdle.destroy();
    frame.destroy();
    unbindTheme();
    root.replaceChildren();
  });

  return {
    destroy: () => scope.destroy(),
    suspend: () => {
      chromeIdle.suspend();
      filmstrip.suspend();
      frame.suspend();
      presenter.suspend();
    },
    resume: () => {
      if (scope.signal.aborted) return;
      frame.resume();
      filmstrip.resume();
      presenter.resume();
      chromeIdle.resume();
      frame.setInsets(measure());
    },
  };
}
