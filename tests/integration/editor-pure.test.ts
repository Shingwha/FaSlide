import { describe, expect, it } from "vitest";
import { createStarterDeck } from "@faslide/sdk";
import {
  addPresetShapeNode, addSlide, deleteDocNodes, duplicateNode, moveSlide, translateDocNodes,
  updateImageNode, updateNodeFrame, updateShapeParagraphs, updateShapeStyle, writeThemeColor,
} from "../../apps/studio/src/editor";
import { resizeFrame } from "../../apps/studio/src/EditorOverlay";

function sample() {
  const doc = createStarterDeck("Pure editor helpers");
  const added = addPresetShapeNode(doc, 0, "triangle");
  return { doc: added.doc, id: added.nodeId };
}

describe("basic pure editor commands", () => {
  it("adds, moves, resizes, translates and deletes one top-level node", () => {
    const { doc, id } = sample();
    const moved = updateNodeFrame(doc, id, { x: 120, y: 80, width: 160, height: 90 });
    const translated = translateDocNodes(moved, [id], 12.5, -4);
    expect(translated.sections[0]!.slides[0]!.nodes.find((node) => node.id === id)?.frame).toEqual({ x: 132.5, y: 76, width: 160, height: 90 });
    expect(deleteDocNodes(translated, [id]).sections[0]!.slides[0]!.nodes.some((node) => node.id === id)).toBe(false);
    expect(resizeFrame({ x: 0, y: 0, width: 100, height: 80 }, "move", 10, 5)).toEqual({ x: 10, y: 5, width: 100, height: 80 });
    expect(resizeFrame({ x: 0, y: 0, width: 100, height: 80 }, "se", 20, 10)).toEqual({ x: 0, y: 0, width: 120, height: 90 });
    expect(resizeFrame({ x: 0, y: 0, width: 100, height: 80 }, "w", 500, 0).width).toBe(24);
  });

  it("edits basic style, paragraph runs and image asset without touching unrelated properties", () => {
    const { doc, id } = sample();
    const styled = updateShapeStyle(doc, id, { fill: { kind: "solid", color: "primary" }, stroke: null });
    const shape = styled.sections[0]!.slides[0]!.nodes.find((node) => node.id === id);
    expect(shape?.kind === "shape" ? shape.fill : null).toEqual({ kind: "solid", color: "primary" });
    expect(shape?.kind === "shape" ? shape.stroke : "x").toBeNull();
    const text = updateShapeParagraphs(styled, id, [{ text: "更清晰的表达", runs: [{ text: "更" }, { text: "清晰", marks: ["strong"] }, { text: "的表达" }] }]);
    const textShape = text.sections[0]!.slides[0]!.nodes.find((node) => node.id === id);
    expect(textShape?.kind === "shape" ? textShape.text?.paragraphs[0]?.runs : []).toEqual([{ text: "更" }, { text: "清晰", marks: ["strong"] }, { text: "的表达" }]);

    const withImage = sample();
    const image = { kind: "image" as const, id: "img", frame: { x: 0, y: 0, width: 40, height: 40 }, asset: "assets/old.png", fit: "contain" as const, alt: "保留", crop: { left: 0.1, top: 0, right: 0, bottom: 0 } };
    const imageDoc = { ...withImage.doc, sections: withImage.doc.sections.map((s, i) => i === 0 ? { ...s, slides: s.slides.map((sl, j) => j === 0 ? { ...sl, nodes: [...sl.nodes, image] } : sl) } : s) };
    const replaced = updateImageNode(imageDoc, "img", { asset: "assets/new.png" }).sections[0]!.slides[0]!.nodes.find((node) => node.id === "img");
    expect(replaced).toMatchObject({ asset: "assets/new.png", fit: "contain", alt: "保留", crop: image.crop });
  });

  it("duplicates a node and manages basic page operations", () => {
    const { doc, id } = sample();
    const copied = duplicateNode(doc, id);
    expect(copied.nodeId).not.toBe(id);
    expect(copied.doc.sections[0]!.slides[0]!.nodes.filter((node) => node.id === copied.nodeId)).toHaveLength(1);
    const added = addSlide(doc);
    expect(added.pageIndex).toBe(2);
    const moved = moveSlide(added.doc, 2, -1);
    expect(moved.pageIndex).toBe(1);
    expect(moved.doc.theme.name).toBe("Deck theme");
    const painted = writeThemeColor(moved.doc, moved.doc.theme.defaultScheme, "primary", "#123456");
    expect(painted.theme.colors.default!.tokens.primary).toBe("#123456");
    expect(moved.doc.theme.colors.default!.tokens.primary).not.toBe("#123456");
    expect(writeThemeColor(moved.doc, "default", "notAToken", "#123456")).toBe(moved.doc);
  });
});
