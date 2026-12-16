import type { DeckDoc, DocNode, SectionDoc, Theme } from "@faslide/core";
import { createStarterDeck, defineDeck } from "@faslide/sdk";

export class DeckDocumentValidationError extends Error {
  readonly code = "INVALID_DOCUMENT";
  constructor(message: string) {
    super(message);
    this.name = "DeckDocumentValidationError";
  }
}

function fail(path: string, message: string): never {
  throw new DeckDocumentValidationError(`${path}：${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertFinite(value: unknown, path: string): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) fail(path, "必须是有限数字");
}

function validateFrame(frame: unknown, path: string): void {
  if (frame === undefined) return;
  if (!isRecord(frame)) fail(path, "必须是 {x,y,width,height}");
  assertFinite(frame.x, `${path}.x`);
  assertFinite(frame.y, `${path}.y`);
  assertFinite(frame.width, `${path}.width`);
  assertFinite(frame.height, `${path}.height`);
  if (frame.width < 0 || frame.height < 0) fail(path, "宽高不能为负数");
}

const NODE_KINDS = new Set(["shape", "image", "table", "chart", "formula", "group", "stack", "row", "grid"]);

function validateRun(run: unknown, path: string): void {
  if (!isRecord(run)) fail(path, "run 必须是对象");
  if (run.kind === "formula") {
    if (typeof run.latex !== "string" || !run.latex.trim()) fail(`${path}.latex`, "公式 run 需要非空 latex 字符串");
    if (run.text !== undefined && typeof run.text !== "string") fail(`${path}.text`, "公式 run 的 text 必须省略或为空字符串");
    if (typeof run.text === "string" && run.text.length > 0) fail(`${path}.text`, "公式 run 的 text 必须为空字符串");
    // 兼容手写 JSON 省略 text 的写法：规范化后旧读者按 run.text 拼接也不会破坏正文。
    run.text = "";
    return;
  }
  if (run.kind !== undefined && run.kind !== "text") fail(`${path}.kind`, `不支持的 run 类型 ${String(run.kind)}`);
  if (typeof run.text !== "string") fail(path, "run 需要字符串 text");
  if (run.color !== undefined && (typeof run.color !== "string" || !run.color.trim())) fail(`${path}.color`, "必须是非空颜色 token 或 #RRGGBB");
}

function validateTextBody(text: unknown, path: string): void {
  if (!isRecord(text) || !Array.isArray(text.paragraphs)) fail(path, "文本需要 paragraphs 数组");
  if (text.color !== undefined && (typeof text.color !== "string" || !text.color.trim())) fail(`${path}.color`, "必须是非空颜色 token 或 #RRGGBB");
  text.paragraphs.forEach((paragraph, pi) => {
    if (!isRecord(paragraph) || !Array.isArray(paragraph.runs)) fail(`${path}.paragraphs[${pi}]`, "段落需要 runs 数组");
    if (paragraph.color !== undefined && (typeof paragraph.color !== "string" || !paragraph.color.trim())) fail(`${path}.paragraphs[${pi}].color`, "必须是非空颜色 token 或 #RRGGBB");
    paragraph.runs.forEach((run, ri) => validateRun(run, `${path}.paragraphs[${pi}].runs[${ri}]`));
  });
}

function validateNode(node: unknown, path: string, inLayoutContainer = false): void {
  if (!isRecord(node)) fail(path, "节点必须是对象");
  if (typeof node.kind !== "string" || !NODE_KINDS.has(node.kind)) fail(`${path}.kind`, `不支持的节点类型 ${String(node.kind)}`);
  if (node.id !== undefined && (typeof node.id !== "string" || !node.id.trim())) fail(`${path}.id`, "必须是非空字符串");
  validateFrame(node.frame, `${path}.frame`);
  if (node.kind === "stack" || node.kind === "row" || node.kind === "grid") {
    if (!Array.isArray(node.children)) fail(`${path}.children`, "布局节点需要 children 数组");
    node.children.forEach((child, i) => validateNode(child, `${path}.children[${i}]`, true));
    return;
  }
  if (node.kind === "group") {
    if (!isRecord(node.frame)) fail(`${path}.frame`, "组合节点需要显式的 frame");
    if (!Array.isArray(node.children)) fail(`${path}.children`, "组合节点需要 children 数组");
    node.children.forEach((child, i) => {
      if (isRecord(child) && (child.kind === "stack" || child.kind === "row" || child.kind === "grid")) {
        fail(`${path}.children[${i}].kind`, "组合节点的子节点不支持布局容器，请使用自由定位的可视节点");
      }
      validateNode(child, `${path}.children[${i}]`, false);
    });
    return;
  }
  if (!inLayoutContainer && !isRecord(node.frame)) fail(`${path}.frame`, "顶层可视化节点需要显式的 frame");
  if (node.kind === "shape") {
    if (!isRecord(node.geometry) || typeof node.geometry.kind !== "string") fail(`${path}.geometry`, "缺少 shape 几何");
    if (node.geometry.kind === "roundRect") assertFinite(node.geometry.radius, `${path}.geometry.radius`);
    if (node.geometry.kind === "path") {
      if (!isRecord(node.geometry.viewBox) || !Array.isArray(node.geometry.commands)) fail(`${path}.geometry`, "路径需要 viewBox 与 commands");
    }
    if (node.text !== undefined) validateTextBody(node.text, `${path}.text`);
  }
  if (node.kind === "image" && typeof node.asset !== "string") fail(`${path}.asset`, "图片需要 asset 字符串");
  if (node.kind === "table") {
    if (!Array.isArray(node.columns) || !Array.isArray(node.rows)) fail(path, "表格需要 columns 与 rows 数组");
    node.rows.forEach((row, ri) => {
      if (!Array.isArray(row)) fail(`${path}.rows[${ri}]`, "表格行必须是单元格数组");
      row.forEach((cell, ci) => {
        if (!isRecord(cell)) fail(`${path}.rows[${ri}][${ci}]`, "单元格必须是对象");
        if (cell.text !== undefined) validateTextBody(cell.text, `${path}.rows[${ri}][${ci}].text`);
      });
    });
  }
  if (node.kind === "chart") {
    if (!isRecord(node.spec) || !Array.isArray(node.spec.series) || !Array.isArray(node.spec.categories)) fail(`${path}.spec`, "图表需要 spec");
  }
  if (node.kind === "formula" && (typeof node.latex !== "string" || !node.latex.trim())) fail(path, "公式需要非空 latex 字符串");
}

/**
 * Runtime gate for Studio-managed documents coming from JSON/network.
 * It validates the editable shape, then reuses the SDK's canonical normalization for ids and
 * backgrounds so a saved document compiles through exactly the same pipeline as authored code.
 */
export function normalizeDeckDocument(raw: unknown): DeckDoc {
  if (!isRecord(raw)) fail("document", "必须是 JSON 对象");
  // 校验阶段会把省略 text 的公式 run 补齐为 ""；先深拷贝，避免修改调用方传入的原始对象。
  raw = JSON.parse(JSON.stringify(raw)) as unknown;
  if (!isRecord(raw)) fail("document", "必须是 JSON 对象");
  if (raw.schema !== 1) fail("schema", "只支持 schema=1");
  if (!isRecord(raw.meta) || typeof raw.meta.title !== "string" || !raw.meta.title.trim()) fail("meta.title", "必须是非空字符串");
  if (!isRecord(raw.size)) fail("size", "必须是 {width,height}");
  assertFinite(raw.size.width, "size.width");
  assertFinite(raw.size.height, "size.height");
  if (raw.size.width < 100 || raw.size.height < 100 || raw.size.width > 10000 || raw.size.height > 10000) fail("size", "画布尺寸需在 100–10000 px 之间");
  if (!isRecord(raw.theme) || typeof raw.theme.name !== "string" || !isRecord(raw.theme.colors)) fail("theme", "缺少完整 Theme 对象");
  if (!Array.isArray(raw.sections) || raw.sections.length === 0) fail("sections", "至少需要一个 section");
  const seenSectionIds = new Set<string>();
  const seenSlideIds = new Set<string>();
  raw.sections.forEach((sec, si) => {
    if (!isRecord(sec)) fail(`sections[${si}]`, "必须是对象");
    if (sec.id !== undefined && typeof sec.id !== "string") fail(`sections[${si}].id`, "必须是字符串");
    if (typeof sec.id === "string" && sec.id) {
      if (seenSectionIds.has(sec.id)) fail(`sections[${si}].id`, `重复的 section id：${sec.id}`);
      seenSectionIds.add(sec.id);
    }
    if (!Array.isArray(sec.slides)) fail(`sections[${si}].slides`, "必须是数组");
    sec.slides.forEach((slide, pi) => {
      const path = `sections[${si}].slides[${pi}]`;
      if (!isRecord(slide)) fail(path, "必须是对象");
      if (typeof slide.id !== "string" || !slide.id.trim()) fail(`${path}.id`, "页面 id 必须是非空字符串");
      if (seenSlideIds.has(slide.id)) fail(`${path}.id`, `重复的页面 id：${slide.id}`);
      seenSlideIds.add(slide.id);
      if (!Array.isArray(slide.nodes)) fail(`${path}.nodes`, "页面 nodes 必须是数组");
      slide.nodes.forEach((node, ni) => validateNode(node, `${path}.nodes[${ni}]`));
    });
  });
  if (seenSlideIds.size === 0) fail("sections", "至少需要一页幻灯片");
  const meta = raw.meta;
  const theme = raw.theme as unknown as Theme;
  try {
    return defineDeck(
      {
        title: meta.title as string,
        theme,
        size: { width: raw.size.width, height: raw.size.height },
        ...(typeof meta.language === "string" ? { language: meta.language } : {}),
        ...(typeof meta.author === "string" ? { author: meta.author } : {}),
        ...(typeof meta.subject === "string" ? { subject: meta.subject } : {}),
        ...(raw.defaults && isRecord(raw.defaults) ? { defaults: raw.defaults as never } : {}),
      },
      raw.sections as SectionDoc[],
    );
  } catch (error) {
    throw new DeckDocumentValidationError(error instanceof Error ? error.message : String(error));
  }
}

/** Build the JSON stored in `deck.doc.json`; presentation data only, no functions. */
export function serializeDeckDocument(doc: DeckDoc): string {
  return JSON.stringify(doc, null, 2) + "\n";
}

export function createManagedDocument(title: string): DeckDoc {
  const clean = title.trim();
  if (!clean) throw new DeckDocumentValidationError("title：项目标题不能为空");
  return normalizeDeckDocument(createStarterDeck(clean));
}
