import type { Crop, DeckDoc, DocNode, GeometryDef, ImageMaskDef, ImageNodeDef, PaintDef, ParagraphDef, Rect, RunDef, SectionDoc, ShadowDef, ShapeNodeDef, SlideDoc, SlideTransitionType, StrokeDef, Theme } from "@faslide/core";
import { atelierTheme, signalTheme } from "@faslide/core";
import { presetShape as sdkPresetShape, type PresetShapeName } from "@faslide/sdk";

export interface SlideEntry {
  flatIndex: number;
  sectionIndex: number;
  slideIndex: number;
  section: SectionDoc;
  slide: SlideDoc;
}

let editSequence = 0;

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function allSlides(doc: DeckDoc): SlideEntry[] {
  const entries: SlideEntry[] = [];
  doc.sections.forEach((section, sectionIndex) => {
    section.slides.forEach((slide, slideIndex) => entries.push({ flatIndex: entries.length, sectionIndex, slideIndex, section, slide }));
  });
  return entries;
}

export function collectNodeIds(doc: DeckDoc): Set<string> {
  const ids = new Set<string>();
  const visit = (nodes: DocNode[]) => {
    for (const node of nodes) {
      if (node.id) ids.add(node.id);
      if (node.kind === "stack" || node.kind === "row" || node.kind === "grid" || node.kind === "group") visit(node.children);
    }
  };
  for (const entry of allSlides(doc)) visit(entry.slide.nodes);
  return ids;
}

function nextId(doc: DeckDoc, prefix: string): string {
  const ids = collectNodeIds(doc);
  for (;;) {
    editSequence += 1;
    const id = `${prefix}-${Date.now().toString(36)}-${editSequence}`;
    if (!ids.has(id)) return id;
  }
}

export function findNodeLocation(doc: DeckDoc, nodeId: string): { node: DocNode; slide: SlideDoc; flatIndex: number; parent: DocNode[]; index: number } | null {
  const visit = (nodes: DocNode[], slide: SlideDoc, flatIndex: number): { node: DocNode; slide: SlideDoc; flatIndex: number; parent: DocNode[]; index: number } | null => {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]!;
      if (node.id === nodeId) return { node, slide, flatIndex, parent: nodes, index: i };
      if (node.kind === "stack" || node.kind === "row" || node.kind === "grid" || node.kind === "group") {
        const nested = visit(node.children, slide, flatIndex);
        if (nested) return nested;
      }
    }
    return null;
  };
  for (const entry of allSlides(doc)) {
    const found = visit(entry.slide.nodes, entry.slide, entry.flatIndex);
    if (found) return found;
  }
  return null;
}

/** True when a node lives directly in slide.nodes (not inside a layout container). */
export function isTopLevelNode(doc: DeckDoc, nodeId: string): boolean {
  return allSlides(doc).some((entry) => entry.slide.nodes.some((node) => node.id === nodeId));
}

export function getNode(doc: DeckDoc, nodeId: string): DocNode | null {
  return findNodeLocation(doc, nodeId)?.node ?? null;
}

export function updateNodeFrame(doc: DeckDoc, nodeId: string, frame: Rect): DeckDoc {
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  if (!loc) return doc;
  const clean: Rect = {
    x: Math.round(frame.x * 100) / 100,
    y: Math.round(frame.y * 100) / 100,
    width: Math.max(4, Math.round(frame.width * 100) / 100),
    height: Math.max(4, Math.round(frame.height * 100) / 100),
  };
  loc.node.frame = clean;
  return next;
}

/** Serialize persisted runs for the textarea: explicit FormulaRunDef runs round-trip as `\(latex\)` markers. */
export function serializeRunsForEditing(runs: readonly RunDef[]): string {
  return runs.map((run) => (run.kind === "formula" ? `\\(${run.latex}\\)` : run.text)).join("");
}

/** Dialog-ready runs whose character offsets match serializeRunsForEditing() so inline marks stay aligned. */
export function runsForEditing(runs: readonly RunDef[]): Array<{ text: string; marks?: string[] }> {
  return runs.map((run) => {
    const marks = run.marks?.length ? [...new Set(run.marks)] : undefined;
    const text = run.kind === "formula" ? `\\(${run.latex}\\)` : run.text;
    return { text, ...(marks ? { marks } : {}) };
  });
}

export function getShapeText(node: DocNode): string | null {
  if (node.kind !== "shape" || !node.text) return null;
  return node.text.paragraphs.map((p) => serializeRunsForEditing(p.runs)).join("\n");
}

function cleanMarks(marks: string[] | undefined): string[] | undefined {
  if (!marks?.length) return undefined;
  return [...new Set(marks)];
}

function sameMarks(a: string[] | undefined, b: string[] | undefined): boolean {
  const left = a ?? [];
  const right = b ?? [];
  return left.length === right.length && left.every((mark) => right.includes(mark));
}

