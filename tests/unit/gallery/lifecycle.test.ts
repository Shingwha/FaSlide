// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createLifecycleScope, mountApp, type AppHandle } from "../../../apps/gallery/src/lifecycle";

function transition(type: "pagehide" | "pageshow", persisted: boolean): PageTransitionEvent {
  const event = new Event(type) as PageTransitionEvent;
  Object.defineProperty(event, "persisted", { value: persisted });
  return event;
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

afterEach(() => {
  window.dispatchEvent(transition("pagehide", false));
  document.body.replaceChildren();
});

describe("Gallery lifecycle", () => {
  it("aborts child scopes and disposes once", () => {
    const parent = new AbortController();
    const scope = createLifecycleScope(parent.signal);
    const dispose = vi.fn();
    scope.onDispose(dispose);
    parent.abort();
    scope.destroy();
    expect(scope.signal.aborted).toBe(true);
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it("suspends and resumes without destroying bfcache DOM", async () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    let mounted!: (handle: AppHandle) => void;
    const ready = new Promise<AppHandle>((resolve) => { mounted = resolve; });
    const handle: AppHandle = { destroy: vi.fn(), suspend: vi.fn(), resume: vi.fn() };
    let signal: AbortSignal | undefined;
    mountApp(root, (_root, nextSignal) => {
      signal = nextSignal;
      return ready;
    });
    mounted(handle);
    await flush();

    window.dispatchEvent(transition("pagehide", true));
    expect(handle.suspend).toHaveBeenCalledTimes(1);
    expect(handle.destroy).not.toHaveBeenCalled();
    expect(signal?.aborted).toBe(false);

    window.dispatchEvent(transition("pageshow", true));
    expect(handle.resume).toHaveBeenCalledTimes(1);

    window.dispatchEvent(transition("pagehide", false));
    expect(handle.destroy).toHaveBeenCalledTimes(1);
    expect(signal?.aborted).toBe(true);
  });

  it("destroys a handle that resolves after the page already left", async () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    let resolveMount!: (handle: AppHandle) => void;
    const pending = new Promise<AppHandle>((resolve) => { resolveMount = resolve; });
    const handle: AppHandle = { destroy: vi.fn() };
    let signal: AbortSignal | undefined;
    mountApp(root, (_root, nextSignal) => {
      signal = nextSignal;
      return pending;
    });

    window.dispatchEvent(transition("pagehide", false));
    resolveMount(handle);
    await flush();
    expect(signal?.aborted).toBe(true);
    expect(handle.destroy).toHaveBeenCalledTimes(1);
  });
});
