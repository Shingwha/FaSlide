import { diagnostic, SCHEMA_VERSION, type Diagnostic, type Size } from "@faslide/contracts";
import type { DeckDoc, MotionSpec, SectionDoc, SlideDoc } from "@faslide/ir";
import type { Presentation } from "@faslide/sdk";
import { materializeTheme, type AuthorThemeContext } from "../theme";
import { isFiniteNumber, isRecord, reportUnknown } from "./common";
import { normalizeMotionSpec } from "./motion";
import { normalizeBackground, normalizeChildren } from "./nodes";
import { normalizeTransition } from "./transition";

export interface NormalizeResult {
  doc: DeckDoc;
  diagnostics: Diagnostic[];
}
function assignIds(node: any, counter: { value: number }, pageId: string): void {
  if (!node.id) node.id = `${pageId}:n${counter.value++}`;
  if (Array.isArray(node.children)) for (const child of node.children) assignIds(child, counter, pageId);
}

function collectAnimations(ctx: AuthorThemeContext, node: any, pageId: string, slideSize: Size, sink: MotionSpec[]): void {
  if (Array.isArray(node.animations)) {
    const target = node.id as string;
    node.animations.forEach((raw: unknown, index: number) => {
      const spec = normalizeMotionSpec(ctx, raw, target, `slide ${pageId} node ${target} animation[${index}]`, { pageId, nodeId: target }, slideSize);
      if (spec) sink.push(spec);
    });
    delete node.animations;
  }
  if (Array.isArray(node.children)) for (const child of node.children) collectAnimations(ctx, child, pageId, slideSize, sink);
}

function emptyDoc(): DeckDoc {
  return { schema: SCHEMA_VERSION, meta: { title: "Untitled" }, size: { width: 1280, height: 720 }, theme: undefined as any, sections: [] };
}

