// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { Scene } from "@faslide/ir";
import { renderScenePage } from "@faslide/scene-web";

function shapeScene(node: Record<string, unknown>): Scene {
  return {
    schema: 1, name: "paint", size: { width: 400, height: 300 }, meta: { title: "paint" }, fontEmbedding: "subset",
    assets: { fonts: {}, images: {} },
    pages: [{ id: "page", index: 0, background: [{ kind: "solid", color: "#ffffff" }], nodes: [{ id: "n", kind: "shape", frame: { x: 0, y: 0, width: 200, height: 100 }, layer: "content", opacity: 1, geometry: { kind: "rect" }, ...node } as any] }],
  };
}

function renderShapeNode(node: Record<string, unknown>): SVGSVGElement {
  return renderScenePage(shapeScene(node), 0).querySelector('[data-node-id="n"] svg') as SVGSVGElement;
}

describe("PowerPoint paint / geometry parity (web projection)", () => {
  it("projects stroke cap, join and dash arrays from the shared dash model", () => {
    const svg = renderShapeNode({
      fill: { kind: "solid", color: "#1f3a93" },
      stroke: { color: "#111827", width: 2, dash: "dash", dasharray: "lgDash", linecap: "round", linejoin: "bevel" },
    });
    const rect = svg.querySelector("rect")!;
    expect(rect.getAttribute("stroke-linecap")).toBe("round");
    expect(rect.getAttribute("stroke-linejoin")).toBe("bevel");
    expect(rect.getAttribute("stroke-dasharray")).toBe("16 6");
    const custom = renderShapeNode({ stroke: { color: "#111827", width: 2, dash: "dash", dasharray: "8 5" } });
    expect(custom.querySelector("rect")!.getAttribute("stroke-dasharray")).toBe("8 5");
    const presetDot = renderShapeNode({ stroke: { color: "#111827", width: 2, dash: "dot" } });
    expect(presetDot.querySelector("rect")!.getAttribute("stroke-dasharray")).toBe("2 6");
  });

  it("scales path coordinates instead of the element so strokes keep their width", () => {
    const svg = renderShapeNode({
      geometry: { kind: "path", viewBox: { width: 100, height: 100 }, commands: [{ type: "M", x: 0, y: 0 }, { type: "L", x: 100, y: 0 }, { type: "L", x: 50, y: 100 }, { type: "Z" }] },
      stroke: { color: "#111827", width: 4, dash: "solid" },
    });
    const path = svg.querySelector("path")!;
    expect(path.getAttribute("transform")).toBeNull();
    expect(path.getAttribute("d")).toBe("M0 0 L200 0 L100 100 Z");
    expect(path.getAttribute("stroke-width")).toBe("4");
  });

  it("fits gradients to the shape box with PowerPoint geometry and dense linear-RGB stops", () => {
    const linear = renderShapeNode({
      fill: { kind: "linearGradient", angle: 45, stops: [{ position: 0, color: "#d22b2b" }, { position: 1, color: "#2456d6" }] },
    });
    expect(linear.innerHTML).toContain('gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="100"');
    expect((linear.innerHTML.match(/<stop /g) ?? []).length).toBe(25);
    const radial = renderShapeNode({
      fill: { kind: "radialGradient", stops: [{ position: 0, color: "#e8b300" }, { position: 1, color: "#111111" }] },
    });
    expect(radial.innerHTML).toContain(`r="${Math.round(Math.hypot(200, 100) / 2 * 10000) / 10000}"`);
    expect(radial.innerHTML).toContain('cx="100" cy="50"');
  });

  it("draws preset shading with PowerPoint lumMod colours and applies node opacity per paint", () => {
    const svg = renderShapeNode({
      geometry: { kind: "preset", name: "cube" },
      fill: { kind: "solid", color: "#d22b2b" },
      opacity: 0.5,
    });
    const fills = [...svg.querySelectorAll("path")].map((path) => path.getAttribute("fill"));
    expect(fills).toContain("#dc5454"); // lightenLess 1.2
    expect(fills).toContain("#a82222"); // darkenLess 0.8
    const filled = [...svg.querySelectorAll("path")].filter((path) => path.getAttribute("fill") !== "none");
    expect(filled.length).toBeGreaterThan(0);
    expect(filled.every((path) => Number(path.getAttribute("fill-opacity")) === 0.5)).toBe(true);
  });

  it("draws PowerPoint medium line-end arrowheads at 3x the line width", () => {
    const arrowScene = (kind: "triangle" | "stealth" | "diamond" | "oval", width: number): Scene => ({
      schema: 1, name: "arrow", size: { width: 400, height: 200 }, meta: { title: "arrow" }, fontEmbedding: "subset",
      assets: { fonts: {}, images: {} },
      pages: [{
        id: "page", index: 0, background: [{ kind: "solid", color: "#ffffff" }],
        nodes: [{
          id: "n", kind: "shape", frame: { x: 0, y: 0, width: 200, height: 0 }, layer: "content", opacity: 1,
          geometry: { kind: "line" },
          stroke: { color: "#111827", width, dash: "solid", endArrow: kind },
        } as any],
      }],
    });
    const svgFor = (kind: "triangle" | "stealth" | "diamond" | "oval", width: number) =>
      renderScenePage(arrowScene(kind, width), 0).querySelector('[data-node-id="n"] svg') as SVGSVGElement;
    // Line end is (200, 0.5) after the 1px collapsed-axis viewport.
    const oval = svgFor("oval", 4).querySelector("circle")!;
    expect(oval.getAttribute("r")).toBe("6");
    expect(oval.getAttribute("cx")).toBe("200");
    expect(oval.getAttribute("cy")).toBe("0.5");
    const triangle = svgFor("triangle", 4).querySelector("polygon")!;
    expect(triangle.getAttribute("points")).toBe("200.00,0.50 188.00,6.50 188.00,-5.50");
    // Sharp heads trim the shaft to the arrowhead base so the tip stays sharp.
    expect(svgFor("triangle", 4).querySelector("line")!.getAttribute("x2")).toBe("188");
    const stealth = svgFor("stealth", 4).querySelector("polygon")!;
    expect(stealth.getAttribute("points")).toBe("200.00,0.50 188.00,6.50 192.00,0.50 188.00,-5.50");
    expect(svgFor("stealth", 4).querySelector("line")!.getAttribute("x2")).toBe("188");
    const diamond = svgFor("diamond", 6).querySelector("polygon")!;
    expect(diamond.getAttribute("points")).toBe("209.00,0.50 200.00,9.50 191.00,0.50 200.00,-8.50");
    // Diamond/oval are centred on the tip and cover the shaft, so the shaft keeps its full length.
    expect(svgFor("diamond", 6).querySelector("line")!.getAttribute("x2")).toBe("200");
    expect(svgFor("oval", 4).querySelector("line")!.getAttribute("x2")).toBe("200");
  });

  it("draws table borders as a centred overlay and keeps cell text unshifted", () => {
    const border = { color: "#111827", width: 4, dash: "solid" as const, opacity: 0.5 };
    const scene: Scene = {
      schema: 1, name: "table", size: { width: 400, height: 300 }, meta: { title: "table" }, fontEmbedding: "subset",
      assets: { fonts: {}, images: {} },
      pages: [{
        id: "page", index: 0, background: [{ kind: "solid", color: "#ffffff" }],
        nodes: [{
          id: "t", kind: "table", frame: { x: 40, y: 40, width: 300, height: 120 }, layer: "content", opacity: 1,
          columnWidths: [150, 150], rowHeights: [60, 60],
          cells: [{ row: 0, col: 0, colSpan: 1, rowSpan: 1, fill: { kind: "solid", color: "#ffffff" }, borders: { top: border, right: border, bottom: border, left: border } }],
          borderColor: "#111827", borderWidth: 4,
        }],
      }],
    };
    const page = renderScenePage(scene, 0);
    const cell = page.querySelector(".sf-table-cell") as HTMLElement;
    expect(cell.style.borderTop).toBe("");
    expect(cell.style.borderLeft).toBe("");
    const lines = page.querySelectorAll(".sf-table-borders line");
    expect(lines.length).toBe(4);
    expect(lines[0]!.getAttribute("stroke-width")).toBe("4");
    expect(lines[0]!.getAttribute("stroke-opacity")).toBe("0.5");
    // Centred on the grid line: the overlay SVG is table-local, so the top border sits at y = 0.
    expect(Number(lines[0]!.getAttribute("y1"))).toBe(0);
    expect(Number(lines[0]!.getAttribute("y2"))).toBe(0);
  });
});
