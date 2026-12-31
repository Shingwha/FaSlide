import type { Scene } from "@faslide/ir";

import type { BrowserRuntime } from "./browser-runtime";

export interface RenderResources {
  fonts?: Record<string, string>;
  images?: Record<string, string>;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function inlineScript(value: string): string {
  return value.replace(/<\/script/gi, "<\\/script");
}

function payloadJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Build one self-contained HTML document that renders every Scene page stacked vertically. */
export function renderHtml(scene: Scene, resources: RenderResources, runtime: BrowserRuntime): string {
  const payload = payloadJson({ scene, resources });
  return (
    "<!doctype html>\n" +
    '<html><head><meta charset="utf-8">' +
    `<title>${escapeHtml(scene.name)}</title>` +
    `<style>${runtime.css.replace(/<\/style/gi, "<\\/style")}</style>` +
    "<style>html,body{margin:0;padding:0;background:#ffffff;}#root{display:flex;flex-direction:column;align-items:flex-start;}</style>" +
    "</head><body><div id=\"root\"></div>" +
    `<script>window.__FASLIDE_RENDER__=${payload};</script>` +
    `<script>${inlineScript(runtime.js)}</script>` +
    "</body></html>\n"
  );
}
