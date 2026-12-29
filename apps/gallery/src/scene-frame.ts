import { createSceneRenderer, loadSceneFonts, type SceneRenderer, type SceneResources } from "@faslide/scene-web";
import { throwIfAborted } from "./lifecycle";
import type { SceneBundle } from "./types";

export interface SceneFrameInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface SceneFrameOptions {
  insets?: Partial<SceneFrameInsets>;
  signal?: AbortSignal;
  /** Make the framed page text selectable (reading mode). */
  selectable?: boolean;
}

function resolveInsets(insets: Partial<SceneFrameInsets> | undefined, base: SceneFrameInsets): SceneFrameInsets {
  return {
    top: Math.max(0, insets?.top ?? base.top),
    right: Math.max(0, insets?.right ?? base.right),
    bottom: Math.max(0, insets?.bottom ?? base.bottom),
    left: Math.max(0, insets?.left ?? base.left),
  };
}

export class SceneFrame {
  private readonly renderer: SceneRenderer;
  private readonly host: HTMLElement;
  private readonly bundle: SceneBundle;
  private readonly observer: ResizeObserver;
  private insets: SceneFrameInsets;
  private pageId: string;
  private destroyed = false;

  private constructor(host: HTMLElement, bundle: SceneBundle, pageId: string, options: SceneFrameOptions) {
    this.host = host;
    this.bundle = bundle;
    this.pageId = pageId;
    this.insets = resolveInsets(options.insets, { top: 0, right: 0, bottom: 0, left: 0 });
    this.renderer = createSceneRenderer(bundle.scene, bundle.resources as SceneResources, {
      loadFonts: false,
      selectable: options.selectable === true,
    });
    this.observer = new ResizeObserver(() => this.fit());
    this.observer.observe(host);
    this.setPage(pageId);
  }

  static async mount(host: HTMLElement, bundle: SceneBundle, pageId: string, options: SceneFrameOptions = {}): Promise<SceneFrame> {
    await loadSceneFonts(bundle.scene, bundle.resources as SceneResources, options.signal);
    throwIfAborted(options.signal);
    return new SceneFrame(host, bundle, pageId, options);
  }

  setPage(pageId: string): void {
    if (this.destroyed) return;
    this.pageId = pageId;
    const page = this.renderer.getPage(pageId);
    this.host.replaceChildren(page);
    this.fit();
  }

  setInsets(insets: Partial<SceneFrameInsets>): void {
    if (this.destroyed) return;
    this.insets = resolveInsets(insets, this.insets);
    this.fit();
  }

  private fit(): void {
    if (this.destroyed) return;
    const hostWidth = this.host.clientWidth;
    const hostHeight = this.host.clientHeight;
    if (!hostWidth || !hostHeight) return;
    const availableWidth = Math.max(1, hostWidth - this.insets.left - this.insets.right);
    const availableHeight = Math.max(1, hostHeight - this.insets.top - this.insets.bottom);
    const { width, height } = this.bundle.scene.size;
    const scale = Math.min(availableWidth / width, availableHeight / height);
    const page = this.renderer.getPage(this.pageId);
    page.style.position = "absolute";
    page.style.left = `${this.insets.left + Math.max(0, (availableWidth - width * scale) / 2)}px`;
    page.style.top = `${this.insets.top + Math.max(0, (availableHeight - height * scale) / 2)}px`;
    page.style.transform = `scale(${scale})`;
    page.style.transformOrigin = "top left";
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.observer.disconnect();
    this.renderer.destroy();
    this.host.replaceChildren();
  }

  suspend(): void {
    if (this.destroyed) return;
    this.observer.disconnect();
  }

  resume(): void {
    if (this.destroyed) return;
    this.observer.observe(this.host);
    this.fit();
  }
}
