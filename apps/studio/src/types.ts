import type { Diagnostic, Scene } from "@faslide/core";
import type { DeckDoc } from "@faslide/core";

export type ProjectKind = "managed" | "external";
export type ProjectMode = "code" | "managed";

export interface ProjectSummary {
  id: string;
  title: string;
  subtitle?: string;
  kind: ProjectKind;
  ok: boolean;
  pages: number;
  diagnostics: number;
  updatedAt?: string;
}

export interface StudioPayload {
  type: "project";
  ok: boolean;
  revision: number;
  project: { id: string; title: string; kind: ProjectKind; mode: ProjectMode; entry: string; readOnly: boolean; dirName: string };
  scene: Scene | null;
  diagnostics: Diagnostic[];
  pageHashes: Record<string, string>;
  resources: { fonts: Record<string, string>; images: Record<string, string> };
  theme: { name: string } | null;
  document?: DeckDoc;
  documentHash?: string;
  exported: { name: string; bytes: number; pages: number; createdAt: string } | null;
}

export interface CreateProjectResponse {
  ok: true;
  projectId: string;
  payload: StudioPayload;
}

export interface ImageUploadResponse {
  ok: true;
  asset: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
}

export interface FontLibraryEntryView {
  key: string;
  family: string;
  file: string;
  format: "ttf" | "otf";
  weight: number;
  italic: boolean;
  category: string;
  style: string;
  usage: string;
  license: string;
  status?: "bundled" | "cached" | "downloadable" | "missing";
}

export interface FontLibraryResponse {
  ok: true;
  fonts: FontLibraryEntryView[];
  systemFonts: Array<{ key: string; family: string; platform: string; style: string; usage: string }>;
}

export interface EnsureFontResponse {
  ok: true;
  font: FontLibraryEntryView & { bytes: number; status: "bundled" | "cached" | "downloadable" | "missing" };
}

export interface ExportResponse {
  ok: true;
  name: string;
  bytes: number;
  pages: number;
  createdAt: string;
  outPath: string;
  downloadUrl: string;
}

export interface ApiFailure {
  ok?: false;
  error?: { code?: string; message?: string; diagnostics?: Diagnostic[] };
}
