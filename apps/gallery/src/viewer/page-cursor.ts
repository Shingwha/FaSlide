export interface PageCursor {
  readonly index: number;
  goTo(index: number): void;
  step(delta: number): void;
  first(): void;
  last(): void;
  subscribe(listener: (index: number) => void): () => void;
}

function clampIndex(index: number, count: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(count - 1, Math.trunc(index)));
}

export function createPageCursor(count: number, initial = 0): PageCursor {
  const total = Math.max(1, Math.trunc(count));
  let current = clampIndex(initial, total);
  const listeners = new Set<(index: number) => void>();

  const goTo = (index: number): void => {
    const next = clampIndex(index, total);
    if (next === current) return;
    current = next;
    for (const listener of [...listeners]) listener(current);
  };

  return {
    get index() {
      return current;
    },
    goTo,
    step: (delta) => goTo(current + delta),
    first: () => goTo(0),
    last: () => goTo(total - 1),
    subscribe(listener) {
      listeners.add(listener);
      listener(current);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
