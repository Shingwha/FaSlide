export interface IdleTarget {
  classList: { add(token: string): void; remove(token: string): void };
}

export interface IdleControllerOptions {
  target: IdleTarget;
  idleClass: string;
  delay: number;
  /** Returning true postpones idling until the next wake(). */
  isHeld?: () => boolean;
}

export interface IdleController {
  wake(): void;
  suspend(): void;
  resume(): void;
  destroy(): void;
}

export function createIdleController(options: IdleControllerOptions): IdleController {
  const { target, idleClass, delay, isHeld } = options;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let suspended = false;
  let destroyed = false;

  const clear = (): void => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
  };

  const canIdle = (): boolean => !destroyed && !suspended && !(isHeld?.() ?? false);

  const wake = (): void => {
    if (destroyed) return;
    target.classList.remove(idleClass);
    clear();
    if (!canIdle()) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (canIdle()) target.classList.add(idleClass);
    }, delay);
  };

  return {
    wake,
    suspend: () => {
      suspended = true;
      clear();
    },
    resume: () => {
      if (destroyed) return;
      suspended = false;
      wake();
    },
    destroy: () => {
      destroyed = true;
      clear();
    },
  };
}
