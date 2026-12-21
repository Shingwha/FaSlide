import { mountGallery } from "./gallery";
import { mountViewer } from "./viewer";
import "@faslide/scene-web/styles.css";
import "../styles/main.css";

const root = document.getElementById("app");
if (!root) throw new Error("Gallery root element missing");

const deckMatch = location.pathname.match(/\/deck\/([^/]+)\/?$/);
const mount = deckMatch ? mountViewer(root, decodeURIComponent(deckMatch[1]!)) : mountGallery(root);

mount.then((destroy) => {
  window.addEventListener("pagehide", () => destroy(), { once: true });
}).catch((error) => {
  console.error(error);
  root.innerHTML = `<div class="fatal-error"><h1>Unable to load FaSlide Gallery</h1><p>${String(error instanceof Error ? error.message : error)}</p><a href="./">Return to gallery</a></div>`;
});
