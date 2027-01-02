// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { ResolvedChartStyle, ResolvedTextBody, Scene } from "@faslide/ir";

import { renderScenePage, SceneRenderer } from "@faslide/scene-web";

const chartStyle: ResolvedChartStyle = {
  fontStack: "Test Sans",
  fontFamily: "Test Sans",
  titleFontFamily: "Test Sans",
  labelFontFamily: "Test Sans",
  axisFontFamily: "Test Sans",
  legendFontFamily: "Test Sans",
  titleSize: 18,
  labelSize: 12,
  axisSize: 11,
  legendSize: 11,
  titleColor: "#111111",
  labelColor: "#333333",
  axisColor: "#555555",
  legendColor: "#444444",
  gridColor: "#dddddd",
  gridWidth: 0.75,
  gridVisible: true,
  chartArea: { fill: null, stroke: null, shadow: null },
  plotArea: { fill: null, stroke: null, shadow: null },
  axes: {
    category: { visible: true, line: { color: "#555555", width: 1, dash: "solid" }, ticks: "outside" },
    value: { visible: true, line: { color: "#555555", width: 1, dash: "solid" }, ticks: "outside" },
  },
  series: { fill: null, stroke: null, lineWidth: 2, gapWidth: 150, overlap: 0, markerSymbol: "circle", markerSize: 6 },
  dataLabels: { showValue: true, showCategoryName: false, showSeriesName: false, showPercent: false, showBubbleSize: false },
  roles: {
    title: { fontFamily: "Test Sans", size: 18, color: "#111111", italic: false, underline: false, strike: false, fontWeight: 600, tracking: 0 },
    label: { fontFamily: "Test Sans", size: 12, color: "#333333", italic: false, underline: false, strike: false, fontWeight: 400, tracking: 0 },
    axis: { fontFamily: "Test Sans", size: 11, color: "#555555", italic: false, underline: false, strike: false, fontWeight: 400, tracking: 0 },
    legend: { fontFamily: "Test Sans", size: 11, color: "#444444", italic: false, underline: false, strike: false, fontWeight: 400, tracking: 0 },
  },
};

const textBody: ResolvedTextBody = {
  role: "body",
  align: "left",
  verticalAlign: "top",
  inset: { top: 0, right: 0, bottom: 0, left: 0 },
  fit: "fixed",
  contentHeight: 24,
  paragraphs: [{
    role: "body",
    align: "left",
    spaceBefore: 0,
    spaceAfter: 0,
    logicalRuns: [],
    lines: [{
      x: 0,
      top: 0,
      width: 120,
      height: 24,
      baseline: 18,
      fontSize: 16,
      spans: [
        { text: "plain ", fontFaceId: "body", fontFamily: "Test Sans", fontSize: 16, fontWeight: 400, italic: false, underline: false, strike: false, color: "#111111", tracking: 0, kerning: false, x: 0, width: 50, glyphs: [] },
        { text: "strike", fontFaceId: "body", fontFamily: "Test Sans", fontSize: 16, fontWeight: 400, italic: false, underline: false, strike: true, color: "#111111", tracking: 0, kerning: false, x: 50, width: 70, glyphs: [] },
      ],
    }],
  }],
};

