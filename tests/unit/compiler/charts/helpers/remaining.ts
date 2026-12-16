import type { ChartSpecDef, ResolvedChartSpec } from "@faslide/core";
import { unzipSync } from "@faslide/core/zip";
import { chart, defineDeck, defineSlide, section } from "@faslide/sdk";
import { buildChartParts, resolveChartSpec } from "../../../../../packages/compiler/src/charts/index";
import { compileDeck, loadThemeFonts } from "../../../../../packages/compiler/src/index";
import { writePptx } from "../../../../../packages/pptx/src/index";
import { renderChartSvg } from "../../../../../packages/scene-web/src/chart";
import { atelierTheme } from "./fixtures";

export class FakeElement {
  tagName: string;
  attrs: Record<string, string> = {};
  children: FakeElement[] = [];
  textContent = "";
  constructor(tag: string) {
    this.tagName = tag;
  }
  setAttribute(key: string, value: string): void {
    this.attrs[key] = String(value);
  }
  appendChild(child: FakeElement): FakeElement {
    this.children.push(child);
    return child;
  }
}

const originalDocument = (globalThis as { document?: unknown }).document;

export function restoreDocument(): void {
  if (originalDocument === undefined) delete (globalThis as { document?: unknown }).document;
  else (globalThis as { document?: unknown }).document = originalDocument;
}

export function resolveOk(spec: ChartSpecDef): ResolvedChartSpec {
  const result = resolveChartSpec(spec, atelierTheme, "paper");
  if (!result.chart || result.diagnostics.length > 0) {
    throw new Error(`resolve failed: ${result.diagnostics.map((item) => item.message).join("; ")}`);
  }
  return result.chart;
}

export function partsOf(spec: ChartSpecDef) {
  return buildChartParts(resolveOk(spec), { chartId: 1 });
}

export function renderSvg(spec: ChartSpecDef, width = 640, height = 360): FakeElement {
  const resolved = resolveOk(spec);
  (globalThis as { document?: unknown }).document = {
    createElementNS: (_ns: string, tag: string) => new FakeElement(tag),
  };
  try {
    return renderChartSvg(resolved, width, height) as unknown as FakeElement;
  } finally {
    restoreDocument();
  }
}

export function allNodes(root: FakeElement): FakeElement[] {
  const out: FakeElement[] = [];
  const walk = (node: FakeElement): void => {
    for (const child of node.children) {
      out.push(child);
      walk(child);
    }
  };
  walk(root);
  return out;
}

export async function buildDeckZip(spec: ChartSpecDef) {
  const doc = defineDeck(
    { title: "Remaining charts", author: "FaSlide", language: "zh-CN", theme: atelierTheme },
    [
      section("main", { colorScheme: "paper" }, [
        defineSlide({ id: "page-1" }, [chart(spec, { id: "chart-1", box: [64, 80, 960, 560] })]),
      ]),
    ],
  );
  const assets = new Map();
  const fonts = await loadThemeFonts(doc.theme, assets);
  const compiled = await compileDeck(doc, { assets, fonts });
  if (compiled.diagnostics.some((item) => item.severity === "error")) {
    throw new Error(compiled.diagnostics.filter((item) => item.severity === "error").map((item) => item.message).join("; "));
  }
  const bytes = await writePptx(compiled.scene, { fonts, images: assets }, { deterministic: true, embedFonts: false });
  return { compiled, zip: unzipSync(bytes) };
}