function pushTextRun(target: RunDef[], text: string, marks: string[] | undefined): void {
  if (!text) return;
  const last = target[target.length - 1];
  if (last && last.kind !== "formula" && sameMarks(last.marks, marks)) {
    last.text += text;
    return;
  }
  target.push({ text, ...(marks ? { marks } : {}) });
}

/**
 * Rebuild native runs from dialog text. Literal `\(latex\)` markers — whether authored as legacy
 * text syntax or serialized from FormulaRunDef above — are restored as real FormulaRunDef runs,
 * preserving marks and run order instead of flattening formulas into plain text.
 */
export function buildDialogRuns(item: { text: string; marks?: string[]; runs?: Array<{ text: string; marks?: string[] }> }, previous?: readonly RunDef[]): RunDef[] {
  const sources = item.runs?.length ? item.runs : [{ text: item.text, ...(item.marks?.length ? { marks: item.marks } : {}) }];
  const previousMarks = new Map<string, string[] | undefined>();
  for (const run of previous ?? []) if (run.kind === "formula" && !previousMarks.has(run.latex)) previousMarks.set(run.latex, run.marks);
  const built: RunDef[] = [];
  for (const source of sources) {
    const marks = cleanMarks(source.marks);
    const pattern = /\\\(([\s\S]*?)\\\)/g;
    let cursor = 0;
    for (;;) {
      const match = pattern.exec(source.text);
      if (!match) break;
      const start = match.index;
      if (start > cursor) pushTextRun(built, source.text.slice(cursor, start), marks);
      const latex = match[1] ?? "";
      const inherited = cleanMarks(previousMarks.get(latex));
      const merged = inherited ? cleanMarks([...(marks ?? []), ...inherited]) : marks;
      built.push({ kind: "formula", latex, text: "", ...(merged ? { marks: merged } : {}) });
      cursor = start + match[0].length;
    }
    if (cursor < source.text.length) pushTextRun(built, source.text.slice(cursor), marks);
  }
  return built.length ? built : [{ text: "" }];
}

export function updateShapeText(doc: DeckDoc, nodeId: string, text: string): DeckDoc {
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  if (!loc || loc.node.kind !== "shape") return doc;
  const node = loc.node as ShapeNodeDef;
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const existing = node.text?.paragraphs ?? [];
  const paragraphs: ParagraphDef[] = lines.map((line, index) => {
    const base = existing[Math.min(index, existing.length - 1)];
    const marks = base?.runs?.[0]?.marks;
    return {
      ...(base?.role ? { role: base.role } : {}),
      ...(base?.align ? { align: base.align } : {}),
      ...(base?.list ? { list: { ...base.list } } : {}),
      ...(base?.spaceBefore !== undefined ? { spaceBefore: base.spaceBefore } : {}),
      ...(base?.spaceAfter !== undefined ? { spaceAfter: base.spaceAfter } : {}),
      runs: buildDialogRuns({ text: line, ...(marks?.length ? { marks: [...marks] } : {}) }, base?.runs),
    };
  });
  node.text = {
    ...(node.text ?? { role: "body", inset: { top: 20, right: 20, bottom: 20, left: 20 }, verticalAlign: "middle" }),
    paragraphs: paragraphs.length ? paragraphs : [{ runs: [{ text: "" }] }],
  };
  return next;
}

export interface ParagraphEditInput {
  text: string;
  role?: string;
  align?: "start" | "center" | "end";
  marks?: string[];
  runs?: Array<{ text: string; marks?: string[] }>;
}

/** Commit paragraph text + whole-paragraph formatting (role/alignment/named marks) as one transaction. */
export function updateShapeParagraphs(doc: DeckDoc, nodeId: string, items: ParagraphEditInput[]): DeckDoc {
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  if (!loc || loc.node.kind !== "shape") return doc;
  const node = loc.node as ShapeNodeDef;
  const existing = node.text?.paragraphs ?? [];
  const list = items.length ? items : [{ text: "" }];
  const paragraphs: ParagraphDef[] = list.map((item, index) => {
    const base = existing[Math.min(index, existing.length - 1)];
    const runs = buildDialogRuns(item, base?.runs);
    return {
      ...(item.role ? { role: item.role } : {}),
      ...(item.align ? { align: item.align } : {}),
      ...(base?.list ? { list: { ...base.list } } : {}),
      ...(base?.spaceBefore !== undefined ? { spaceBefore: base.spaceBefore } : {}),
      ...(base?.spaceAfter !== undefined ? { spaceAfter: base.spaceAfter } : {}),
      runs,
    };
  });
  node.text = {
    ...(node.text ?? { role: "body", inset: { top: 20, right: 20, bottom: 20, left: 20 }, verticalAlign: "middle" }),
    paragraphs,
  };
  return next;
}

export function deleteNode(doc: DeckDoc, nodeId: string): DeckDoc {
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  if (!loc) return doc;
  loc.parent.splice(loc.index, 1);
  return next;
}

export function deleteDocNodes(doc: DeckDoc, nodeIds: string[]): DeckDoc {
  let next = doc;
  for (const nodeId of nodeIds) next = deleteNode(next, nodeId);
  return next;
}

