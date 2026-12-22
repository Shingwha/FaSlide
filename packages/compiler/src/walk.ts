import type { BackgroundDef, DeckDoc, DocNode, GroupNodeDef, LayoutNode } from "@faslide/core";

export function isLayoutKind(kind: string): boolean {
  return kind === "container";
}

export function isContainerNode(node: DocNode): node is LayoutNode | GroupNodeDef {
  return node.kind === "group" || isLayoutKind(node.kind);
}

/** Visit every doc node in paint order, descending into groups and layout containers. */
export function walkDocNodes(nodes: readonly DocNode[], visit: (node: DocNode) => void): void {
  for (const node of nodes) {
    visit(node);
    if (isContainerNode(node)) walkDocNodes(node.children, visit);
  }
}

export function collectBackgroundImageRefs(background: BackgroundDef | undefined, sink: Set<string>): void {
  for (const layer of background?.layers ?? []) {
    if (layer.kind === "image") sink.add(layer.asset);
  }
}

/** Collect every image referenced by backgrounds or nodes across the document. */
export function collectDocumentModelRefs(doc: DeckDoc): Set<string> {
  const models = new Set<string>();
  for (const section of doc.sections) {
    for (const slide of section.slides) {
      walkDocNodes(slide.nodes, (node) => {
        if (node.kind === "model3D") models.add(node.asset);
      });
    }
  }
  return models;
}

export function collectDocumentImageRefs(doc: DeckDoc): Set<string> {
  const images = new Set<string>();
  collectBackgroundImageRefs(doc.defaults?.background, images);
  for (const section of doc.sections) {
    collectBackgroundImageRefs(section.background, images);
    for (const slide of section.slides) {
      collectBackgroundImageRefs(slide.background, images);
      walkDocNodes(slide.nodes, (node) => {
        if (node.kind === "picture") images.add(node.asset);
      });
    }
  }
  return images;
}
