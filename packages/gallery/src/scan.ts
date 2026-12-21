import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { GalleryMeta, GallerySource } from "./types";

const SAFE_ID = /^[a-z0-9][a-z0-9._-]*$/;
const ENTRIES = ["deck.ts", "deck.js", "deck.mjs"] as const;

function readMeta(file: string): GalleryMeta {
  if (!existsSync(file)) return {};
  const value = JSON.parse(readFileSync(file, "utf8")) as unknown;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Gallery metadata must be an object: ${file}`);
  const meta = value as Record<string, unknown>;
  const tags = Array.isArray(meta.tags) ? meta.tags.filter((tag): tag is string => typeof tag === "string") : [];
  return {
    ...(typeof meta.title === "string" ? { title: meta.title } : {}),
    ...(typeof meta.description === "string" ? { description: meta.description } : {}),
    ...(tags.length ? { tags } : {}),
    ...(meta.kind === "poster" || meta.kind === "presentation" ? { kind: meta.kind } : {}),
    ...(typeof meta.featured === "boolean" ? { featured: meta.featured } : {}),
    ...(typeof meta.order === "number" && Number.isFinite(meta.order) ? { order: meta.order } : {}),
  };
}

export function scanGallerySources(root: string): GallerySource[] {
  const absoluteRoot = resolve(root);
  if (!existsSync(absoluteRoot) || !statSync(absoluteRoot).isDirectory()) throw new Error(`Gallery root not found: ${absoluteRoot}`);
  const sources: GallerySource[] = [];
  for (const entry of readdirSync(absoluteRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    if (!SAFE_ID.test(entry.name)) throw new Error(`Unsafe gallery id: ${entry.name}`);
    const dir = join(absoluteRoot, entry.name);
    const deckEntry = ENTRIES.map((name) => join(dir, name)).find((candidate) => existsSync(candidate));
    if (!deckEntry) continue;
    sources.push({
      id: entry.name,
      dir,
      entry: deckEntry,
      meta: readMeta(join(dir, "gallery.json")),
    });
  }
  return sources.sort((left, right) => left.id.localeCompare(right.id));
}