/** Translate several top-level nodes by the same delta (group move / nudge). */
export function translateDocNodes(doc: DeckDoc, nodeIds: string[], dx: number, dy: number): DeckDoc {
  if (!nodeIds.length || (!dx && !dy)) return doc;
  const next = clone(doc);
  for (const nodeId of nodeIds) {
    if (!isTopLevelNode(next, nodeId)) continue;
    const loc = findNodeLocation(next, nodeId);
    if (!loc?.node.frame) continue;
    loc.node.frame.x = Math.round((loc.node.frame.x + dx) * 100) / 100;
    loc.node.frame.y = Math.round((loc.node.frame.y + dy) * 100) / 100;
  }
  return next;
}

export function replaceDocNode(doc: DeckDoc, nodeId: string, nextNode: DocNode): DeckDoc {
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  if (!loc || nextNode.id !== nodeId) return doc;
  loc.parent[loc.index] = clone(nextNode);
  return next;
}

export interface ShapeStylePatch {
  fill?: PaintDef | null;
  stroke?: StrokeDef | null;
  shadow?: ShadowDef | string | null;
  geometry?: GeometryDef;
  textRole?: string;
}

export function updateShapeStyle(doc: DeckDoc, nodeId: string, patch: ShapeStylePatch): DeckDoc {
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  if (!loc || loc.node.kind !== "shape") return doc;
  const node = loc.node as ShapeNodeDef;
  if ("fill" in patch) node.fill = patch.fill ?? null;
  if ("stroke" in patch) node.stroke = patch.stroke ?? null;
  if ("shadow" in patch) node.shadow = patch.shadow ?? null;
  if ("geometry" in patch && patch.geometry) node.geometry = patch.geometry;
  if (patch.textRole && node.text) {
    for (const paragraph of node.text.paragraphs) paragraph.role = patch.textRole;
  }
  return next;
}

/** Apply one semantic solid fill (or no fill) to every Shape among the selected nodes; other node kinds are left untouched. */
export function setNodesFill(doc: DeckDoc, nodeIds: string[], color: string | null): DeckDoc {
  return setNodesStyle(doc, nodeIds, { fill: color ? { kind: "solid", color: color as never } : null });
}

/** Apply one shape style patch (fill/stroke/shadow/etc.) to every Shape among the selected nodes. */
export function setNodesStyle(doc: DeckDoc, nodeIds: string[], patch: ShapeStylePatch): DeckDoc {
  let next = doc;
  for (const nodeId of nodeIds) {
    const node = getNode(next, nodeId);
    if (!node || node.kind !== "shape") continue;
    next = updateShapeStyle(next, nodeId, patch);
  }
  return next;
}

/** Set/clear opacity on selected Shape/Image nodes (charts/tables do not support element opacity in the native pipeline). */
export function setNodesOpacity(doc: DeckDoc, nodeIds: string[], opacity: number | null): DeckDoc {
  const next = clone(doc);
  for (const nodeId of nodeIds) {
    if (!isTopLevelNode(next, nodeId)) continue;
    const loc = findNodeLocation(next, nodeId);
    if (!loc?.node.frame) continue;
    if (loc.node.kind !== "shape" && loc.node.kind !== "image") continue;
    if (opacity === null) delete loc.node.opacity;
    else loc.node.opacity = Math.round(Math.max(0.05, Math.min(1, opacity)) * 100) / 100;
  }
  return next;
}

/** Set/clear opacity for one Shape/Image node (charts/tables do not support element opacity). */
export function updateNodeOpacity(doc: DeckDoc, nodeId: string, opacity: number | null): DeckDoc {
  const found = getNode(doc, nodeId);
  if (!found || (found.kind !== "shape" && found.kind !== "image")) return doc;
  return setNodesOpacity(doc, [nodeId], opacity);
}

export interface ImagePatch {
  asset?: string;
  alt?: string;
  fit?: "cover" | "contain";
  crop?: Crop | null;
  /** Native image mask; null restores the default rectangular mask. */
  mask?: ImageMaskDef | null;
  border?: StrokeDef | null;
  shadow?: ShadowDef | string | null;
}

export function updateImageNode(doc: DeckDoc, nodeId: string, patch: ImagePatch): DeckDoc {
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  if (!loc || loc.node.kind !== "image") return doc;
  const node = loc.node as ImageNodeDef;
  if (patch.asset !== undefined) node.asset = patch.asset;
  if (patch.alt !== undefined) node.alt = patch.alt;
  if (patch.fit === "cover" || patch.fit === "contain") node.fit = patch.fit;
  if ("mask" in patch) {
    if (patch.mask) node.mask = structuredClone(patch.mask);
    else delete node.mask;
  }
  if ("border" in patch) node.border = patch.border ? structuredClone(patch.border) : null;
  if ("shadow" in patch) node.shadow = patch.shadow === undefined ? null : typeof patch.shadow === "string" || patch.shadow === null ? patch.shadow : structuredClone(patch.shadow);
  if ("crop" in patch) {
    if (patch.crop) {
      const clamp = (v: number) => Math.max(0, Math.min(0.95, Math.round(v * 1000) / 1000));
      const left = clamp(patch.crop.left);
      const right = clamp(patch.crop.right);
      const top = clamp(patch.crop.top);
      const bottom = clamp(patch.crop.bottom);
      if (left + right > 0.98 || top + bottom > 0.98) return doc;
      node.crop = { left, right, top, bottom };
    } else {
      delete node.crop;
    }
  }
  return next;
}

