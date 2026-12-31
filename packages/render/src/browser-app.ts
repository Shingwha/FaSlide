import type { Scene } from "@faslide/ir";
import { loadSceneFonts, SceneRenderer } from "@faslide/scene-web";
import "@faslide/scene-web/styles.css";

interface RenderPayload {
  scene: Scene;
  resources: { fonts?: Record<string, string>; images?: Record<string, string> };
}

declare global {
  interface Window {
    __FASLIDE_RENDER__?: RenderPayload;
    __FASLIDE_READY__?: boolean;
    __FASLIDE_ERROR__?: string;
  }
}

async function main(): Promise<void> {
  const payload = window.__FASLIDE_RENDER__;
  const root = document.getElementById("root");
  if (!payload) throw new Error("Missing render payload.");
  if (!root) throw new Error("Missing render root.");
  await loadSceneFonts(payload.scene, payload.resources);
  const renderer = new SceneRenderer(payload.scene, payload.resources, { loadFonts: false });
  for (const page of payload.scene.pages) root.appendChild(renderer.getPage(page.id));
  await document.fonts.ready;
  await Promise.all(Array.from(document.images, (image) => image.decode().catch(() => undefined)));
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  window.__FASLIDE_READY__ = true;
}

main().catch((error: unknown) => {
  window.__FASLIDE_ERROR__ = error instanceof Error ? error.stack ?? error.message : String(error);
});
