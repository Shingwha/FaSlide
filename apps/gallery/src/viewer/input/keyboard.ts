export type KeyCommand = "next" | "prev" | "first" | "last" | "start" | "exit" | "fullscreen";

export interface KeyContext {
  presenting: boolean;
  /** Focus is on a button or link, so Space/Enter should activate that control instead of navigating. */
  onControl: boolean;
}

const READING_NEXT_KEYS = new Set(["ArrowRight", "ArrowDown", "PageDown", " "]);
const READING_PREV_KEYS = new Set(["ArrowLeft", "ArrowUp", "PageUp"]);
const PRESENTER_NEXT_KEYS = new Set(["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"]);
const PRESENTER_PREV_KEYS = new Set(["ArrowLeft", "ArrowUp", "PageUp", "Backspace"]);

export function resolveKeyCommand(key: string, context: KeyContext): KeyCommand | "trap" | null {
  if (context.presenting) {
    if (key === "Escape") return "exit";
    if (key === "Tab") return "trap";
    if (key === "f" || key === "F") return "fullscreen";
    if (key === "Home") return "first";
    if (key === "End") return "last";
    if ((key === " " || key === "Enter") && context.onControl) return null;
    if (PRESENTER_NEXT_KEYS.has(key)) return "next";
    if (PRESENTER_PREV_KEYS.has(key)) return "prev";
    return null;
  }
  if (key === "F5") return "start";
  if (key === "Home") return "first";
  if (key === "End") return "last";
  if (key === " " && context.onControl) return null;
  if (READING_NEXT_KEYS.has(key)) return "next";
  if (READING_PREV_KEYS.has(key)) return "prev";
  return null;
}

function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

function isControlTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("button, a"));
}

export interface KeyboardBindingOptions {
  host: EventTarget;
  signal: AbortSignal;
  isPresenting(): boolean;
  dispatch(command: KeyCommand): void;
}

export function bindKeyboard(options: KeyboardBindingOptions): void {
  options.host.addEventListener("keydown", (event) => {
    const keyEvent = event as KeyboardEvent;
    if (keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey) return;
    if (isEditableTarget(keyEvent.target)) return;
    const command = resolveKeyCommand(keyEvent.key, {
      presenting: options.isPresenting(),
      onControl: isControlTarget(keyEvent.target),
    });
    if (command === null) return;
    keyEvent.preventDefault();
    if (command !== "trap") options.dispatch(command);
  }, { signal: options.signal });
}
