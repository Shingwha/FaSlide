import { renderScenePage } from "@faslide/scene-web";
import type { Suspendable } from "../lifecycle";
import type { SceneBundle } from "../types";
import { normalizeWheelDelta } from "./input/wheel";
import { pad2 } from "./view";

const THUMBNAIL_MAX_WIDTH = 104;
const THUMBNAIL_MAX_HEIGHT = 64;

export interface FilmstripOptions {
  container: HTMLElement;
  bundle: SceneBundle;
  onSelect(index: number): void;
  signal: AbortSignal;
}

export interface Filmstrip extends Suspendable {
  setActive(index: number): void;
  /** Scrolls the strip horizontally; returns false when the strip has no overflow to consume the wheel. */
  scrollByWheel(event: WheelEvent): boolean;
}

function thumbnailSize(size: { width: number; height: number }): { width: number; height: number; scale: number } {
  const scale = Math.min(THUMBNAIL_MAX_WIDTH / size.width, THUMBNAIL_MAX_HEIGHT / size.height);
  return { width: size.width * scale, height: size.height * scale, scale };
}

function thumbnailShell(bundle: SceneBundle, index: number): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "filmstrip-item";
  button.dataset.page = String(index);
  button.setAttribute("aria-label", `Go to page ${index + 1}`);
  const viewport = document.createElement("span");
  viewport.className = "filmstrip-viewport";
  const { width, height } = thumbnailSize(bundle.scene.size);
  button.style.width = `${width}px`;
  button.style.height = `${height}px`;
  viewport.style.width = `${width}px`;
  viewport.style.height = `${height}px`;
  button.appendChild(viewport);
  const label = document.createElement("span");
  label.className = "filmstrip-label";
  label.textContent = pad2(index + 1);
  button.appendChild(label);
  return button;
}

function renderThumbnail(button: HTMLButtonElement, bundle: SceneBundle, index: number): void {
  if (button.dataset.rendered === "true") return;
  const page = bundle.scene.pages[index]!;
  const viewport = button.querySelector<HTMLElement>(".filmstrip-viewport")!;
  const { scale } = thumbnailSize(bundle.scene.size);
  const pageElement = renderScenePage(bundle.scene, page, bundle.resources);
  pageElement.style.position = "absolute";
  pageElement.style.left = "0";
  pageElement.style.top = "0";
  pageElement.style.transform = `scale(${scale})`;
  pageElement.style.transformOrigin = "top left";
  viewport.replaceChildren(pageElement);
  button.dataset.rendered = "true";
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

export function createFilmstrip(options: FilmstripOptions): Filmstrip {
  const { container, bundle, signal } = options;
  const buttons = bundle.scene.pages.map((_, index) => thumbnailShell(bundle, index));
  container.append(...buttons);

  const observer = new IntersectionObserver((entries) => {
    if (signal.aborted) return;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      const button = entry.target as HTMLButtonElement;
      renderThumbnail(button, bundle, Number(button.dataset.page));
    }
  }, { root: container, rootMargin: "300px" });

  const observePending = (): void => {
    for (const button of buttons) {
      if (button.dataset.rendered !== "true") observer.observe(button);
    }
  };

  const onClick = (event: Event): void => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-page]");
    if (button) options.onSelect(Number(button.dataset.page));
  };
  container.addEventListener("click", onClick, { signal });
  observePending();

  let active = -1;

  return {
    setActive(index: number): void {
      if (index === active) return;
      active = index;
      buttons.forEach((button, buttonIndex) => {
        const current = buttonIndex === index;
        button.classList.toggle("is-active", current);
        button.setAttribute("aria-current", current ? "page" : "false");
      });
      const button = buttons[index];
      if (!button) return;
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused.classList.contains("filmstrip-item")) {
        button.focus({ preventScroll: true });
      }
      button.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "nearest",
        inline: "nearest",
      });
    },
    scrollByWheel(event: WheelEvent): boolean {
      if (!(event.target instanceof Node) || !container.contains(event.target)) return false;
      if (event.ctrlKey || event.metaKey) return false;
      if (container.scrollWidth <= container.clientWidth + 1) return false;
      const { x, y } = normalizeWheelDelta(event, container.clientWidth);
      const delta = x + y;
      if (delta === 0) return false;
      event.preventDefault();
      container.scrollLeft += delta;
      return true;
    },
    suspend(): void {
      observer.disconnect();
    },
    resume(): void {
      if (signal.aborted) return;
      observePending();
    },
    destroy(): void {
      observer.disconnect();
      container.removeEventListener("click", onClick);
      container.replaceChildren();
    },
  };
}