const scene: Scene = {
  schema: 2,
  name: "Renderer Test",
  size: { width: 1280, height: 720 },
  meta: { title: "Renderer Test" },
  fontEmbedding: "subset",
  assets: { fonts: {}, images: { orbit: { id: "orbit", mime: "image/png", width: 100, height: 100, hash: "test" } } },
  pages: [{
    id: "page",
    index: 0,
    name: "Original page",
    background: [{ kind: "solid", color: "#ffffff" }],
    nodes: [
      { id: "heart", kind: "shape", frame: { x: 20, y: 20, width: 220, height: 200 }, layer: "content", opacity: 1, geometry: { kind: "preset", name: "heart" }, fill: { kind: "solid", color: "#e4572e" } },
      { id: "formula", kind: "equation", frame: { x: 280, y: 20, width: 360, height: 120 }, layer: "content", opacity: 1, latex: "x^2 + y^2 = z^2", mathml: '<math xmlns="http://www.w3.org/1998/Math/MathML"><msup><mi>x</mi><mn>2</mn></msup></math>', fontSize: 28, color: "#111111", align: "center" },
      { id: "styled", kind: "shape", frame: { x: 20, y: 260, width: 620, height: 100 }, layer: "content", opacity: 1, geometry: { kind: "rect" }, text: textBody },
      { id: "chart", kind: "chart", frame: { x: 280, y: 160, width: 360, height: 220 }, layer: "content", opacity: 1, chart: { type: "column", categories: ["A", "B"], series: [{ name: "Value", values: [2, 3], color: "#0d5c63" }], showLegend: false, legendPosition: "bottom", showDataLabels: false, style: chartStyle } },
      { id: "table", kind: "table", frame: { x: 20, y: 400, width: 320, height: 100 }, layer: "content", opacity: 1, columnWidths: [160, 160], rowHeights: [50, 50], cells: [{ row: 0, col: 0, colSpan: 1, rowSpan: 1 }, { row: 0, col: 1, colSpan: 1, rowSpan: 1 }], borderColor: "#cccccc", borderWidth: 1 },
      { id: "orbit", kind: "picture", frame: { x: 900, y: 300, width: 240, height: 200 }, layer: "content", opacity: 1, asset: "orbit", fit: "contain", alt: "Orbit" },
    ],
  }],
};

const resources = { images: { orbit: "/images/orbit.png" } };

