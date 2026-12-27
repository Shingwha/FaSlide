// Runs before first paint so the saved theme is applied without a flash.
// Keep the storage key in sync with src/theme.ts.
(() => {
  try {
    const saved = localStorage.getItem("faslide-gallery-theme");
    const theme = saved === "light" || saved === "dark" ? saved : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  } catch {
    document.documentElement.dataset.theme = "light";
  }
})();