/** Reorder a node within its parent layer list (Scene paint order = document order). */
export function moveNodeInLayer(doc: DeckDoc, nodeId: string, direction: "forward" | "backward" | "front" | "back"): DeckDoc {
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  if (!loc) return doc;
  const { parent, index } = loc;
  let target = index;
  if (direction === "forward") target = Math.min(parent.length - 1, index + 1);
  else if (direction === "backward") target = Math.max(0, index - 1);
  else if (direction === "front") target = parent.length - 1;
  else target = 0;
  if (target === index) return doc;
  const [node] = parent.splice(index, 1);
  parent.splice(target, 0, node!);
  return next;
}

export type PageAlignment = "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom";

/** Align one top-level node's frame to the page edges/centres (keeps its size). */
export function alignNodeToPage(doc: DeckDoc, nodeId: string, align: PageAlignment, pageSize: { width: number; height: number }): DeckDoc {
  if (!isTopLevelNode(doc, nodeId)) return doc;
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  const frame = loc?.node.frame;
  if (!loc || !frame) return doc;
  const round = (value: number) => Math.round(value * 100) / 100;
  if (align === "left") frame.x = 0;
  else if (align === "hcenter") frame.x = round((pageSize.width - frame.width) / 2);
  else if (align === "right") frame.x = round(pageSize.width - frame.width);
  else if (align === "top") frame.y = 0;
  else if (align === "vcenter") frame.y = round((pageSize.height - frame.height) / 2);
  else if (align === "bottom") frame.y = round(pageSize.height - frame.height);
  return next;
}

/** Align multiple top-level nodes to each other's bounding box (left/centre/right/top/middle/bottom). */
export function alignSelectedNodes(doc: DeckDoc, nodeIds: string[], align: PageAlignment): DeckDoc {
  const ids = [...new Set(nodeIds.filter((id) => isTopLevelNode(doc, id)))];
  if (ids.length < 2) return doc;
  const next = clone(doc);
  const frames = ids.map((id) => findNodeLocation(next, id)).filter((loc) => !!loc?.node.frame).map((loc) => loc!.node.frame!);
  if (frames.length < 2) return doc;
  const minX = Math.min(...frames.map((f) => f.x));
  const maxX = Math.max(...frames.map((f) => f.x + f.width));
  const minY = Math.min(...frames.map((f) => f.y));
  const maxY = Math.max(...frames.map((f) => f.y + f.height));
  const round = (value: number) => Math.round(value * 100) / 100;
  for (const id of ids) {
    const frame = findNodeLocation(next, id)?.node.frame;
    if (!frame) continue;
    if (align === "left") frame.x = round(minX);
    else if (align === "right") frame.x = round(maxX - frame.width);
    else if (align === "hcenter") frame.x = round((minX + maxX) / 2 - frame.width / 2);
    else if (align === "top") frame.y = round(minY);
    else if (align === "bottom") frame.y = round(maxY - frame.height);
    else if (align === "vcenter") frame.y = round((minY + maxY) / 2 - frame.height / 2);
  }
  return next;
}

/** Evenly distribute the gaps between 3+ top-level nodes along one axis (outer nodes stay anchored). */
export function distributeSelectedNodes(doc: DeckDoc, nodeIds: string[], axis: "horizontal" | "vertical"): DeckDoc {
  const ids = [...new Set(nodeIds.filter((id) => isTopLevelNode(doc, id)))];
  if (ids.length < 3) return doc;
  const next = clone(doc);
  const items = ids.map((id) => {
    const frame = findNodeLocation(next, id)?.node.frame;
    return frame ? { frame } : null;
  }).filter((item): item is { frame: Rect } => !!item?.frame);
  if (items.length < 3) return doc;
  const start = axis === "horizontal" ? "x" : "y";
  const size = axis === "horizontal" ? "width" : "height";
  items.sort((a, b) => a.frame[start] - b.frame[start]);
  const first = items[0]!.frame;
  const last = items[items.length - 1]!.frame;
  const span = (last[start] + last[size]) - first[start];
  const totalSize = items.reduce((sum, item) => sum + item.frame[size], 0);
  const gap = (span - totalSize) / (items.length - 1);
  const round = (value: number) => Math.round(value * 100) / 100;
  if (gap < 0) {
    // Dense selections cannot have positive gaps without resizing: distribute start positions evenly, preserving order and anchoring outer starts.
    const firstStart = first[start];
    const lastStart = last[start];
    items.forEach((item, index) => {
      item.frame[start] = round(firstStart + ((lastStart - firstStart) * index) / (items.length - 1));
    });
    return next;
  }
  let cursor = first[start];
  for (const item of items) {
    item.frame[start] = round(cursor);
    cursor += item.frame[size] + gap;
  }
  return next;
}

