import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function firstString(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    for (const nested of Object.values(value)) {
      const target = firstString(nested);
      if (target) return target;
    }
  }
  return undefined;
}

/**
 * Build the runtime resolver map from the package manifests that were actually shipped.
 * This keeps CLI resolution aligned with each package's exports table instead of a hand-written list.
 */
export function buildRuntimeSdkFiles(runtimeRoot: string): Record<string, string> {
  const packagesDir = join(runtimeRoot, "packages");
  if (!existsSync(packagesDir)) return {};

  const files: Record<string, string> = {};
  for (const entry of readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const packageDir = join(packagesDir, entry.name);
    const manifestPath = join(packageDir, "package.json");
    if (!existsSync(manifestPath)) continue;

    let manifest: { name?: unknown; exports?: unknown };
    try {
      manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { name?: unknown; exports?: unknown };
    } catch {
      continue;
    }
    if (typeof manifest.name !== "string" || !manifest.exports || typeof manifest.exports !== "object") continue;

    for (const [subpath, value] of Object.entries(manifest.exports as Record<string, unknown>)) {
      const target = firstString(value);
      if (!target) continue;
      const specifier = subpath === "." ? manifest.name : `${manifest.name}/${subpath.replace(/^\.\//, "")}`;
      const relative = target.replace(/^\.\//, "");
      if (!existsSync(join(packageDir, relative))) continue;
      files[specifier] = `packages/${entry.name}/${relative.replace(/\\/g, "/")}`;
    }
  }
  return files;
}
