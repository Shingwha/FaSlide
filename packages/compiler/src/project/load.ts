import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { DeckDoc, LoadedAsset } from "@faslide/core";
import { normalizeDeckDocument } from "./document";

export interface LoadedDeck {
  doc: DeckDoc;
  entryPath: string;
  baseDir: string;
  assets: Map<string, LoadedAsset>;
}

/** Load a .ts/.js/.mjs deck entry using the current tsx execution environment. */
export async function loadDeckEntry(entry: string): Promise<{ doc: DeckDoc; entryPath: string; baseDir: string }> {
  const entryPath = resolve(entry);
  if (!existsSync(entryPath)) throw new Error(`入口文件不存在：${entryPath}`);
  if (entryPath.toLowerCase().endsWith(".json")) {
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(entryPath, "utf8"));
    } catch (error) {
      throw new Error(`加载托管文档失败：${(error as Error).message}`);
    }
    try {
      return { doc: normalizeDeckDocument(raw), entryPath, baseDir: dirname(entryPath) };
    } catch (error) {
      throw new Error(`加载托管文档失败：${(error as Error).message}`);
    }
  }
  let mod: { default?: unknown };
  try {
    // Fragment (not query) busts the ESM cache while remaining compatible with tsx on external Windows paths.
    mod = (await import(`${pathToFileURL(entryPath).href}#t=${Date.now()}`)) as { default?: unknown };
  } catch (error) {
    throw new Error(`加载入口失败：${(error as Error).message}`);
  }
  let doc = mod.default as DeckDoc | { default?: DeckDoc } | undefined;
  if (doc && typeof doc === "object" && "default" in doc && (doc as { default?: DeckDoc }).default) doc = (doc as { default: DeckDoc }).default;
  if (!doc || typeof doc !== "object" || (doc as DeckDoc).schema !== 1 || !Array.isArray((doc as DeckDoc).sections)) {
    throw new Error("入口模块必须 export default 一个 defineDeck(...) 得到的 DeckDoc");
  }
  return { doc: doc as DeckDoc, entryPath, baseDir: dirname(entryPath) };
}