export interface LibraryFontChoice {
  key?: string;
  family: string;
  file: string;
  format: "ttf" | "otf";
  weight: number;
  italic: boolean;
}

const LIBRARY_FACE_PREFIX = "lib.";

/** Remove library faces/stacks that no role, mark or chart still references. */
function pruneLibraryFonts(theme: Theme): boolean {
  const usedStacks = new Set<string>();
  for (const style of Object.values(theme.type)) usedStacks.add(style.font);
  for (const mark of Object.values(theme.marks)) if (mark.font) usedStacks.add(mark.font);
  if (theme.data.chart.fontStack) usedStacks.add(theme.data.chart.fontStack);
  let changed = false;
  for (const [stackId, stack] of Object.entries(theme.fontStacks)) {
    if (!usedStacks.has(stackId) && (stack.latin.startsWith(LIBRARY_FACE_PREFIX) || stack.cjk?.startsWith(LIBRARY_FACE_PREFIX))) {
      delete theme.fontStacks[stackId];
      changed = true;
    }
  }
  const usedFaces = new Set<string>();
  for (const stack of Object.values(theme.fontStacks)) {
    usedFaces.add(stack.latin);
    if (stack.cjk) usedFaces.add(stack.cjk);
  }
  for (const faceId of Object.keys(theme.fontFaces)) {
    if (faceId.startsWith(LIBRARY_FACE_PREFIX) && !usedFaces.has(faceId)) {
      delete theme.fontFaces[faceId];
      changed = true;
    }
  }
  return changed;
}

/**
 * Point one type role at a cached font from the 27-font library. Built-in theme faces
 * (Source Han/LXGW/Alimama) are reused when they already serve that file; other families
 * add a deterministic `lib.<file>` face + stack, and unused library faces are pruned so
 * exports only embed fonts the document still uses.
 */
export function setTypeRoleLibraryFont(doc: DeckDoc, role: string, font: LibraryFontChoice): DeckDoc {
  const next = clone(doc);
  const style = next.theme.type[role];
  if (!style || !/^[A-Za-z0-9._-]+\.(ttf|otf)$/i.test(font.file)) return doc;
  const source = `builtin:${font.file}`;
  let stackKey = Object.keys(next.theme.fontStacks).find((name) => {
    const stack = next.theme.fontStacks[name]!;
    const face = next.theme.fontFaces[stack.latin];
    return face?.source === source && face.family === font.family;
  });
  if (!stackKey) {
    const faceId = `${LIBRARY_FACE_PREFIX}${font.file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "-")}`;
    next.theme.fontFaces[faceId] = {
      id: faceId,
      family: font.family,
      weight: font.weight,
      style: font.italic ? "italic" : "normal",
      format: font.format,
      source,
      embed: true,
    };
    stackKey = faceId;
    next.theme.fontStacks[stackKey] = { latin: faceId, cjk: faceId };
  }
  style.font = stackKey;
  pruneLibraryFonts(next.theme);
  return next;
}

export function updateTypeRole(doc: DeckDoc, role: string, patch: { size?: number; lineHeight?: number; font?: string }): DeckDoc {
  const next = clone(doc);
  const style = next.theme.type[role];
  if (!style) return doc;
  if (patch.font && next.theme.fontStacks[patch.font]) style.font = patch.font;
  if (patch.size !== undefined && Number.isFinite(patch.size)) style.size = Math.max(8, Math.min(160, Math.round(patch.size * 100) / 100));
  if (patch.lineHeight !== undefined && Number.isFinite(patch.lineHeight)) style.lineHeight = Math.max(0.8, Math.min(3.2, Math.round(patch.lineHeight * 100) / 100));
  pruneLibraryFonts(next.theme);
  return next;
}

export function duplicateNode(doc: DeckDoc, nodeId: string): { doc: DeckDoc; nodeId: string | null } {
  const next = clone(doc);
  const loc = findNodeLocation(next, nodeId);
  if (!loc) return { doc, nodeId: null };
  const reserved = collectNodeIds(next);
  const freshId = (prefix: string): string => {
    for (;;) {
      editSequence += 1;
      const id = `${prefix}-${Date.now().toString(36)}-${editSequence}`;
      if (!reserved.has(id)) {
        reserved.add(id);
        return id;
      }
    }
  };
  const refreshNestedIds = (node: DocNode): void => {
    if (node.kind !== "group") return;
    for (const child of node.children) {
      child.id = freshId((child.id ?? "node") + "-copy");
      refreshNestedIds(child);
    }
  };
  const copy = clone(loc.node);
  const newId = freshId((copy.id ?? "node") + "-copy");
  copy.id = newId;
  refreshNestedIds(copy);
  if (copy.frame) {
    copy.frame.x += 24;
    copy.frame.y += 24;
  }
  if (copy.name) copy.name = copy.name + " 副本";
  loc.parent.splice(loc.index + 1, 0, copy);
  return { doc: next, nodeId: newId };
}

