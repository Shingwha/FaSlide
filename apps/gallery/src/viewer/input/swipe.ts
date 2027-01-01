export interface SwipePoint {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  button?: number;
  clientX: number;
  clientY: number;
}

export interface SwipeRecognizerOptions {
  onSwipe(direction: 1 | -1): void;
  threshold?: number;
  maxDuration?: number;
  dominance?: number;
  now?: () => number;
}

export interface SwipeRecognizer {
  down(point: SwipePoint): void;
  up(point: SwipePoint): void;
  cancel(point: SwipePoint): void;
  reset(): void;
}

const DEFAULT_THRESHOLD = 48;
const DEFAULT_MAX_DURATION = 800;
const DEFAULT_DOMINANCE = 1.5;

export function createSwipeRecognizer(options: SwipeRecognizerOptions): SwipeRecognizer {
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  const maxDuration = options.maxDuration ?? DEFAULT_MAX_DURATION;
  const dominance = options.dominance ?? DEFAULT_DOMINANCE;
  const now = options.now ?? (() => performance.now());
  let start: { id: number; x: number; y: number; at: number } | null = null;

  return {
    down(point) {
      if (point.pointerType === "mouse" || !point.isPrimary) return;
      if (point.button !== undefined && point.button !== 0) return;
      start = { id: point.pointerId, x: point.clientX, y: point.clientY, at: now() };
    },
    up(point) {
      if (!start || start.id !== point.pointerId) return;
      const gesture = start;
      start = null;
      const dx = point.clientX - gesture.x;
      const dy = point.clientY - gesture.y;
      if (now() - gesture.at > maxDuration) return;
      if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * dominance) return;
      options.onSwipe(dx < 0 ? 1 : -1);
    },
    cancel(point) {
      if (start?.id === point.pointerId) start = null;
    },
    reset() {
      start = null;
    },
  };
}
