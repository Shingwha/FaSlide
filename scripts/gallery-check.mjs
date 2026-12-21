import { resolve } from "node:path";
import { validateGalleryOutput } from "../packages/gallery/src/index.ts";

const root = resolve("dist/gallery");
const stats = validateGalleryOutput(root);
console.log(JSON.stringify({ ok: true, entries: stats.entries, files: stats.files, pptx: "valid", resources: "valid" }, null, 2));