export function addTextNode(doc: DeckDoc, flatIndex: number): { doc: DeckDoc; nodeId: string } {
  const next = clone(doc);
  const entry = allSlides(next)[flatIndex];
  if (!entry) return { doc, nodeId: "" };
  const id = nextId(next, "text");
  const node: ShapeNodeDef = {
    kind: "shape",
    id,
    name: "新文本",
    frame: { x: 360, y: 300, width: 560, height: 120 },
    geometry: { kind: "rect" },
    text: {
      paragraphs: [{ role: "h2", runs: [{ text: "双击编辑文字" }] }],
      verticalAlign: "middle",
      align: "start",
    },
  };
  entry.slide.nodes.push(node);
  return { doc: next, nodeId: id };
}

export function addShapeNode(doc: DeckDoc, flatIndex: number): { doc: DeckDoc; nodeId: string } {
  const next = clone(doc);
  const entry = allSlides(next)[flatIndex];
  if (!entry) return { doc, nodeId: "" };
  const id = nextId(next, "shape");
  const node: ShapeNodeDef = {
    kind: "shape",
    id,
    name: "新形状",
    frame: { x: 420, y: 260, width: 360, height: 200 },
    geometry: { kind: "roundRect", radius: 24 },
    fill: { kind: "solid", color: "accent.soft" },
    stroke: { color: "border.subtle", width: 1, dash: "solid" },
  };
  entry.slide.nodes.push(node);
  return { doc: next, nodeId: id };
}

/** Insert a native custom-geometry preset shape as an editable top-level node. */
export function addPresetShapeNode(doc: DeckDoc, flatIndex: number, shape: PresetShapeName): { doc: DeckDoc; nodeId: string } {
  const next = clone(doc);
  const entry = allSlides(next)[flatIndex];
  if (!entry) return { doc, nodeId: "" };
  const id = nextId(next, `shape-${shape}`);
  const node = sdkPresetShape(shape, { id, name: `预置形状 · ${shape}`, box: [430, 252, 200, 200] });
  entry.slide.nodes.push(node);
  return { doc: next, nodeId: id };
}

/** Insert a Lucide vector icon from the SDK icon library as an editable native stroke path Shape. */
export async function addIconNode(doc: DeckDoc, flatIndex: number, icon: string): Promise<{ doc: DeckDoc; nodeId: string }> {
  const next = clone(doc);
  const entry = allSlides(next)[flatIndex];
  if (!entry) return { doc, nodeId: "" };
  const { LIBRARY_ICON_NAMES, libraryIcon } = await import("@faslide/sdk/icons");
  if (!(LIBRARY_ICON_NAMES as string[]).includes(icon)) return { doc, nodeId: "" };
  const id = nextId(next, `icon-${icon}`);
  const node = libraryIcon(icon, { id, name: `图标 · ${icon}`, box: [600, 300, 64, 64], color: "ink.primary" });
  entry.slide.nodes.push(node);
  return { doc: next, nodeId: id };
}

function newSlideId(doc: DeckDoc): string {
  const ids = new Set(allSlides(doc).map((e) => e.slide.id));
  for (let n = 1; ; n++) {
    const id = `page-${n}`;
    if (!ids.has(id)) return id;
  }
}

export function blankSlide(doc: DeckDoc, defaultScheme: string): SlideDoc {
  const id = newSlideId(doc);
  const text = (name: string, box: [number, number, number, number], role: string, content: string, extra: Partial<ShapeNodeDef> = {}): ShapeNodeDef => ({
    kind: "shape",
    id: `${id}-${name}`,
    name,
    frame: { x: box[0], y: box[1], width: box[2], height: box[3] },
    geometry: { kind: "rect" },
    text: { paragraphs: [{ role, runs: [{ text: content }] }], ...(extra.text ?? {}) },
    ...(extra.fill !== undefined ? { fill: extra.fill } : {}),
    ...(extra.name ? { name: extra.name } : {}),
  });
  return {
    id,
    name: "新页面",
    colorScheme: defaultScheme,
    nodes: [
      text("眉标", [88, 92, 600, 36], "eyebrow", "SECTION / NEW"),
      text("标题", [88, 138, 1000, 100], "h1", "一个新的判断。"),
      text("正文", [88, 258, 920, 90], "lead", "双击编辑文字，或从工具栏添加新的元素。", { text: { paragraphs: [{ role: "lead", runs: [{ text: "双击编辑文字，或从工具栏添加新的元素。" }] }], verticalAlign: "middle" } }),
      { kind: "shape", id: `${id}-rule`, name: "强调线", frame: { x: 88, y: 372, width: 96, height: 5 }, geometry: { kind: "rect" }, fill: { kind: "solid", color: "accent.base" } },
    ],
  };
}

