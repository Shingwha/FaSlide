import type { Scene } from "@faslide/core";

export const GALLERY_SCHEMA_VERSION = 1 as const;

export type GalleryKind = "presentation" | "poster";

export interface GalleryMeta {
  title?: string;
  description?: string;
  tags?: string[];
  kind?: GalleryKind;
  featured?: boolean;
  order?: number;
}

export interface GallerySource {
  id: string;
  dir: string;
  entry: string;
  meta: GalleryMeta;
}

export interface GalleryEntry {
  id: string;
  title: string;
  description: string;
  tags: string[];
  kind: GalleryKind;
  featured: boolean;
  order: number;
  pages: number;
  size: { width: number; height: number };
  cover: string;
  scene: string;
  meta: string;
  pptx: string;
  pptxBytes: number;
  coverPageId: string;
}

export interface GalleryManifest {
  schemaVersion: typeof GALLERY_SCHEMA_VERSION;
  generatedAt: string;
  entries: GalleryEntry[];
}

export interface SceneBundleResources {
  fonts: Record<string, string>;
  images: Record<string, string>;
}

export interface SceneBundle {
  schemaVersion: typeof GALLERY_SCHEMA_VERSION;
  scene: Scene;
  resources: SceneBundleResources;
}
