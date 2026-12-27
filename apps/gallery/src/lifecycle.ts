export interface AppHandle {
  destroy(): void;
  suspend?(): void;
  resume?(): void;
}

export interface Suspendable {
  suspend(): void;
  resume(): void;
  destroy(): void;
}

export type AppFactory = (
  root: HTMLElement,
  signal: AbortSignal,
) => AppHandle | void | Promise<AppHandle | void>;

export interface LifecycleScope {
  readonly signal: AbortSignal;
  destroy(): void;
  onDispose(callback: () => void): void;
}

export function createLifecycleScope(parent?: AbortSignal): LifecycleScope {
  const controller = new AbortController();
  const disposers = new Set<() => void>();
  let destroyed = false;

  const destroy = (): void => {
    if (destroyed) return;
    destroyed = true;
    controller.abort();
    for (const dispose of [...disposers]) {
      try {
        dispose();
      } catch {
        // One failed disposer must not prevent the remaining cleanup.
      }
    }
    disposers.clear();
    parent?.removeEventListener("abort", destroy);
  };

  parent?.addEventListener("abort", destroy, { once: true });
  if (parent?.aborted) destroy();

  return {
    signal: controller.signal,
    destroy,
    onDispose(callback: () => void): void {
      if (destroyed) {
        callback();
        return;
      }
      disposers.add(callback);
    },
  };
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException("Operation aborted", "AbortError");
}

function showFatalError(root: HTMLElement, error: unknown): void {
  root.replaceChildren();
  const box = document.createElement("div");
  box.className = "fatal-error";
  const title = document.createElement("h1");
  title.textContent = "Unable to load FaSlide Gallery";
  const message = document.createElement("p");
  message.textContent = error instanceof Error ? error.message : String(error);
  const link = document.createElement("a");
  link.href = "./";
  link.textContent = "Return to gallery";
  box.append(title, message, link);
  root.appendChild(box);
}

export function mountApp(root: HTMLElement, factory: AppFactory): void {
  const scope = createLifecycleScope();
  let handle: AppHandle | null = null;
  let disposed = false;
  let suspended = false;

  const onPageHide = (event: PageTransitionEvent): void => {
    if (event.persisted) {
      suspended = true;
      handle?.suspend?.();
      return;
    }
    disposed = true;
    scope.destroy();
    handle?.destroy();
    handle = null;
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
  };

  const onPageShow = (event: PageTransitionEvent): void => {
    if (!event.persisted) return;
    suspended = false;
    handle?.resume?.();
  };

  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);

  Promise.resolve()
    .then(() => factory(root, scope.signal))
    .then((result) => {
      const next = result ?? null;
      if (disposed) {
        next?.destroy();
        return;
      }
      handle = next;
      if (suspended) handle?.suspend?.();
    })
    .catch((error) => {
      if (disposed) return;
      scope.destroy();
      console.error(error);
      showFatalError(root, error);
    });
}
