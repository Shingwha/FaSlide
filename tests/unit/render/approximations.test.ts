import { describe, expect, it } from "vitest";
import type { Scene } from "@faslide/ir";
import { previewApproximationDiagnostics } from "../../../packages/render/src/approximations";

function sceneWith(node: Record<string, unknown>, background: Scene["pages"][number]["background"] = [{ kind: "solid", color: "#ffffff" }]): Scene {
  return {
    schema: 1,
    name: "approx",
    size: { width: 400, height: 300 },
    meta: { title: "approx" },
    fontEmbedding: "subset",
    assets: { fonts: {}, images: {} },
    pages: [{ id: "page", index: 0, background, nodes: [{ id: "n", kind: "shape", frame: { x: 0, y: 0, width: 100, height: 100 }, layer: "content", opacity: 1, geometry: { kind: "rect" }, ...node } as any] }],
  };
}

describe("preview fidelity diagnostics", () => {
  it("stays silent for exact features", () => {
    const scene = sceneWith({ fill: { kind: "linearGradient", angle: 45, stops: [{ position: 0, color: "#000000" }, { position: 1, color: "#ffffff" }] } });
    expect(previewApproximationDiagnostics(scene)).toEqual([]);
  });

  it("reports registered approximations once per page with their labels", () => {
    const scene = sceneWith({
      fill: { kind: "pattern", pattern: "pct20", foreground: "#000000", background: "#ffffff" },
      glow: { color: "#f59e0b", radius: 10 },
    }, [{ kind: "solid", color: "#ffffff" }]);
    const diagnostics = previewApproximationDiagnostics(scene);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]!.code).toBe("PREVIEW_APPROXIMATION");
    expect(diagnostics[0]!.message).toContain("pattern fill");
    expect(diagnostics[0]!.message).toContain("glow");
  });

  it("flags charts, ChartEx, equations and off-center radial gradients", () => {
    const scene = sceneWith({
      fill: { kind: "radialGradient", focus: { x: 0.2, y: 0.3 }, stops: [{ position: 0, color: "#ffffff" }, { position: 1, color: "#000000" }] },
    });
    scene.pages[0]!.nodes.push(
      { id: "c", kind: "chart", frame: { x: 0, y: 0, width: 100, height: 100 }, layer: "content", opacity: 1, chart: { type: "column", categories: [], series: [], showLegend: false, legendPosition: "bottom", showDataLabels: false, style: {} } } as any,
      { id: "cx", kind: "chartex", frame: { x: 0, y: 0, width: 100, height: 100 }, layer: "content", opacity: 1, chart: {} } as any,
      { id: "eq", kind: "equation", frame: { x: 0, y: 0, width: 100, height: 50 }, layer: "content", opacity: 1, latex: "x", mathml: "<math/>", fontSize: 20, color: "#000000", align: "center" } as any,
    );
    const [diagnostic] = previewApproximationDiagnostics(scene);
    expect(diagnostic!.message).toContain("chart layout");
    expect(diagnostic!.message).toContain("ChartEx layout");
    expect(diagnostic!.message).toContain("equation typography");
    expect(diagnostic!.message).toContain("off-center radial gradient");
  });
});