describe("Scene Web renderer", () => {
  it("paints preset geometry, equations, styled text, charts, tables, and pictures", () => {
    const page = renderScenePage(scene, 0, resources);
    expect(page.dataset.pageId).toBe("page");
    expect(page.querySelector('[data-node-id="heart"] path')).not.toBeNull();
    expect(page.querySelector('[data-node-id="formula"] math')).not.toBeNull();
    expect(page.querySelector('[data-node-id="styled"] .sf-span:last-child')?.textContent).toContain("strike");
    expect((page.querySelector('[data-node-id="styled"] .sf-span:last-child') as HTMLElement).style.textDecoration).toContain("line-through");
    expect(page.querySelector('[data-node-id="chart"] svg.sf-chart-svg')).not.toBeNull();
    expect(page.querySelector('[data-node-id="chart"] svg text')?.getAttribute("font-family")).toContain("__faslide_scene_");
    expect(page.querySelector('[data-node-id="chart"] svg text')?.getAttribute("font-family")).toContain("Test Sans");
    expect(page.querySelectorAll('[data-node-id="table"] .sf-table-cell')).toHaveLength(2);
    expect((page.querySelector('[data-node-id="orbit"] img') as HTMLImageElement).style.objectFit).toBe("contain");
  });

  it("projects text as semantic flow and exposes selectable reading mode on request", () => {
    const hidden = renderScenePage(scene, 0, resources);
    expect(hidden.classList.contains("sf-selectable")).toBe(false);
    expect(hidden.getAttribute("aria-label")).toBe("Page 1 · Original page");
    const hiddenText = hidden.querySelector('[data-node-id="styled"] .sf-text')!;
    expect(hiddenText.getAttribute("aria-hidden")).toBe("true");
    expect(hiddenText.querySelector(".sf-para > .sf-line > .sf-span")).not.toBeNull();
    const hiddenLine = hiddenText.querySelector(".sf-line") as HTMLElement;
    expect(hiddenLine.style.position).toBe("");
    expect(hiddenLine.style.marginLeft).toBe("0px");
    expect((hiddenText.querySelector(".sf-span") as HTMLElement).style.pointerEvents).toBe("");

    const selectable = renderScenePage(scene, 0, resources, { selectable: true });
    expect(selectable.classList.contains("sf-selectable")).toBe(true);
    const text = selectable.querySelector('[data-node-id="styled"] .sf-text')!;
    expect(text.hasAttribute("aria-hidden")).toBe(false);

    const renderer = new SceneRenderer(scene, resources, { loadFonts: false, selectable: true });
    expect(renderer.getPage("page").classList.contains("sf-selectable")).toBe(true);
    renderer.destroy();
  });

  it("updates keyed pages without rebuilding unchanged node identities", () => {
    const renderer = new SceneRenderer(scene, resources, { loadFonts: false });
    const page = renderer.getPage("page");
    const heart = page.querySelector('[data-node-id="heart"]');
    const updated = structuredClone(scene);
    updated.pages[0]!.name = "Updated page";
    renderer.update(updated, resources);
    expect(renderer.getPage("page")).toBe(page);
    expect(page.querySelector('[data-node-id="heart"]')).toBe(heart);
    expect(page.getAttribute("aria-label")).toContain("Updated page");
  });

  it("uses SVG picture resources directly", () => {
    const svgScene = structuredClone(scene);
    svgScene.pages[0]!.nodes.push({
      id: "vector",
      kind: "picture",
      frame: { x: 80, y: 80, width: 240, height: 120 },
      layer: "content",
      opacity: 1,
      asset: "vector",
      fit: "contain",
      alt: "Vector",
    });
    const page = renderScenePage(svgScene, 0, { images: { orbit: "/images/orbit.png", vector: "/images/vector.svg" } });
    expect(page.querySelector('[data-node-id="vector"] img')?.getAttribute("src")).toBe("/images/vector.svg");
  });

  it("clips pictures with preset and path masks", () => {
    const masked = structuredClone(scene);
    masked.pages[0]!.nodes.push(
      { id: "masked-preset", kind: "picture", frame: { x: 80, y: 80, width: 240, height: 200 }, layer: "content", opacity: 1, asset: "orbit", fit: "cover", mask: { kind: "preset", name: "heart" } },
      { id: "masked-path", kind: "picture", frame: { x: 360, y: 80, width: 240, height: 200 }, layer: "content", opacity: 1, asset: "orbit", fit: "cover", mask: { kind: "path", viewBox: { width: 100, height: 100 }, commands: [{ type: "M", x: 0, y: 0 }, { type: "L", x: 100, y: 0 }, { type: "L", x: 50, y: 100 }, { type: "Z" }] } },
    );
    const page = renderScenePage(masked, 0, resources);
    const presetClip = (page.querySelector('[data-node-id="masked-preset"] .sf-image') as HTMLElement).style.clipPath;
    const pathClip = (page.querySelector('[data-node-id="masked-path"] .sf-image') as HTMLElement).style.clipPath;
    expect(presetClip).toContain("path(");
    expect(pathClip).toContain("path(");
  });

  it("renders connectors, radial gradients, patterns, and glow", () => {
    const decorated = structuredClone(scene);
    decorated.pages[0]!.nodes.push(
      { id: "wire", kind: "shape", frame: { x: 100, y: 100, width: 240, height: 160 }, layer: "content", opacity: 1, geometry: { kind: "connector", routing: "elbow" }, stroke: { color: "#111827", width: 2, dash: "solid", endArrow: "triangle" } },
      { id: "wire-v", kind: "shape", frame: { x: 200, y: 300, width: 80, height: 120 }, layer: "content", opacity: 1, geometry: { kind: "connector", routing: "elbow", axis: "vertical" }, stroke: { color: "#111827", width: 2, dash: "solid", endArrow: "triangle" } },
      { id: "orb", kind: "shape", frame: { x: 400, y: 100, width: 160, height: 160 }, layer: "content", opacity: 1, geometry: { kind: "ellipse" }, fill: { kind: "radialGradient", stops: [{ position: 0, color: "#ffffff" }, { position: 1, color: "#1f3a93" }], focus: { x: 0.4, y: 0.4 } }, glow: { color: "#f59e0b", radius: 18 } },
      { id: "weave", kind: "shape", frame: { x: 600, y: 100, width: 160, height: 160 }, layer: "content", opacity: 1, geometry: { kind: "rect" }, fill: { kind: "pattern", pattern: "pct20", foreground: "#1f3a93", background: "#ffffff" } },
    );
    const page = renderScenePage(decorated, 0, resources);
    expect(page.querySelector('[data-node-id="wire"] path')?.getAttribute("d")).toContain("L");
    // End arrow (triangle, width 2) trims the shaft by 3 × width = 6 px at the tip.
    expect(page.querySelector('[data-node-id="wire-v"] path')?.getAttribute("d")).toBe("M0 0 L0 60 L80 60 L80 114");
    expect(page.querySelector('[data-node-id="orb"] svg')?.innerHTML).toContain("radialGradient");
    expect(page.querySelector('[data-node-id="orb"] svg')?.innerHTML).toContain("feGaussianBlur");
    expect(page.querySelector('[data-node-id="orb"] ellipse')?.getAttribute("filter")).toContain("sfglow-");
    expect(page.querySelector('[data-node-id="weave"] svg')?.innerHTML).toContain("<pattern");
  });

  it("paints table pattern fills and resolved connector routes", () => {
    const decorated = structuredClone(scene);
    decorated.pages[0]!.nodes.push(
      { id: "pattern-table", kind: "table", frame: { x: 400, y: 400, width: 160, height: 50 }, layer: "content", opacity: 1, columnWidths: [160], rowHeights: [50], cells: [{ row: 0, col: 0, colSpan: 1, rowSpan: 1, fill: { kind: "pattern", pattern: "pct20", foreground: "#1f3a93", background: "#ffffff" } }], borderColor: "#cccccc", borderWidth: 1 },
      { id: "routed", kind: "shape", frame: { x: 100, y: 100, width: 200, height: 120 }, layer: "content", opacity: 1, geometry: { kind: "connector", routing: "elbow", axis: "horizontal", route: { kind: "elbow", points: [{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 120 }, { x: 200, y: 120 }] } }, stroke: { color: "#111827", width: 2, dash: "solid" } },
    );
    const page = renderScenePage(decorated, 0, resources);
    const cell = page.querySelector('[data-node-id="pattern-table"] .sf-table-cell') as HTMLElement;
    expect(cell.style.background).toContain("data:image/svg+xml");
    expect(page.querySelector('[data-node-id="routed"] path')?.getAttribute("d")).toBe("M0 0 L120 0 L120 120 L200 120");
  });

  it("removes deleted page views and releases renderer DOM", () => {
    const renderer = new SceneRenderer(scene, resources, { loadFonts: false });
    const page = renderer.getPage("page");
    const updated = structuredClone(scene);
    updated.pages = [];
    renderer.update(updated, resources);
    expect(renderer.view("page")).toBeUndefined();
    expect(page.childElementCount).toBe(0);
    renderer.destroy();
    expect(() => renderer.getPage("page")).toThrow(/destroyed/);
  });

  it("paints axis-aligned lines that collapse one axis", () => {
    const stroke = { color: "#111111", width: 1, dash: "solid" as const };
    const linesScene: Scene = {
      ...scene,
      pages: [{
        id: "lines",
        index: 0,
        background: [{ kind: "solid", color: "#ffffff" }],
        nodes: [
          { id: "vertical", kind: "shape", frame: { x: 100, y: 40, width: 0, height: 60 }, layer: "content", opacity: 1, geometry: { kind: "line" }, stroke },
          { id: "horizontal", kind: "shape", frame: { x: 40, y: 140, width: 200, height: 0 }, layer: "content", opacity: 1, geometry: { kind: "line" }, stroke },
        ],
      }],
    };
    const page = renderScenePage(linesScene, 0);

    const verticalSvg = page.querySelector('[data-node-id="vertical"] svg') as SVGSVGElement;
    expect(verticalSvg.getAttribute("width")).toBe("1");
    expect(verticalSvg.getAttribute("height")).toBe("60");
    expect(verticalSvg.style.left).toBe("-0.5px");
    const verticalLine = verticalSvg.querySelector("line")!;
    expect(["x1", "x2", "y1", "y2"].map((name) => verticalLine.getAttribute(name))).toEqual(["0.5", "0.5", "0", "60"]);

    const horizontalSvg = page.querySelector('[data-node-id="horizontal"] svg') as SVGSVGElement;
    expect(horizontalSvg.getAttribute("width")).toBe("200");
    expect(horizontalSvg.getAttribute("height")).toBe("1");
    expect(horizontalSvg.style.top).toBe("-0.5px");
    const horizontalLine = horizontalSvg.querySelector("line")!;
    expect(["x1", "x2", "y1", "y2"].map((name) => horizontalLine.getAttribute(name))).toEqual(["0", "200", "0.5", "0.5"]);
  });
});
