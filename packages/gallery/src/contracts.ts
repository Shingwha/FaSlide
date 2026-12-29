import type { Scene } from "@faslide/ir";

/** Gallery directory names double as deck ids and URL segments. */
export const GALLERY_ID_PATTERN = /^[a-z0-9][a-z0-9._-]*$/;

export type GalleryKind = "presentation" | "poster";

export interface GalleryMeta {
  title?: string;
  description?: string;
  tags?: string[];
  kind?: GalleryKind;
  /** Publication date in YYYY-MM-DD form; newer entries are listed first. */
  publishedAt?: string;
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
  publishedAt: string;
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
  generatedAt: string;
  entries: GalleryEntry[];
}

export interface SceneBundleResources {
  fonts: Record<string, string>;
  images: Record<string, string>;
}

export interface SceneBundle {
  scene: Scene;
  resources: SceneBundleResources;
}
