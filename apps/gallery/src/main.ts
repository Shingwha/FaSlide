import { mountGallery } from "./gallery";
import { mountApp } from "./lifecycle";
import { mountViewer } from "./viewer";
import "@faslide/scene-web/styles.css";
import "../styles/main.css";

const root = document.getElementById("app");
if (!root) throw new Error("Gallery root element missing");

mountApp(root, (mountRoot, signal) => {
  const deckMatch = location.pathname.match(/\/deck\/([^/]+)\/?$/);
  return deckMatch
    ? mountViewer(mountRoot, decodeURIComponent(deckMatch[1]!), signal)
    : mountGallery(mountRoot, signal);
});