export function addSlide(doc: DeckDoc): { doc: DeckDoc; pageIndex: number } {
  const next = clone(doc);
  if (!next.sections.length) return { doc, pageIndex: 0 };
  const target = next.sections[next.sections.length - 1]!;
  target.slides.push(blankSlide(next, next.theme.defaultScheme));
  return { doc: next, pageIndex: allSlides(next).length - 1 };
}

export function duplicateSlide(doc: DeckDoc, flatIndex: number): { doc: DeckDoc; pageIndex: number } {
  const next = clone(doc);
  const entry = allSlides(next)[flatIndex];
  if (!entry) return { doc, pageIndex: flatIndex };
  const id = newSlideId(next);
  const copy = clone(entry.slide);
  copy.id = id;
  copy.name = copy.name ? `${copy.name} 副本` : "页面副本";
  const used = collectNodeIds(next);
  const rename = (nodes: DocNode[]): void => {
    for (const node of nodes) {
      if (node.id) {
        let candidate = `${node.id.replace(/-copy-\d+$/, "")}-copy`;
        let n = 1;
        while (used.has(candidate)) candidate = `${node.id}-copy-${++n}`;
        node.id = candidate;
        used.add(candidate);
      }
      if (node.kind === "stack" || node.kind === "row" || node.kind === "grid" || node.kind === "group") rename(node.children);
    }
  };
  rename(copy.nodes);
  entry.section.slides.splice(entry.slideIndex + 1, 0, copy);
  return { doc: next, pageIndex: flatIndex + 1 };
}

export function deleteSlide(doc: DeckDoc, flatIndex: number): { doc: DeckDoc; pageIndex: number } {
  const total = allSlides(doc).length;
  if (total <= 1) return { doc, pageIndex: flatIndex };
  const next = clone(doc);
  const entry = allSlides(next)[flatIndex];
  if (!entry) return { doc, pageIndex: flatIndex };
  entry.section.slides.splice(entry.slideIndex, 1);
  if (entry.section.slides.length === 0 && next.sections.length > 1) next.sections.splice(entry.sectionIndex, 1);
  return { doc: next, pageIndex: Math.max(0, Math.min(flatIndex, total - 2)) };
}

export function moveSlide(doc: DeckDoc, flatIndex: number, delta: -1 | 1): { doc: DeckDoc; pageIndex: number } {
  const next = clone(doc);
  const entries = allSlides(next);
  const target = flatIndex + delta;
  if (target < 0 || target >= entries.length) return { doc, pageIndex: flatIndex };
  const a = entries[flatIndex]!;
  const b = entries[target]!;
  const slideA = a.section.slides[a.slideIndex]!;
  const slideB = b.section.slides[b.slideIndex]!;
  a.section.slides[a.slideIndex] = slideB;
  b.section.slides[b.slideIndex] = slideA;
  return { doc: next, pageIndex: target };
}

/** Move a slide to an arbitrary flat position (storyboard drag-and-drop). Section capacities stay stable. */
export function reorderSlide(doc: DeckDoc, from: number, to: number): { doc: DeckDoc; pageIndex: number } {
  const entries = allSlides(doc);
  if (from === to || from < 0 || to < 0 || from >= entries.length || to >= entries.length) return { doc, pageIndex: from };
  const next = clone(doc);
  const flatSlides = entries.map((entry) => entry.slide);
  const [moved] = flatSlides.splice(from, 1);
  flatSlides.splice(to, 0, moved!);
  const counts = next.sections.map((section) => section.slides.length);
  let cursor = 0;
  next.sections.forEach((section, index) => {
    section.slides = flatSlides.slice(cursor, cursor + counts[index]!);
    cursor += counts[index]!;
  });
  return { doc: next, pageIndex: to };
}

export function setPageColorScheme(doc: DeckDoc, flatIndex: number, scheme: string): DeckDoc {
  const next = clone(doc);
  const entry = allSlides(next)[flatIndex];
  if (!entry) return doc;
  entry.slide.colorScheme = scheme;
  return next;
}

/** Rename a slide and/or edit its speaker notes (written to native notesSlide on export). */
export function updateSlideMeta(doc: DeckDoc, flatIndex: number, patch: { name?: string; notes?: string }): DeckDoc {
  const next = clone(doc);
  const entry = allSlides(next)[flatIndex];
  if (!entry) return doc;
  if (patch.name !== undefined) {
    const name = patch.name.trim();
    if (name) entry.slide.name = name.slice(0, 120);
    else delete entry.slide.name;
  }
  if (patch.notes !== undefined) {
    const notes = patch.notes.replace(/\r\n/g, "\n");
    if (notes.trim()) entry.slide.notes = notes;
    else delete entry.slide.notes;
  }
  return next;
}

