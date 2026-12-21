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
  padding?: number;
  insets?: Partial<SceneFrameInsets>;
  onScale?: (scale: number) => void;
  signal?: AbortSignal;
}

export class SceneFrame {
  private readonly renderer: SceneRenderer;
  private readonly host: HTMLElement;
  private readonly bundle: SceneBundle;
  private readonly observer: ResizeObserver;
  private insets: SceneFrameInsets;
  private readonly onScale?: (scale: number) => void;
  private pageId: string;
  private scale = 1;
  private destroyed = false;

  private constructor(host: HTMLElement, bundle: SceneBundle, pageId: string, options: SceneFrameOptions) {
    this.host = host;
    this.bundle = bundle;
    this.pageId = pageId;
    const padding = Math.max(0, options.padding ?? 0);
    this.insets = {
      top: Math.max(0, options.insets?.top ?? padding),
      right: Math.max(0, options.insets?.right ?? padding),
      bottom: Math.max(0, options.insets?.bottom ?? padding),
      left: Math.max(0, options.insets?.left ?? padding),
    };
    this.onScale = options.onScale;
    this.renderer = createSceneRenderer(bundle.scene, bundle.resources as SceneResources, { loadFonts: false });
    host.classList.add("scene-frame");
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
    this.insets = {
      top: Math.max(0, insets.top ?? this.insets.top),
      right: Math.max(0, insets.right ?? this.insets.right),
      bottom: Math.max(0, insets.bottom ?? this.insets.bottom),
      left: Math.max(0, insets.left ?? this.insets.left),
    };
    this.fit();
  }

  fit(): void {
    if (this.destroyed) return;
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!width || !height) return;
    const availableWidth = Math.max(1, width - this.insets.left - this.insets.right);
    const availableHeight = Math.max(1, height - this.insets.top - this.insets.bottom);
    this.scale = Math.min(availableWidth / this.bundle.scene.size.width, availableHeight / this.bundle.scene.size.height);
    this.apply();
  }

  setScale(scale: number): void {
    if (this.destroyed) return;
    this.scale = Math.max(0.05, Math.min(4, scale));
    this.apply();
  }

  zoomBy(factor: number): void {
    if (this.destroyed) return;
    this.setScale(this.scale * factor);
  }

  getScale(): number {
    return this.scale;
  }

  private apply(): void {
    if (this.destroyed) return;
    const page = this.renderer.getPage(this.pageId);
    const width = this.bundle.scene.size.width * this.scale;
    const height = this.bundle.scene.size.height * this.scale;
    const availableWidth = Math.max(1, this.host.clientWidth - this.insets.left - this.insets.right);
    const availableHeight = Math.max(1, this.host.clientHeight - this.insets.top - this.insets.bottom);
    page.style.position = "absolute";
    page.style.left = `${this.insets.left + Math.max(0, (availableWidth - width) / 2)}px`;
    page.style.top = `${this.insets.top + Math.max(0, (availableHeight - height) / 2)}px`;
    page.style.transform = `scale(${this.scale})`;
    page.style.transformOrigin = "top left";
    this.onScale?.(this.scale);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.observer.disconnect();
    this.renderer.destroy();
    this.host.classList.remove("scene-frame");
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
