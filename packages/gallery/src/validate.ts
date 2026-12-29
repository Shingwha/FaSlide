import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { GALLERY_ID_PATTERN, type GalleryManifest, type SceneBundle } from "./contracts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8")) as unknown;
}

function assertManifest(value: unknown, file: string): asserts value is GalleryManifest {
  if (!isRecord(value) || typeof value.generatedAt !== "string" || !Array.isArray(value.entries)) {
    throw new Error(`Invalid gallery manifest: ${file}`);
  }
}

function assertSceneBundle(value: unknown, relative: string): asserts value is SceneBundle {
  const scene = isRecord(value) ? value.scene : undefined;
  const resources = isRecord(value) ? value.resources : undefined;
  if (
    !isRecord(scene) ||
    !Array.isArray(scene.pages) ||
    !isRecord(resources) ||
    !isRecord(resources.fonts) ||
    !isRecord(resources.images)
  ) {
    throw new Error(`Invalid Scene Bundle: ${relative}`);
  }
}

export function validateGalleryOutput(out: string): { entries: number; files: number } {
  const root = resolve(out);
  const manifestFile = join(root, "data", "manifest.json");
  if (!existsSync(manifestFile) || !statSync(manifestFile).isFile()) throw new Error(`Gallery manifest missing: ${manifestFile}`);
  const manifest = readJson(manifestFile);
  assertManifest(manifest, manifestFile);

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
    if (!GALLERY_ID_PATTERN.test(entry.id)) throw new Error(`Unsafe gallery id: ${entry.id}`);
    for (const relative of [entry.cover, entry.scene, entry.meta, entry.pptx, `deck/${entry.id}/index.html`]) {
      outputFile(relative, "file");
    }
    const pptx = readFileSync(outputFile(entry.pptx, "PPTX"));
    if (pptx.subarray(0, 2).toString("latin1") !== "PK") throw new Error(`Invalid PPTX zip: ${entry.pptx}`);
    for (const relative of [entry.cover, entry.scene]) {
      const bundle = readJson(outputFile(relative, "Scene Bundle"));
      assertSceneBundle(bundle, relative);
      for (const resource of [...Object.values(bundle.resources.fonts), ...Object.values(bundle.resources.images)]) {
        if (typeof resource !== "string") throw new Error(`Invalid Scene Bundle resource: ${relative}`);
        outputFile(resource, "Scene resource");
      }
    }
  }
  return { entries: manifest.entries.length, files };
}
