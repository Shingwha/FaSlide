import type { Scene } from "@faslide/core";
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

/** Register browser @font-face entries for every face in the scene. */
export async function loadSceneFonts(scene: Scene, resources: SceneResources = {}): Promise<void> {
  if (typeof document === "undefined" || typeof FontFace === "undefined") return;
  const tasks: Promise<unknown>[] = [];
  for (const face of Object.values(scene.assets.fonts)) {
    const url = resources.fonts?.[face.id];
    if (!url) continue;
    const key = `${face.family}|${face.weight}|${face.style}|${url}`;
    if (loadedFontKeys.has(key)) continue;
    loadedFontKeys.add(key);
    tasks.push((async () => {
      try {
        const bytes = await fetchFontBytes(url);
        const fontFace = new FontFace(face.family, bytes, {
          weight: String(face.weight),
          style: face.style,
          display: "swap",
        });
        (document.fonts as unknown as { add(face: FontFace): void }).add(fontFace);
        await fontFace.load();
      } catch {
        // Unsupported FontFace options or failed font loads keep the CSS fallback.
      }
    })());
  }
  await Promise.all(tasks);
  try {
    await document.fonts.ready;
  } catch {
    /* ignore */
  }
}
