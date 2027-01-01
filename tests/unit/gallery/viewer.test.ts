import { afterEach, describe, expect, it, vi } from "vitest";
import { createIdleController } from "../../../apps/gallery/src/viewer/idle";
import { resolveKeyCommand, type KeyContext } from "../../../apps/gallery/src/viewer/input/keyboard";
import { createSwipeRecognizer } from "../../../apps/gallery/src/viewer/input/swipe";
import { createWheelStepper, type WheelInput } from "../../../apps/gallery/src/viewer/input/wheel";
import { createPageCursor } from "../../../apps/gallery/src/viewer/page-cursor";

function manualClock() {
  let time = 0;
  return {
    now: () => time,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

function wheel(deltaY: number, overrides: Partial<WheelInput> = {}): WheelInput {
  return { deltaX: 0, deltaY, deltaMode: 0, ...overrides };
}

describe("viewer navigation", () => {
  it("clamps page changes and keeps subscribers in sync", () => {
    const cursor = createPageCursor(4, 1);
    const visited: number[] = [];
    const unsubscribe = cursor.subscribe((index) => visited.push(index));

    cursor.step(1);
    cursor.last();
    cursor.step(1);
    cursor.first();
    cursor.goTo(-5);
    unsubscribe();
    cursor.goTo(2);

    expect(cursor.index).toBe(2);
    expect(visited).toEqual([1, 2, 3, 0]);
  });

  it("turns one page per mouse wheel notch and respects the cooldown", () => {
    const clock = manualClock();
    const steps: number[] = [];
    const stepper = createWheelStepper({ onStep: (direction) => steps.push(direction), now: clock.now });

    expect(stepper.handle(wheel(100))).toBe(true);
    stepper.handle(wheel(-100));
    expect(steps).toEqual([1]);

    clock.advance(400);
    stepper.handle(wheel(-100));
    expect(steps).toEqual([1, -1]);
  });

  it("treats a continuous trackpad scroll as one gesture and leaves zoom alone", () => {
    const clock = manualClock();
    const steps: number[] = [];
    const stepper = createWheelStepper({ onStep: (direction) => steps.push(direction), now: clock.now });

    for (let index = 0; index < 30; index += 1) {
      clock.advance(16);
      stepper.handle(wheel(6));
    }
    expect(steps).toEqual([1]);

    clock.advance(400);
    expect(stepper.handle(wheel(100, { ctrlKey: true }))).toBe(false);
    stepper.handle(wheel(0));
    expect(steps).toEqual([1]);

    clock.advance(400);
    stepper.handle(wheel(100));
    expect(steps).toEqual([1, 1]);
  });

  it("maps reading-mode keys without hijacking focused controls", () => {
    const reading = (onControl = false): KeyContext => ({ presenting: false, onControl });
    expect(resolveKeyCommand("F5", reading())).toBe("start");
    expect(resolveKeyCommand("ArrowRight", reading())).toBe("next");
    expect(resolveKeyCommand("ArrowLeft", reading())).toBe("prev");
    expect(resolveKeyCommand("Home", reading())).toBe("first");
    expect(resolveKeyCommand("End", reading())).toBe("last");
    expect(resolveKeyCommand(" ", reading())).toBe("next");
    expect(resolveKeyCommand(" ", reading(true))).toBeNull();
    expect(resolveKeyCommand("Escape", reading())).toBeNull();
  });

  it("keeps presentation shortcuts working while a control has focus", () => {
    const presenting = (onControl = false): KeyContext => ({ presenting: true, onControl });
    expect(resolveKeyCommand("Escape", presenting(true))).toBe("exit");
    expect(resolveKeyCommand("f", presenting(true))).toBe("fullscreen");
    expect(resolveKeyCommand("ArrowRight", presenting(true))).toBe("next");
    expect(resolveKeyCommand("Backspace", presenting(true))).toBe("prev");
    expect(resolveKeyCommand("Tab", presenting())).toBe("trap");
    expect(resolveKeyCommand("Enter", presenting(true))).toBeNull();
    expect(resolveKeyCommand("F5", presenting())).toBeNull();
  });

  it("recognizes horizontal touch swipes only", () => {
    const clock = manualClock();
    const swipes: number[] = [];
    const swipe = createSwipeRecognizer({ onSwipe: (direction) => swipes.push(direction), now: clock.now });
    const point = (x: number, y: number, pointerType = "touch") => ({
      pointerId: 1,
      pointerType,
      isPrimary: true,
      button: 0,
      clientX: x,
      clientY: y,
    });

    swipe.down(point(300, 300));
    clock.advance(120);
    swipe.up(point(180, 310));

    swipe.down(point(200, 300));
    clock.advance(120);
    swipe.up(point(320, 290));

    swipe.down(point(300, 300));
    clock.advance(120);
    swipe.up(point(360, 460));

    swipe.down(point(300, 300, "mouse"));
    clock.advance(120);
    swipe.up(point(150, 300, "mouse"));

    expect(swipes).toEqual([1, -1]);
  });
});

describe("viewer chrome idle", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function createTarget() {
    const classes = new Set<string>();
    return {
      classes,
      element: {
        classList: {
          add: (token: string) => {
            classes.add(token);
          },
          remove: (token: string) => {
            classes.delete(token);
          },
        },
      },
    };
  }

  it("hides the chrome after the delay and wakes on demand", () => {
    vi.useFakeTimers();
    const { classes, element } = createTarget();
    const idle = createIdleController({ target: element, idleClass: "is-idle", delay: 2600 });

    idle.wake();
    vi.advanceTimersByTime(2000);
    expect(classes.has("is-idle")).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(classes.has("is-idle")).toBe(true);

    idle.wake();
    expect(classes.has("is-idle")).toBe(false);
    idle.destroy();
  });

  it("stays visible while hovered or suspended and re-arms on wake", () => {
    vi.useFakeTimers();
    const { classes, element } = createTarget();
    let held = true;
    const idle = createIdleController({ target: element, idleClass: "is-idle", delay: 2600, isHeld: () => held });

    idle.wake();
    vi.advanceTimersByTime(5000);
    expect(classes.has("is-idle")).toBe(false);

    held = false;
    idle.wake();
    idle.suspend();
    vi.advanceTimersByTime(5000);
    expect(classes.has("is-idle")).toBe(false);

    idle.resume();
    vi.advanceTimersByTime(3000);
    expect(classes.has("is-idle")).toBe(true);
    idle.destroy();
  });
});
