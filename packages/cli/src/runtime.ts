import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Locate the repository/runtime root containing a known relative marker file. */
export function findInstallRoot(marker: string): string | undefined {
  const here = dirname(fileURLToPath(import.meta.url));
  for (let levels = 0; levels <= 4; levels++) {
    const candidate = resolve(here, ...Array(levels).fill(".."));
    if (existsSync(join(candidate, marker))) return candidate;
  }
  return undefined;
}

export function getCliVersion(): string {
  const versionRoot = findInstallRoot("VERSION.json");
  if (versionRoot) {
    try {
      const info = JSON.parse(readFileSync(join(versionRoot, "VERSION.json"), "utf8")) as { version?: unknown };
      if (typeof info.version === "string" && info.version) return info.version;
    } catch { /* Fall back to package metadata. */ }
  }
  const packageRoot = findInstallRoot("package.json");
  if (packageRoot) {
    try {
      const pkg = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")) as { version?: unknown };
      if (typeof pkg.version === "string" && pkg.version) return pkg.version;
    } catch { /* Fall through to the development default. */ }
  }
  return "0.0.0";
}

export function getCliHome(): string {
  const configured = process.env.FASLIDE_CLI_HOME;
  return configured && configured.trim() ? resolve(configured.trim()) : join(homedir(), ".faslide", "cli");
}

export function resolveSkillsDir(dir?: string): string {
  const home = homedir();
  const target = dir ?? join(home, ".agents", "skills");
  if (target === "~") return home;
  if (target.startsWith("~/") || target.startsWith("~\\")) return join(home, target.slice(2));
  return dir === undefined ? target : resolve(target);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
