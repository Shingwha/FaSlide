export interface WheelInput {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

export interface WheelStepperOptions {
  onStep(direction: 1 | -1): void;
  /** Normalized pixels that must accumulate before a page turn. */
  threshold?: number;
  /** Quiet time in milliseconds that ends the current wheel gesture. */
  gestureGap?: number;
  /** Minimum time in milliseconds between two page turns. */
  interval?: number;
  now?: () => number;
}

export interface WheelStepper {
  /** Returns true when the event was consumed and the caller should prevent default. */
  handle(event: WheelInput): boolean;
  reset(): void;
}

const DEFAULT_THRESHOLD = 36;
const DEFAULT_GESTURE_GAP = 120;
const DEFAULT_INTERVAL = 300;
const LINE_HEIGHT = 16;
const PAGE_HEIGHT = 800;

/** Normalizes wheel deltas to pixels; `pageSize` is one page-mode step in pixels. */
export function normalizeWheelDelta(event: WheelInput, pageSize = PAGE_HEIGHT): { x: number; y: number } {
  const unit = event.deltaMode === 1 ? LINE_HEIGHT : event.deltaMode === 2 ? pageSize : 1;
  return { x: event.deltaX * unit, y: event.deltaY * unit };
}

export function createWheelStepper(options: WheelStepperOptions): WheelStepper {
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  const gestureGap = options.gestureGap ?? DEFAULT_GESTURE_GAP;
  const interval = options.interval ?? DEFAULT_INTERVAL;
  const now = options.now ?? (() => performance.now());

  let accum = 0;
  let lastEventAt = -Infinity;
  let lastStepAt = -Infinity;
  let consumed = false;

  const reset = (): void => {
    accum = 0;
    lastEventAt = -Infinity;
    lastStepAt = -Infinity;
    consumed = false;
  };

  const handle = (event: WheelInput): boolean => {
    if (event.ctrlKey || event.metaKey) return false;
    const time = now();
    if (time - lastEventAt > gestureGap) {
      accum = 0;
      consumed = false;
    }
    lastEventAt = time;
    const { x, y } = normalizeWheelDelta(event);
    const delta = Math.abs(y) >= Math.abs(x) ? y : x;
    if (delta === 0 || consumed) return true;
    accum += delta;
    if (Math.abs(accum) < threshold) return true;
    if (time - lastStepAt < interval) return true;
    consumed = true;
    accum = 0;
    lastStepAt = time;
    options.onStep(delta > 0 ? 1 : -1);
    return true;
  };

  return { handle, reset };
}
