import type { Suspendable } from "./lifecycle";

// Cards sit in a CSS grid whose rows are 1px tall; each card spans its own height
// (cover + bottom padding, which carries the vertical gap), so the browser packs
// cards into the shortest column while preserving DOM order.
export function createMasonry(grid: HTMLElement): Suspendable {
  const cards = [...grid.querySelectorAll<HTMLElement>(".deck-card")];
  let state: "active" | "suspended" | "destroyed" = "active";
  let width = 0;

  const layout = (): void => {
    for (const card of cards) {
      const height = card.getBoundingClientRect().height;
      if (height > 0) card.style.setProperty("--masonry-span", String(Math.ceil(height)));
    }
  };

  const observer = new ResizeObserver(() => {
    if (state !== "active" || grid.clientWidth === width) return;
    width = grid.clientWidth;
    layout();
  });

  const activate = (): void => {
    if (state !== "active") return;
    layout();
    width = grid.clientWidth;
    observer.observe(grid);
  };

  activate();
  void document.fonts.ready.then(activate);

  return {
    suspend: () => {
      if (state !== "active") return;
      state = "suspended";
      observer.disconnect();
    },
    resume: () => {
      if (state !== "suspended") return;
      state = "active";
      activate();
    },
    destroy: () => {
      state = "destroyed";
      observer.disconnect();
    },
  };
}
