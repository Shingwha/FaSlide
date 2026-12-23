import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildRuntimeSdkFiles } from "../../../packages/cli/src/runtime-map";

const tempDirs: string[] = [];

function makeRuntimeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "faslide-runtime-map-"));
  tempDirs.push(root);
  const packageDir = join(root, "packages", "foo");
  mkdirSync(join(packageDir, "src"), { recursive: true });
  writeFileSync(join(packageDir, "src", "index.ts"), "export const root = true;\n", "utf8");
  writeFileSync(join(packageDir, "src", "sub.ts"), "export const sub = true;\n", "utf8");
  writeFileSync(
    join(packageDir, "package.json"),
    JSON.stringify({
      name: "@faslide/foo",
      exports: {
        ".": "./src/index.ts",
        "./sub": "./src/sub.ts",
        "./missing": "./src/missing.ts",
      },
    }),
    "utf8",
  );
  return root;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("runtime resolver map", () => {
  it("derives package roots and subpaths from shipped exports", () => {
    const root = makeRuntimeRoot();
    expect(buildRuntimeSdkFiles(root)).toEqual({
      "@faslide/foo": "packages/foo/src/index.ts",
      "@faslide/foo/sub": "packages/foo/src/sub.ts",
    });
  });

  it("returns an empty map when no packages directory exists", () => {
    const root = mkdtempSync(join(tmpdir(), "faslide-runtime-map-empty-"));
    tempDirs.push(root);
    expect(buildRuntimeSdkFiles(root)).toEqual({});
  });
});
