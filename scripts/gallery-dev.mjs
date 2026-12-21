import { serveGallery } from "../packages/gallery/src/index.ts";

const gallery = await serveGallery({
  root: "dist/gallery",
  host: "127.0.0.1",
  port: 4173,
  production: process.argv.includes("--production"),
});
console.log(`FaSlide Gallery: ${gallery.url}`);
console.log("Press Ctrl+C to stop.");
process.on("SIGINT", async () => {
  await gallery.close();
  process.exit(0);
});
process.on("SIGTERM", async () => {
  await gallery.close();
  process.exit(0);
});
