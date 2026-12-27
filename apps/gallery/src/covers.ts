import { loadCoverBundle } from "./deck-source";
import { throwIfAborted, type Suspendable } from "./lifecycle";
import { SceneFrame } from "./scene-frame";
import type { GalleryEntry } from "./types";

export interface CoverLoader extends Suspendable {
  observe(): void;
}

export function createCoverLoader(root: ParentNode, entries: GalleryEntry[], signal: AbortSignal): CoverLoader {
  const frames = new Map<HTMLElement, SceneFrame>();
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  let suspended = false;

  const observer = new IntersectionObserver((records) => {
    if (signal.aborted) return;
    for (const record of records) {
      if (!record.isIntersecting) continue;
      observer.unobserve(record.target);
      const canvas = record.target as HTMLElement;
      const entry = byId.get(canvas.dataset.canvas ?? "");
      if (entry) void mountCover(canvas, entry);
    }
  }, { rootMargin: "300px" });

  async function mountCover(canvas: HTMLElement, entry: GalleryEntry): Promise<void> {
    if (signal.aborted || !canvas.isConnected) return;
    const cover = canvas.closest(".loading");
    try {
      const bundle = await loadCoverBundle(entry, signal);
      throwIfAborted(signal);
      if (!canvas.isConnected) return;
      const frame = await SceneFrame.mount(canvas, bundle, entry.coverPageId, { signal });
      if (signal.aborted || !canvas.isConnected) {
        frame.destroy();
        return;
      }
      if (suspended) frame.suspend();
      frames.set(canvas, frame);
    } catch (error) {
      if (signal.aborted) return;
      canvas.textContent = "Preview unavailable";
      console.error(`Failed to mount cover for ${entry.id}`, error);
    } finally {
      cover?.classList.remove("loading");
    }
  }

  const observe = (): void => {
    if (signal.aborted) return;
    root.querySelectorAll<HTMLElement>("[data-canvas]").forEach((canvas) => {
      if (!frames.has(canvas)) observer.observe(canvas);
    });
  };

  return {
    observe,
    suspend: () => {
      suspended = true;
      observer.disconnect();
      for (const frame of frames.values()) frame.suspend();
    },
    resume: () => {
      if (signal.aborted) return;
      suspended = false;
      for (const frame of frames.values()) frame.resume();
      observe();
    },
    destroy: () => {
      observer.disconnect();
      for (const frame of frames.values()) frame.destroy();
      frames.clear();
    },
  };
}
