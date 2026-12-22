import { buildGallery, validateGalleryOutput } from "../packages/gallery/src/index.ts";

const manifest = await buildGallery({
  root: "examples/gallery",
  out: "dist/gallery",
  appDir: "dist/gallery-app",
  allowFontDownload: true,
});
const stats = validateGalleryOutput("dist/gallery");
console.log(JSON.stringify({ ok: true, entries: stats.entries, files: stats.files, decks: manifest.entries.map((entry) => entry.id) }, null, 2));
