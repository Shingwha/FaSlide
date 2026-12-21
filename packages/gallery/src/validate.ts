import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { GALLERY_SCHEMA_VERSION, type GalleryManifest, type SceneBundle } from "./contracts";

export function validateGalleryOutput(out: string): { entries: number; files: number } {
  const root = resolve(out);
  const manifestFile = join(root, "data", "manifest.json");
  if (!existsSync(manifestFile) || !statSync(manifestFile).isFile()) throw new Error(`Gallery manifest missing: ${manifestFile}`);
  const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as GalleryManifest;
  if (manifest.schemaVersion !== GALLERY_SCHEMA_VERSION) throw new Error(`Unsupported gallery schema: ${manifest.schemaVersion}`);
  if (!Array.isArray(manifest.entries)) throw new Error("Gallery manifest entries must be an array");

  const outputFile = (relative: string, label: string): string => {
    const file = resolve(root, relative);
    if (file !== root && !file.startsWith(root + sep)) throw new Error(`Gallery ${label} escapes output root: ${relative}`);
    if (!existsSync(file) || !statSync(file).isFile()) throw new Error(`Gallery output missing ${relative}`);
    return file;
  };

  let files = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files++;
    }
  };
  walk(root);

  for (const entry of manifest.entries) {
    if (!/^[a-z0-9][a-z0-9._-]*$/.test(entry.id)) throw new Error(`Unsafe gallery id: ${entry.id}`);
    for (const relative of [entry.cover, entry.scene, entry.meta, entry.pptx, `deck/${entry.id}/index.html`]) {
      outputFile(relative, "file");
    }
    const pptx = readFileSync(outputFile(entry.pptx, "PPTX"));
    if (pptx.subarray(0, 2).toString("latin1") !== "PK") throw new Error(`Invalid PPTX zip: ${entry.pptx}`);
    for (const relative of [entry.cover, entry.scene]) {
      const bundle = JSON.parse(readFileSync(outputFile(relative, "Scene Bundle"), "utf8")) as SceneBundle;
      if (bundle.schemaVersion !== GALLERY_SCHEMA_VERSION) throw new Error(`Unsupported Scene Bundle schema: ${relative}`);
      for (const resource of [...Object.values(bundle.resources.fonts), ...Object.values(bundle.resources.images)]) {
        outputFile(resource, "Scene resource");
      }
    }
  }
  return { entries: manifest.entries.length, files };
}
