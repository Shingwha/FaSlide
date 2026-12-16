import type { ApiFailure, CreateProjectResponse, EnsureFontResponse, ExportResponse, FontLibraryResponse, ImageUploadResponse, ProjectSummary, StudioPayload } from "./types";
import type { DeckDoc, Diagnostic } from "@faslide/core";

export class ApiError extends Error {
  status: number;
  code?: string;
  diagnostics?: Diagnostic[];

  constructor(status: number, message: string, code?: string, diagnostics?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    if (Array.isArray(diagnostics)) this.diagnostics = diagnostics as Diagnostic[];
  }
}

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch (error) {
    throw new ApiError(0, `无法连接本地 Studio 服务：${(error as Error).message}`, "NETWORK_ERROR");
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    const failure = body as ApiFailure | null;
    throw new ApiError(response.status, failure?.error?.message ?? `请求失败（${response.status}）`, failure?.error?.code, failure?.error?.diagnostics);
  }
  return body as T;
}

export function projectApiBase(id: string): string {
  return `/api/projects/${encodeURIComponent(id)}`;
}

export async function fetchProjects(): Promise<ProjectSummary[]> {
  const data = await request<{ projects: ProjectSummary[] }>("/api/projects");
  return data.projects;
}

export async function fetchFontLibrary(): Promise<FontLibraryResponse> {
  return request<FontLibraryResponse>("/api/font-library");
}

export async function ensureFontLibraryFont(file: string): Promise<EnsureFontResponse> {
  return request<EnsureFontResponse>("/api/font-library/ensure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file }),
  });
}

export async function fetchProject(id: string): Promise<StudioPayload> {
  return request<StudioPayload>(projectApiBase(id));
}

export function projectEventsUrl(id: string): string {
  return `${projectApiBase(id)}/events`;
}

export async function recompileProject(id: string): Promise<StudioPayload> {
  return request<StudioPayload>(`${projectApiBase(id)}/recompile`, { method: "POST" });
}

export async function exportProject(id: string): Promise<ExportResponse> {
  return request<ExportResponse>(`${projectApiBase(id)}/export`, { method: "POST" });
}

export async function createProject(input: { title: string; theme: "atelier" | "signal" }): Promise<CreateProjectResponse> {
  return request<CreateProjectResponse>("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function saveProjectDocument(id: string, doc: DeckDoc, baseHash: string): Promise<StudioPayload> {
  return request<StudioPayload>(`${projectApiBase(id)}/document`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ doc, baseHash }),
  });
}

export async function uploadProjectAsset(id: string, file: File): Promise<ImageUploadResponse> {
  const buffer = await file.arrayBuffer();
  const response = await fetch(`${projectApiBase(id)}/assets`, {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: buffer,
  });
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    const failure = body as ApiFailure | null;
    throw new ApiError(response.status, failure?.error?.message ?? `图片上传失败（${response.status}）`, failure?.error?.code, failure?.error?.diagnostics);
  }
  return body as ImageUploadResponse;
}

export function projectUrl(id: string, page = 0, present = false): string {
  const params = new URLSearchParams({ id, page: String(page) });
  if (present) params.set("present", "1");
  return `/project?${params.toString()}`;
}

export function triggerDownload(url: string, filename?: string): void {
  const a = document.createElement("a");
  a.href = url;
  if (filename) a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
