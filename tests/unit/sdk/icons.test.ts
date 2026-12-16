import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as sdk from "../../../packages/sdk/src/index";
import * as iconsEntry from "../../../packages/sdk/src/icons-api";
import * as iconLibrary from "../../../packages/sdk/src/icon-library";
import { LIBRARY_ICON_NAMES, libraryIcon } from "@faslide/sdk/icons";

describe("Lucide-only 扩展图标", () => {
  it("按需子入口 @faslide/sdk/icons 提供 394 条唯一 Lucide 原生路径", async () => {
    const entry = (await import("@faslide/sdk/icons")) as typeof iconsEntry;
    expect(entry.LIBRARY_ICON_NAMES).toBe(iconLibrary.LIBRARY_ICON_NAMES);
    expect(entry.libraryIcon).toBe(iconsEntry.libraryIcon);
    expect(entry.LIBRARY_ICON_NAMES).toHaveLength(394);
    expect(new Set(entry.LIBRARY_ICON_NAMES).size).toBe(394);
    expect(Object.keys(iconLibrary.LIBRARY_ICON_PATHS)).toEqual([...entry.LIBRARY_ICON_NAMES]);
    for (const name of ["house", "chart-column", "trending-up", "settings", "circle-help"]) {
      expect(entry.LIBRARY_ICON_NAMES).toContain(name);
    }
    // 同版本 Lucide v0.468.0 生成器补充的 6 项真实原生路径也在目录中（不依赖 lucide-static）。
    for (const name of ["circle-check-big", "cloud-upload", "file-spreadsheet", "image-plus", "mouse-pointer", "trash"]) {
      expect(entry.LIBRARY_ICON_NAMES).toContain(name);
      expect(iconLibrary.LIBRARY_ICON_PATHS[name]!.length).toBeGreaterThan(0);
    }
  });

  it("394 项都能生成仅描边、坐标有限且可编辑的 24×24 原生 path Shape", () => {
    expect(LIBRARY_ICON_NAMES).toHaveLength(394);
    const allowedTypes = new Set(["M", "L", "Q", "C", "Z"]);
    for (const name of LIBRARY_ICON_NAMES) {
      const raw = iconLibrary.LIBRARY_ICON_PATHS[name];
      expect(raw, name).toBeDefined();
      expect(raw!.length, name).toBeGreaterThan(0);
      for (const tuple of raw!) {
        expect(allowedTypes.has(tuple[0]), `${name}: ${tuple[0]}`).toBe(true);
        for (const value of tuple.slice(1)) expect(Number.isFinite(value), name).toBe(true);
      }

      const node = libraryIcon(name, { id: `lucide-${name}`, box: [12, 14, 40, 40], color: "accent.base" });
      expect(node.kind, name).toBe("shape");
      expect(node.id, name).toBe(`lucide-${name}`);
      expect(node.name, name).toBe(`lucide:${name}`);
      expect(node.frame, name).toEqual({ x: 12, y: 14, width: 40, height: 40 });
      expect(node.fill, name).toBeNull();
      expect(node.stroke, name).toEqual({ color: "accent.base", width: 2, dash: "solid" });
      expect(node.geometry.kind, name).toBe("path");
      if (node.geometry.kind !== "path") throw new Error("expected native path geometry");
      expect(node.geometry.viewBox, name).toEqual({ width: 24, height: 24 });
      expect(node.geometry.commands, name).toEqual(iconLibrary.tupleCommands(name));
    }
  });

  it("默认 id/name/box 稳定，未知名称明确报错，不引入图片、图标字体或 lucide-static 依赖", () => {
    const node = libraryIcon("house");
    expect(node.id).toBe("icon-house");
    expect(node.name).toBe("lucide:house");
    expect(node.frame).toEqual({ x: 0, y: 0, width: 28, height: 28 });
    expect(node.geometry.kind === "path" && node.geometry.commands[0]).toEqual({ type: "M", x: 15, y: 21 });
    expect(node.fill).toBeNull();
    expect(node.stroke).toEqual({ color: "ink.primary", width: 2, dash: "solid" });
    expect(() => libraryIcon("definitely-not-an-icon")).toThrow(/未知扩展图标/);
    expect(iconLibrary.tupleCommands("definitely-not-an-icon")).toBeNull();
    expect(iconLibrary.tupleCommands("house")).not.toBe(iconLibrary.tupleCommands("house"));

    const pkgDir = resolve(import.meta.dirname, "../../../packages/sdk");
    const manifest = JSON.parse(readFileSync(resolve(pkgDir, "package.json"), "utf8")) as {
      exports: Record<string, string>;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    expect(manifest.exports).toEqual({ ".": "./src/index.ts", "./icons": "./src/icons-api.ts" });
    expect(manifest.dependencies).toEqual({ "@faslide/core": "0.1.0" });
    expect(manifest.devDependencies).toBeUndefined();
    expect(manifest.peerDependencies).toBeUndefined();
    const source = readFileSync(resolve(pkgDir, "src", "icon-library.ts"), "utf8");
    expect(source).not.toMatch(/from\s+["']lucide-static|require\(["']lucide-static/);
  });

  it("根入口按旧实现转出 libraryIcon/LIBRARY_ICON_NAMES，但不恢复 20 个精选图标导出", async () => {
    expect(sdk.LIBRARY_ICON_NAMES).toBe(iconsEntry.LIBRARY_ICON_NAMES);
    expect(sdk.libraryIcon).toBe(iconsEntry.libraryIcon);
    expect(sdk.LIBRARY_ICON_NAMES).toHaveLength(394);
    for (const name of ["house", "chart-column", "trending-up"]) {
      expect(sdk.libraryIcon(name)).toEqual(libraryIcon(name));
    }
    for (const namespace of [sdk, iconsEntry]) {
      expect("icon" in namespace).toBe(false);
      expect("ICON_NAMES" in namespace).toBe(false);
      expect(Object.keys(namespace)).not.toContain("icon");
      expect(Object.keys(namespace)).not.toContain("ICON_NAMES");
    }
    expect(sdk.LIBRARY_ICON_NAMES.every((name) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name))).toBe(true);
    // 旧的精选图标名保留在扩展目录时必须是 Lucide 原生条目；不存在 icon:... 精选节点的名称约定。
    const check = libraryIcon("circle-check-big");
    expect(check.name).toBe("lucide:circle-check-big");
    expect(check.stroke).toBeDefined();
  });
});
