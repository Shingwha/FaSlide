import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getCliHome } from "./runtime";

const DEFAULT_REPO = "Shingwha/FaSlide";
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 5_000;

export interface ReleaseInfo {
  version: string;
  url: string;
}

export interface LatestReleaseOptions {
  fetch?: typeof fetch;
  repo?: string;
  force?: boolean;
  ttlMs?: number;
  now?: number;
}

export interface LatestReleaseResult {
  status: "ok" | "cached" | "unknown";
  release?: ReleaseInfo;
  stale?: boolean;
  error?: string;
}

interface ReleaseCache {
  repo: string;
  checkedAt: number;
  release: ReleaseInfo;
}

function cacheFile(): string {
  return join(getCliHome(), "update-check.json");
}

function readCache(repo: string): ReleaseCache | undefined {
  try {
    const value = JSON.parse(readFileSync(cacheFile(), "utf8")) as Partial<ReleaseCache>;
    if (value.repo !== repo || typeof value.checkedAt !== "number" || !value.release) return undefined;
    if (typeof value.release.version !== "string" || typeof value.release.url !== "string") return undefined;
    return value as ReleaseCache;
  } catch {
    return undefined;
  }
}

function writeCache(cache: ReleaseCache): void {
  const file = cacheFile();
  mkdirSync(getCliHome(), { recursive: true });
  const staged = `${file}.${process.pid}.tmp`;
  writeFileSync(staged, JSON.stringify(cache, null, 2) + "\n", "utf8");
  renameSync(staged, file);
}

/** Compare stable semantic versions. Prereleases sort before the corresponding stable release. */
export function compareVersions(left: string, right: string): number {
  const parse = (value: string): { core: number[]; prerelease: string[] } | undefined => {
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value.trim());
    if (!match) return undefined;
    return {
      core: [Number(match[1]), Number(match[2]), Number(match[3])],
      prerelease: match[4] ? match[4].split(".") : [],
    };
  };
  const a = parse(left);
  const b = parse(right);
  if (!a || !b) return left.localeCompare(right, undefined, { numeric: true });
  for (let index = 0; index < 3; index++) {
    const difference = a.core[index]! - b.core[index]!;
    if (difference) return difference;
  }
  if (!a.prerelease.length && !b.prerelease.length) return 0;
  if (!a.prerelease.length) return 1;
  if (!b.prerelease.length) return -1;
  const length = Math.max(a.prerelease.length, b.prerelease.length);
  for (let index = 0; index < length; index++) {
    const leftPart = a.prerelease[index];
    const rightPart = b.prerelease[index];
    if (leftPart === undefined) return -1;
    if (rightPart === undefined) return 1;
    if (leftPart === rightPart) continue;
    const leftNumeric = /^\d+$/.test(leftPart);
    const rightNumeric = /^\d+$/.test(rightPart);
    if (leftNumeric && rightNumeric) return Number(leftPart) - Number(rightPart);
    if (leftNumeric) return -1;
    if (rightNumeric) return 1;
    return leftPart.localeCompare(rightPart);
  }
  return 0;
}

function versionFromReleaseUrl(url: string): string | undefined {
  const match = /\/releases\/tag\/v?([^/?#]+)$/.exec(url);
  if (!match) return undefined;
  try {
    return decodeURIComponent(match[1]!);
  } catch {
    return undefined;
  }
}

export async function getLatestRelease(options: LatestReleaseOptions = {}): Promise<LatestReleaseResult> {
  const repo = (options.repo ?? process.env.FASLIDE_REPO ?? DEFAULT_REPO).trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "");
  const now = options.now ?? Date.now();
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  const cached = readCache(repo);
  if (!options.force && cached && now - cached.checkedAt < ttlMs) {
    return { status: "cached", release: cached.release };
  }

  try {
    const request = options.fetch ?? fetch;
    const response = await request(`https://github.com/${repo}/releases/latest`, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { "User-Agent": "FaSlide-CLI" },
    });
    if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`);
    const version = versionFromReleaseUrl(response.url);
    if (!version) throw new Error("Could not determine the latest release version");
    const release = { version, url: response.url };
    writeCache({ repo, checkedAt: now, release });
    return { status: "ok", release };
  } catch (error) {
    if (cached) return { status: "cached", release: cached.release, stale: true, error: error instanceof Error ? error.message : String(error) };
    return { status: "unknown", error: error instanceof Error ? error.message : String(error) };
  }
}
