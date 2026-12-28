import type { Scene } from "@faslide/ir";

import { fetchFontBytes } from "./resource-cache";

export interface SceneResources {
  /** face id -> URL of the TTF asset */
  fonts?: Record<string, string>;
  /** image asset id (as referenced in Scene) -> URL */
  images?: Record<string, string>;
}

export interface SceneRendererOptions {
  /** Disable font loading (e.g. SSR/unit environments). */
  loadFonts?: boolean;
}

const loadedFontKeys = new Set<string>();
const fontTasks = new Map<string, Promise<void>>();

function quoteFontFamily(family: string): string {
  return `"${family.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\A ")}"`;
}

function sceneFontFamily(family: string): string {
  return `__faslide_scene_${family}__`;
}

export function fontFamilyCss(family: string): string {
  return `${quoteFontFamily(sceneFontFamily(family))}, ${quoteFontFamily(family)}`;
}

function abortable<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException("Operation aborted", "AbortError"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(new DOMException("Operation aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

function ensureFont(faceFamily: string, weight: number, style: string, url: string, key: string): Promise<void> {
  const existing = fontTasks.get(key);
  if (existing) return existing;
  const task = (async () => {
    const bytes = await fetchFontBytes(url);
    const fontFace = new FontFace(faceFamily, bytes, {
      weight: String(weight),
      style,
      display: "swap",
    });
    (document.fonts as unknown as { add(face: FontFace): void }).add(fontFace);
    await fontFace.load();
  })().catch((error) => {
    fontTasks.delete(key);
    loadedFontKeys.delete(key);
    throw error;
  });
  fontTasks.set(key, task);
  return task;
}

/** Register namespaced browser @font-face entries for every face in the scene. */
export async function loadSceneFonts(scene: Scene, resources: SceneResources = {}, signal?: AbortSignal): Promise<void> {
  if (typeof document === "undefined" || typeof FontFace === "undefined") return;
  const tasks: Promise<unknown>[] = [];
  for (const face of Object.values(scene.assets.fonts)) {
    const url = resources.fonts?.[face.id];
    if (!url) continue;
    const family = sceneFontFamily(face.family);
    const key = `${family}|${face.weight}|${face.style}|${url}`;
    if (loadedFontKeys.has(key)) continue;
    loadedFontKeys.add(key);
    tasks.push(ensureFont(family, face.weight, face.style, url, key).catch(() => undefined));
  }
  await abortable(Promise.all(tasks), signal);
  try {
    await abortable(document.fonts.ready, signal);
  } catch {
    /* ignore */
  }
}
