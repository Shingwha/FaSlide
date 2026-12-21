export type GalleryTheme = "light" | "dark";

const STORAGE_KEY = "faslide-gallery-theme";

function systemTheme(): GalleryTheme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function currentTheme(): GalleryTheme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* Storage can be unavailable in private or embedded contexts. */ }
  return systemTheme();
}

export function applyTheme(theme: GalleryTheme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* Keep the in-memory theme. */ }
}

export function toggleTheme(): GalleryTheme {
  const next = currentTheme() === "light" ? "dark" : "light";
  applyTheme(next);
  return next;
}

function updateButton(button: HTMLButtonElement, theme: GalleryTheme): void {
  const next = theme === "light" ? "dark" : "light";
  button.dataset.themeMode = theme;
  button.setAttribute("aria-label", `Switch to ${next} mode`);
  button.title = `Switch to ${next} mode`;
}

export function bindThemeControls(root: ParentNode, signal?: AbortSignal): () => void {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]")];
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  let disposed = false;
  const onClick = (): void => {
    const theme = toggleTheme();
    buttons.forEach((item) => updateButton(item, theme));
  };
  const sync = (): void => {
    if (disposed) return;
    const theme = currentTheme();
    applyTheme(theme);
    buttons.forEach((button) => updateButton(button, theme));
  };
  const onStorage = (event: StorageEvent): void => {
    if (event.key === STORAGE_KEY) sync();
  };
  const cleanup = (): void => {
    if (disposed) return;
    disposed = true;
    buttons.forEach((button) => button.removeEventListener("click", onClick));
    window.removeEventListener("storage", onStorage);
    media?.removeEventListener("change", sync);
    signal?.removeEventListener("abort", cleanup);
  };
  buttons.forEach((button) => button.addEventListener("click", onClick));
  window.addEventListener("storage", onStorage);
  media?.addEventListener("change", sync);
  signal?.addEventListener("abort", cleanup, { once: true });
  if (signal?.aborted) cleanup();
  sync();
  return cleanup;
}