function normalizeAuthorDeckUnsafe(source: Presentation): NormalizeResult {
  const diagnostics: Diagnostic[] = [];
  if (!isRecord(source) || source.kind !== "presentation" || source.schemaVersion !== SCHEMA_VERSION) {
    diagnostics.push(diagnostic("error", "DOC_INVALID", "compileDeck expects a Presentation returned by Presentation(...)."));
    return { doc: emptyDoc(), diagnostics };
  }
  if (!isRecord(source.theme) || source.theme.kind !== "theme") {
    diagnostics.push(diagnostic("error", "THEME_INVALID", "Presentation.theme must be a theme definition."));
    return { doc: emptyDoc(), diagnostics };
  }
  const themeCtx = materializeTheme(source.theme, diagnostics);
  reportUnknown(themeCtx, source as unknown as Record<string, unknown>, ["kind", "schemaVersion", "title", "theme", "size", "language", "author", "subject", "fontEmbedding", "defaults", "sections"], "presentation");
  const title = typeof source.title === "string" ? source.title.trim() : "";
  if (!title) themeCtx.diag("DOC_INVALID", "Presentation title must be a non-empty string.");
  const size = source.size ?? { width: 1280, height: 720 };
  if (!isFiniteNumber(size.width) || !isFiniteNumber(size.height) || size.width <= 0 || size.height <= 0) {
    themeCtx.diag("DOC_INVALID", "Presentation.size must have positive finite width and height.");
  }
  const meta: DeckDoc["meta"] = { title: title || "Untitled" };
  for (const key of ["language", "author", "subject"] as const) {
    if (source[key] === undefined) continue;
    if (typeof source[key] !== "string") themeCtx.diag("VALUE_INVALID", `presentation.${key} must be a string.`);
    else meta[key] = source[key];
  }
  let fontEmbedding: DeckDoc["fontEmbedding"] = "subset";
  if (source.fontEmbedding !== undefined) {
    if (source.fontEmbedding !== "none" && source.fontEmbedding !== "subset" && source.fontEmbedding !== "full") themeCtx.diag("DOC_INVALID", 'presentation.fontEmbedding must be "none", "subset", or "full".');
    else fontEmbedding = source.fontEmbedding;
  }
  let defaults: DeckDoc["defaults"];
  if (source.defaults !== undefined) {
    if (!isRecord(source.defaults)) themeCtx.diag("VALUE_INVALID", "presentation.defaults must be an object.");
    else {
      reportUnknown(themeCtx, source.defaults as unknown as Record<string, unknown>, ["background"], "presentation.defaults");
      if (source.defaults.background !== undefined) {
        const background = normalizeBackground(themeCtx, source.defaults.background, "presentation.defaults.background");
        if (background) defaults = { background };
      }
    }
  }
  const sections: SectionDoc[] = [];
  if (!Array.isArray(source.sections)) themeCtx.diag("DOC_INVALID", "presentation.sections must be an array.");
  const sectionList = Array.isArray(source.sections) ? source.sections : [];
  for (let sectionIndex = 0; sectionIndex < sectionList.length; sectionIndex++) {
    const rawSection = sectionList[sectionIndex];
    if (!isRecord(rawSection) || rawSection.kind !== "section") {
      themeCtx.diag("DOC_INVALID", `presentation.sections[${sectionIndex}] must be a Section(...) value.`);
      continue;
    }
    reportUnknown(themeCtx, rawSection, ["kind", "id", "title", "background", "slides"], `presentation.sections[${sectionIndex}]`);
    const sectionId = typeof rawSection.id === "string" && rawSection.id ? rawSection.id : `section-${sectionIndex + 1}`;
    const section: SectionDoc = { id: sectionId, slides: [] };
    if (typeof rawSection.title === "string" && rawSection.title) section.title = rawSection.title;
    else if (rawSection.title !== undefined) themeCtx.diag("VALUE_INVALID", `presentation.sections[${sectionIndex}].title must be a string.`, { pageId: sectionId });
    if (rawSection.background !== undefined) {
      const background = normalizeBackground(themeCtx, rawSection.background, `presentation.sections[${sectionIndex}].background`, { pageId: sectionId });
      if (background) section.background = background;
    }
    if (!Array.isArray(rawSection.slides)) themeCtx.diag("DOC_INVALID", `presentation.sections[${sectionId}].slides must be an array.`, { pageId: sectionId });
    const slideList = Array.isArray(rawSection.slides) ? rawSection.slides : [];
    for (let slideIndex = 0; slideIndex < slideList.length; slideIndex++) {
      const rawSlide = slideList[slideIndex];
      if (!isRecord(rawSlide) || rawSlide.kind !== "slide") {
        themeCtx.diag("DOC_INVALID", `presentation.sections[${sectionId}].slides[${slideIndex}] must be a Slide(...) value.`, { pageId: sectionId });
        continue;
      }
      const pageId = typeof rawSlide.id === "string" && rawSlide.id ? rawSlide.id : `${sectionId}-slide-${slideIndex + 1}`;
      const pageAt = { pageId };
      const slideWhere = `presentation.sections[${sectionId}].slides[${slideIndex}]`;
      reportUnknown(themeCtx, rawSlide, ["kind", "id", "background", "notes", "transition", "children"], slideWhere, pageAt);
      const slide: SlideDoc = { id: pageId, nodes: [], animations: [] };
      if (rawSlide.background !== undefined) {
        const background = normalizeBackground(themeCtx, rawSlide.background, `${slideWhere}.background`, pageAt);
        if (background) slide.background = background;
      }
      if (rawSlide.notes !== undefined) {
        if (typeof rawSlide.notes !== "string") themeCtx.diag("VALUE_INVALID", `${slideWhere}.notes must be a string.`, pageAt);
        else if (rawSlide.notes) slide.notes = rawSlide.notes;
      }
      if (rawSlide.transition !== undefined) {
        const transition = normalizeTransition(themeCtx, rawSlide.transition, `${slideWhere}.transition`, pageAt);
        if (transition) slide.transition = transition;
      }
      slide.nodes = normalizeChildren(themeCtx, rawSlide.children, `${slideWhere}.children`, pageAt, "slide");
      const counter = { value: 0 };
      for (const node of slide.nodes) assignIds(node, counter, pageId);
      for (const node of slide.nodes) collectAnimations(themeCtx, node, pageId, size, slide.animations);
      section.slides.push(slide);
    }
    sections.push(section);
  }
  const doc: DeckDoc = {
    schema: SCHEMA_VERSION,
    meta,
    size: { width: size.width, height: size.height },
    theme: themeCtx.theme,
    fontEmbedding,
    ...(defaults ? { defaults } : {}),
    sections,
  };
  return { doc, diagnostics };
}

export function normalizeAuthorDeck(source: Presentation): NormalizeResult {
  try {
    return normalizeAuthorDeckUnsafe(source);
  } catch (error) {
    return {
      doc: emptyDoc(),
      diagnostics: [diagnostic("error", "DOC_INVALID", `Authoring input could not be normalized: ${error instanceof Error ? error.message : String(error)}`)],
    };
  }
}