/** Set or clear the native slide transition ("fade"/"push") for the selected page. */
export function updateSlideTransition(doc: DeckDoc, flatIndex: number, transition: "none" | SlideTransitionType): DeckDoc {
  const next = clone(doc);
  const entry = allSlides(next)[flatIndex];
  if (!entry) return doc;
  if (transition === "none") delete entry.slide.transition;
  else entry.slide.transition = transition;
  return next;
}

export function setThemePreset(doc: DeckDoc, themeKey: "atelier" | "signal"): DeckDoc {
  const next = clone(doc);
  const preset = clone(themeKey === "signal" ? signalTheme : atelierTheme);
  next.theme = preset;
  for (const section of next.sections) {
    section.colorScheme = preset.defaultScheme;
    for (const slide of section.slides) slide.colorScheme = preset.defaultScheme;
  }
  if (next.defaults?.colorScheme) next.defaults.colorScheme = preset.defaultScheme;
  return next;
}

export const DESIGN_COLOR_GROUPS: Array<{ title: string; items: Array<{ path: string; label: string }> }> = [
  {
    title: "Surface 表面",
    items: [
      { path: "surface.canvas", label: "Canvas 画布" },
      { path: "surface.raised", label: "Raised 抬升" },
      { path: "surface.subtle", label: "Subtle 弱表面" },
      { path: "surface.inverse", label: "Inverse 反色" },
    ],
  },
  {
    title: "Ink 文字",
    items: [
      { path: "ink.primary", label: "Primary 主要" },
      { path: "ink.secondary", label: "Secondary 次级" },
      { path: "ink.muted", label: "Muted 弱化" },
      { path: "ink.inverse", label: "Inverse 反色" },
    ],
  },
  {
    title: "Accent 强调",
    items: [
      { path: "accent.base", label: "Base 基色" },
      { path: "accent.onBase", label: "On Base 其上文字" },
      { path: "accent.soft", label: "Soft 柔和面" },
    ],
  },
  {
    title: "Border 边框",
    items: [
      { path: "border.subtle", label: "Subtle 细边" },
      { path: "border.strong", label: "Strong 强边" },
    ],
  },
  {
    title: "Status 状态",
    items: [
      { path: "status.positive.fg", label: "Positive 前景" },
      { path: "status.positive.bg", label: "Positive 背景" },
      { path: "status.caution.fg", label: "Caution 前景" },
      { path: "status.caution.bg", label: "Caution 背景" },
      { path: "status.critical.fg", label: "Critical 前景" },
      { path: "status.critical.bg", label: "Critical 背景" },
      { path: "status.info.fg", label: "Info 前景" },
      { path: "status.info.bg", label: "Info 背景" },
    ],
  },
  {
    title: "Data 数据色",
    items: [
      { path: "data.categorical.0", label: "分类 1" },
      { path: "data.categorical.1", label: "分类 2" },
      { path: "data.categorical.2", label: "分类 3" },
      { path: "data.categorical.3", label: "分类 4" },
      { path: "data.categorical.4", label: "分类 5" },
      { path: "data.categorical.5", label: "分类 6" },
      { path: "data.sequential.0", label: "顺序 1 浅" },
      { path: "data.sequential.1", label: "顺序 2" },
      { path: "data.sequential.2", label: "顺序 3" },
      { path: "data.sequential.3", label: "顺序 4" },
      { path: "data.sequential.4", label: "顺序 5 深" },
      { path: "data.diverging.negative.0", label: "分歧负 1" },
      { path: "data.diverging.negative.1", label: "分歧负 2" },
      { path: "data.diverging.negative.2", label: "分歧负 3" },
      { path: "data.diverging.negative.3", label: "分歧负 4" },
      { path: "data.diverging.neutral", label: "分歧中性" },
      { path: "data.diverging.positive.0", label: "分歧正 1" },
      { path: "data.diverging.positive.1", label: "分歧正 2" },
      { path: "data.diverging.positive.2", label: "分歧正 3" },
      { path: "data.diverging.positive.3", label: "分歧正 4" },
    ],
  },
];

export function readThemeColor(theme: Theme, scheme: string, path: string): string {
  let cursor: unknown = theme.colors[scheme];
  for (const key of path.split(".")) {
    if (!cursor || typeof cursor !== "object") return "#000000";
    cursor = (cursor as Record<string, unknown>)[key];
  }
  return typeof cursor === "string" ? cursor : "#000000";
}

export function writeThemeColor(doc: DeckDoc, scheme: string, path: string, value: string): DeckDoc {
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) return doc;
  const next = clone(doc);
  let cursor: Record<string, unknown> | undefined = next.theme.colors[scheme] as unknown as Record<string, unknown>;
  const keys = path.split(".");
  for (let i = 0; i < keys.length - 1; i++) {
    if (!cursor) return doc;
    cursor = cursor[keys[i]!] as Record<string, unknown> | undefined;
  }
  if (!cursor) return doc;
  cursor[keys[keys.length - 1]!] = value.toLowerCase();
  return next;
}
