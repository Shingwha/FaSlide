import { zipSync } from "@faslide/core/zip";
import type { AssetTable, DeckMeta, Scene, SceneChartExNode, SceneNode, SceneShapeNode, SceneTableNode, SceneChartNode } from "@faslide/ir";
import type { FontEmbeddingFaceReport, FontEmbeddingReport } from "@faslide/contracts";

import { buildFntdata, type FontRegistry } from "@faslide/fonts";
import { buildChartExParts, buildChartParts, CHARTEX_FALLBACK_MEDIA_NAME, CHARTEX_FALLBACK_PNG_BASE64 } from "./charts/index";
import { PptxUnsupportedError } from "./errors";
import {
  buildAppProps,
  buildContentTypes,
  buildCoreProps,
  buildNotesMaster,
  buildNotesMasterRels,
  buildPresentation,
  buildPresentationRels,
  buildRootRels,
  buildSlideLayout,
  buildSlideLayoutRels,
  buildSlideMaster,
  buildSlideMasterRels,
  buildThemeXml,
  type EmbeddedFontEntry,
} from "./parts";
import { buildNotesSlideRels, buildSlide, type SlideContext } from "./slide";

export interface PptxCompilation {
  scene: Scene;
  assets: AssetTable;
  fonts: FontRegistry;
  meta?: DeckMeta;
}

export interface PptxOptions {
  deterministic?: boolean;
}

export interface PptxWriteResult {
  bytes: Uint8Array;
  fontEmbedding: FontEmbeddingReport;
}

export { PptxUnsupportedError } from "./errors";
export { mathmlToOmml } from "./formula/index";

const encoder = new TextEncoder();

function bytesOf(value: string | Uint8Array): Uint8Array {
  return typeof value === "string" ? encoder.encode(value) : value;
}

function collectStrings(scene: Scene): string[] {
  const strings = new Set<string>();
  // Digits and punctuation used by PowerPoint-rendered native chart labels/axes.
  strings.add("0123456789.,%-+:/()¥$€£ ");
  const walkText = (text: SceneShapeNode["text"] | NonNullable<SceneTableNode["cells"][number]["text"]> | undefined) => {
    if (!text) return;
    for (const paragraph of text.paragraphs) {
      for (const span of paragraph.logicalRuns ?? []) if (span.text) strings.add(span.text);
    }
  };
  const walkNode = (node: SceneNode): void => {
    if (node.kind === "shape") walkText(node.text);
    else if (node.kind === "table") for (const cell of node.cells) walkText(cell.text);
    else if (node.kind === "chart") {
      if (node.chart.title) strings.add(node.chart.title);
      if (node.chart.yAxis?.title) strings.add(node.chart.yAxis.title);
      for (const cat of node.chart.categories) strings.add(cat);
      for (const ser of node.chart.series) {
        strings.add(ser.name);
        for (const value of ser.values) strings.add(String(value));
      }
    } else if (node.kind === "chartex") {
      if (node.chart.title) strings.add(node.chart.title);
      strings.add(node.chart.name);
      for (const row of node.chart.rows) {
        for (const name of row.path) strings.add(name);
        strings.add(String(row.value));
      }
    } else if (node.kind === "group") {
      for (const child of node.children) walkNode(child);
    }
  };
  for (const page of scene.pages) {
    if (page.notes) strings.add(page.notes);
    for (const node of page.nodes) walkNode(node);
  }
  return [...strings];
}

function collectUsedFaces(scene: Scene): { ids: Set<string>; families: Set<string> } {
  const ids = new Set<string>();
  const families = new Set<string>();
  const walk = (text: SceneShapeNode["text"] | NonNullable<SceneTableNode["cells"][number]["text"]> | undefined) => {
    if (!text) return;
    for (const p of text.paragraphs) for (const span of p.logicalRuns ?? []) ids.add(span.fontFaceId);
  };
  for (const page of scene.pages) {
    const walkNode = (node: SceneNode): void => {
      if (node.kind === "shape") walk(node.text);
      else if (node.kind === "table") for (const cell of node.cells) walk(cell.text);
      else if (node.kind === "chart" || node.kind === "chartex") {
        families.add(node.chart.style.fontFamily);
        families.add(node.chart.style.titleFontFamily);
        families.add(node.chart.style.labelFontFamily);
        families.add(node.chart.style.axisFontFamily);
        families.add(node.chart.style.legendFontFamily);
      }
      else if (node.kind === "group") for (const child of node.children) walkNode(child);
    };
    for (const node of page.nodes) walkNode(node);
  }
  return { ids, families };
}

