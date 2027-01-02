import { createRequire } from "node:module";
import { beforeAll, describe, expect, it } from "vitest";
import * as S from "@faslide/sdk";
import type { FontRegistry } from "@faslide/fonts";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts } from "../support/compiler";

const require = createRequire(import.meta.url);
const { JSDOM } = require("jsdom") as { JSDOM: new (html?: string) => { window: { DOMParser: new () => DOMParser } } };

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

describe("exported package XML", () => {
  it("keeps every XML part well-formed, including ChartEx legends and area outline overlays", async () => {
    const theme = S.defineTheme({
  id: "pptx-xml-wellformed-test", colors: { ...COLORS } });
    const result = await compileOk(theme, [
      S.chart({
        id: "tree", type: "treemap", seriesName: "Budget", title: "Budget",
        showLegend: true, legendPosition: "bottom",
        nodes: [{ name: "Root", children: [{ name: "A", value: 1 }, { name: "B", value: 2 }] }],
        frame: [20, 20, 320, 220],
      }),
      S.chart({
        id: "sun", type: "sunburst", seriesName: "Habitats", title: "Habitats",
        showLegend: true, legendPosition: "right",
        nodes: [{ name: "Root", children: [{ name: "A", children: [{ name: "A1", value: 1 }, { name: "A2", value: 2 }] }, { name: "B", value: 3 }] }],
        frame: [360, 20, 320, 220],
      }),
      S.chart({
        id: "area", type: "area", categories: ["A", "B"],
        series: [{ name: "One", values: [1, 2] }, { name: "Two", values: [2, 1] }],
        showLegend: true, showDataLabels: true, frame: [20, 260, 320, 220],
      }),
      S.chart({
        id: "combo", type: "combo", categories: ["A", "B"],
        series: [{ name: "Bars", type: "column", values: [1, 2] }, { name: "Band", type: "area", values: [2, 1] }],
        showLegend: true, frame: [360, 260, 320, 220],
      }),
      S.chart({
        id: "line", type: "line", categories: ["A", "B"], series: [{ name: "Trend", values: [1, 2] }],
        title: "Trend", showLegend: true, showDataLabels: true, frame: [700, 260, 320, 220],
      }),
    ], { fonts });
    const { bytes } = await writePptx({ scene: result.scene, assets: new Map(), fonts }, { deterministic: true });
    const zip = unzipSync(bytes);
    expect(Object.keys(zip).some((path) => path.startsWith("ppt/charts/chartEx"))).toBe(true);
    const parser = new (new JSDOM().window.DOMParser)();
    const failures: string[] = [];
    for (const [path, data] of Object.entries(zip)) {
      if (!path.endsWith(".xml") && !path.endsWith(".rels")) continue;
      const doc = parser.parseFromString(strFromU8(data), "application/xml");
      if (doc.getElementsByTagName("parsererror").length > 0) failures.push(path);
    }
    expect(failures).toEqual([]);
  });
});