function mimeToExt(mime: string | undefined, bytes: Uint8Array): string {
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg" || mime === "image/jpg") return "jpg";
  if (mime === "image/gif") return "gif";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "gif";
  throw new PptxUnsupportedError(`不支持的图片格式（mime=${mime ?? "未提供"}）；仅支持 PNG/JPEG/GIF`);
}

interface MediaPart {
  path: string;
  targetFromSlide: string;
  bytes: Uint8Array;
  ext: string;
}

/**
 * Project a resolved Scene into a native, editable PPTX package.
 * Pure in-memory write: no filesystem access, no re-layout, no theme resolution.
 */
export async function writePptx(compilation: PptxCompilation, options: PptxOptions = {}): Promise<PptxWriteResult> {
  const scene = compilation.scene;
  const resources = { fonts: compilation.fonts, images: compilation.assets };
  if (!scene || scene.schema !== 1) throw new PptxUnsupportedError("writePptx 只接受 schema=1 的 Scene");
  if (!scene.pages.length) throw new PptxUnsupportedError("Scene 没有页面，无法导出 PPTX");
  if (!resources?.fonts) throw new PptxUnsupportedError("writePptx 需要 resources.fonts（FontRegistry）");
  if (!resources.images) throw new PptxUnsupportedError("writePptx 需要 resources.images（LoadedAsset Map）");

  const parts = new Map<string, Uint8Array>();
  const put = (path: string, value: string | Uint8Array) => parts.set(path, bytesOf(value));

  const lang = scene.meta.language || "zh-CN";
  const deterministic = options.deterministic !== false;
  const timestamp = deterministic ? "2000-01-01T00:00:00Z" : new Date().toISOString();
  const creator = scene.meta.author ?? "FaSlide";
  const title = scene.meta.title ?? scene.name;

  /* ----------------------------- fonts ---------------------------------- */
  const fontParts: Array<{ path: string; bytes: Uint8Array }> = [];
  const fontRels: Array<{ id: string; target: string }> = [];
  const embeddedEntries: EmbeddedFontEntry[] = [];
  const fontReport: FontEmbeddingFaceReport[] = [];
  let anySubset = false;
  const fontEmbedding = scene.fontEmbedding ?? "subset";
  if (fontEmbedding !== "none") {
    const strings = collectStrings(scene);
    const used = collectUsedFaces(scene);
    const usedFaces = Object.values(scene.assets.fonts).filter((face) => used.ids.has(face.id) || used.families.has(face.family));
    const faces = usedFaces.filter((face) => face.embed);
    const familyCounts = new Map<string, number>();
    for (const face of faces) familyCounts.set(face.family, (familyCounts.get(face.family) ?? 0) + 1);
    const familyEntries = new Map<string, EmbeddedFontEntry>();
    for (const face of usedFaces) {
      if (!face.embed) fontReport.push({ faceId: face.id, family: face.family, used: true, embedded: false, reason: "Font face is not marked embeddable." });
    }
    for (const face of faces) {
      if (!resources.fonts.has(face.id)) throw new PptxUnsupportedError(`主题字体 face 未加载：${face.id}`);
      const runtime = resources.fonts.get(face.id);
      let result: { bytes: Uint8Array; subset: boolean };
      try {
        result = buildFntdata(runtime, strings, fontEmbedding === "subset");
      } catch (error) {
        throw new PptxUnsupportedError(`字体 ${face.family} 嵌入失败：${(error as Error).message}`);
      }
      if (result.subset) anySubset = true;
      fontReport.push({ faceId: face.id, family: face.family, used: true, embedded: true, bytes: result.bytes.byteLength, subset: result.subset });
      const n = fontParts.length + 1;
      const partPath = `ppt/fonts/font${n}.fntdata`;
      fontParts.push({ path: partPath, bytes: result.bytes });
      const relId = `rIdFont${n}`;
      fontRels.push({ id: relId, target: `fonts/font${n}.fntdata` });
      const family = face.family;
      const entry = familyEntries.get(family) ?? { family };
      if ((familyCounts.get(family) ?? 0) === 1) {
        // Single-face family: register it in all slots so PowerPoint's style lookup always resolves it.
        entry.regular = entry.bold = entry.italic = entry.boldItalic = relId;
      } else if (face.style === "italic" && face.weight >= 600) entry.boldItalic = relId;
      else if (face.style === "italic") entry.italic = relId;
      else if (face.weight >= 600) entry.bold = relId;
      else entry.regular = relId;
      familyEntries.set(family, entry);
    }
    embeddedEntries.push(...familyEntries.values());
  } else {
    const used = collectUsedFaces(scene);
    for (const face of Object.values(scene.assets.fonts)) {
      if (used.ids.has(face.id) || used.families.has(face.family)) {
        fontReport.push({ faceId: face.id, family: face.family, used: true, embedded: false, reason: "Font embedding is disabled." });
      }
    }
  }

  /* ----------------------------- media ---------------------------------- */
  const mediaParts: MediaPart[] = [];
  const mediaByAsset = new Map<string, MediaPart>();
  const internImage = (assetId: string): MediaPart => {
    const existing = mediaByAsset.get(assetId);
    if (existing) return existing;
    const asset = resources.images.get(assetId);
    if (!asset) throw new PptxUnsupportedError(`图片资源缺失：${assetId}`);
    if (asset.kind !== "image") throw new PptxUnsupportedError(`资源 ${assetId} 不是图片`);
    const ext = mimeToExt(asset.mime, asset.bytes);
    const path = `ppt/media/image${mediaParts.length + 1}.${ext}`;
    const part: MediaPart = { path, targetFromSlide: `../media/image${mediaParts.length + 1}.${ext}`, bytes: new Uint8Array(asset.bytes), ext };
    mediaParts.push(part);
    mediaByAsset.set(assetId, part);
    return part;
  };

  /* ----------------------------- charts --------------------------------- */
  let nextChartId = 0;
  const chartParts: Array<{ chartId: number; parts: ReturnType<typeof buildChartParts> }> = [];
  const chartExParts: Array<{ chartId: number; parts: ReturnType<typeof buildChartExParts> }> = [];
  const internChart = (node: SceneChartNode): string => {
    const chartId = ++nextChartId;
    let parts: ReturnType<typeof buildChartParts>;
    try {
      parts = buildChartParts(node.chart, { chartId, language: lang });
    } catch (error) {
      throw new PptxUnsupportedError(`图表节点 ${node.id} 写出失败：${(error as Error).message}`);
    }
    chartParts.push({ chartId, parts });
    return `../charts/chart${chartId}.xml`;
  };
  const internChartEx = (node: SceneChartExNode): string => {
    const chartId = ++nextChartId;
    let parts: ReturnType<typeof buildChartExParts>;
    try {
      parts = buildChartExParts(node.chart, { chartId, language: lang });
    } catch (error) {
      throw new PptxUnsupportedError(`ChartEx 图表节点 ${node.id} 写出失败：${(error as Error).message}`);
    }
    chartExParts.push({ chartId, parts });
    return `../charts/chartEx${chartId}.xml`;
  };

  /* ----------------------------- slides --------------------------------- */
  const notesSlides: number[] = [];
  for (let i = 0; i < scene.pages.length; i++) {
    const page = scene.pages[i]!;
    let shapeId = 2;
    const ctx: SlideContext = {
      scene,
      resources: { images: resources.images },
      nextId: () => shapeId++,
      internImage: (assetId) => {
        const part = internImage(assetId);
        const asset = resources.images.get(assetId)!;
        return { target: part.targetFromSlide, asset };
      },
      internChart,
      internChartEx,
      lang,
    };
    let result;
    try {
      result = buildSlide(page, ctx);
    } catch (error) {
      if (error instanceof PptxUnsupportedError) throw error;
      throw new PptxUnsupportedError(`写出第 ${i + 1} 页失败：${(error as Error).message}`);
    }
    put(`ppt/slides/slide${i + 1}.xml`, result.xml);
    put(`ppt/slides/_rels/slide${i + 1}.xml.rels`, result.relsXml);
    if (result.notesXml) {
      notesSlides.push(i + 1);
      put(`ppt/notesSlides/notesSlide${i + 1}.xml`, result.notesXml);
      put(`ppt/notesSlides/_rels/notesSlide${i + 1}.xml.rels`, buildNotesSlideRels(i + 1));
    }
  }

  /* --------------------------- fixed parts ------------------------------ */
  const family = Object.values(scene.assets.fonts).find((face) => face.style === "normal" && face.weight <= 500)?.family ?? Object.values(scene.assets.fonts)[0]?.family ?? "Arial";
  const mediaExts = new Set(mediaParts.map((part) => part.ext));
  put(
    "[Content_Types].xml",
    buildContentTypes(scene.pages.length, notesSlides, fontParts.length, {
      mediaExts,
      chartOverrides: [
        ...chartParts.map(({ chartId, parts }) => ({ path: `/ppt/charts/chart${chartId}.xml`, contentType: parts.contentType })),
        ...chartExParts.flatMap(({ chartId, parts }) => [
          { path: `/ppt/charts/chartEx${chartId}.xml`, contentType: parts.contentType },
          { path: `/ppt/charts/${parts.styleName}`, contentType: parts.styleContentType },
          { path: `/ppt/charts/${parts.colorsName}`, contentType: parts.colorStyleContentType },
        ]),
      ],
    }),
  );
  put("_rels/.rels", buildRootRels());
  put("docProps/core.xml", buildCoreProps(title, creator, timestamp));
  put("docProps/app.xml", buildAppProps(scene, notesSlides.length));
  put("ppt/presentation.xml", buildPresentation(scene, notesSlides, embeddedEntries, { subsetMode: anySubset }));
  put("ppt/_rels/presentation.xml.rels", buildPresentationRels(scene.pages.length, fontRels, notesSlides.length > 0));
  put("ppt/slideMasters/slideMaster1.xml", buildSlideMaster(family));
  put("ppt/slideMasters/_rels/slideMaster1.xml.rels", buildSlideMasterRels());
  put("ppt/slideLayouts/slideLayout1.xml", buildSlideLayout());
  put("ppt/slideLayouts/_rels/slideLayout1.xml.rels", buildSlideLayoutRels());
  put("ppt/theme/theme1.xml", buildThemeXml(family));
  if (notesSlides.length) {
    put("ppt/theme/theme2.xml", buildThemeXml(family));
    put("ppt/notesMasters/notesMaster1.xml", buildNotesMaster());
    put("ppt/notesMasters/_rels/notesMaster1.xml.rels", buildNotesMasterRels());
  }
  for (const part of fontParts) put(part.path, part.bytes);
  for (const part of mediaParts) put(part.path, part.bytes);
  for (const { chartId, parts: chartPart } of chartParts) {
    put(`ppt/charts/chart${chartId}.xml`, chartPart.chartXml);
    put(`ppt/charts/_rels/chart${chartId}.xml.rels`, chartPart.relsXml);
    put(`ppt/embeddings/${chartPart.workbookName}`, chartPart.workbook);
  }
  for (const { chartId, parts: chartPart } of chartExParts) {
    put(`ppt/charts/chartEx${chartId}.xml`, chartPart.chartXml);
    put(`ppt/charts/_rels/chartEx${chartId}.xml.rels`, chartPart.relsXml);
    put(`ppt/charts/${chartPart.styleName}`, chartPart.styleXml);
    put(`ppt/charts/${chartPart.colorsName}`, chartPart.colorsXml);
    put(`ppt/embeddings/${chartPart.workbookName}`, chartPart.workbook);
  }
  if (chartExParts.length > 0) put(`ppt/media/${CHARTEX_FALLBACK_MEDIA_NAME}`, Buffer.from(CHARTEX_FALLBACK_PNG_BASE64, "base64"));

  const ordered: Record<string, Uint8Array> = {};
  for (const key of [...parts.keys()].sort()) ordered[key] = parts.get(key)!;
  const fixedMtime = new Date(1980, 0, 1, 0, 0, 0);
  const bytes = zipSync(ordered, { level: 6, mtime: deterministic ? fixedMtime : new Date() });
  return { bytes, fontEmbedding: { mode: fontEmbedding, faces: fontReport } };
}
