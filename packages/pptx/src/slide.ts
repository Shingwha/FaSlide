import { centipointsFromPx, emuFromPx, type Crop } from "@faslide/contracts";
import { type ConnectorBind, type ImageMaskDef, type LoadedAsset, type ResolvedBackgroundLayer, type ResolvedShadow, type ResolvedStroke, type Scene, type SceneChartExNode, type SceneChartNode, type SceneGroupNode, type ScenePictureNode, type SceneEquationNode, type SceneNode, type ScenePage, type SceneShapeNode, type SceneTableNode } from "@faslide/ir";

import { chartExFrameXml, chartFrameXml, CHARTEX_FALLBACK_MEDIA_NAME } from "./charts/index";
import { mathmlToOmml } from "./formula/index";
import { PptxUnsupportedError } from "./errors";
import { imageBlipXml } from "./image";
import {
  effectXml,
  fillXml,
  groupTreeXml,
  imageMaskGeometryXml,
  lineXml,
  relsXml,
  shapePropsXml,
  srcRectXml,
  xfrmXml,
} from "./draw";
import { shapeTxBodyXml, styleOmml, textHasFormula } from "./text";
import { tableXml } from "./table";
import { NS, esc, escAttr, xmlHeader } from "./xml";
import { timingXml, type MotionTargetInfo } from "./motion";

/** Native slide transition effect fragments (ECMA-376 p:transition children). */
const TRANSITION_EFFECT: Record<string, string> = {
  fade: "<p:fade/>",
  push: '<p:push dir="l"/>',
  wipe: '<p:wipe dir="l"/>',
  cover: '<p:cover dir="l"/>',
  dissolve: "<p:dissolve/>",
  zoom: '<p:zoom dir="in"/>',
};

function transitionXml(type: ScenePage["transition"]): string {
  if (type === undefined) return "";
  const effect = TRANSITION_EFFECT[type];
  if (!effect) throw new PptxUnsupportedError(`不支持的页面切换效果：${String(type)}`);
  return `<p:transition spd="med">${effect}</p:transition>`;
}

export interface SlideContext {
  scene: Scene;
  resources: { images: Map<string, LoadedAsset> };
  nextId(): number;
  /**
   * Ensure an image asset is interned as a global media part; returns the target path relative to
   * the slide rels part (e.g. "../media/image1.png").
   */
  internImage(assetId: string): { target: string; asset: LoadedAsset };
  /** Register a chart part for this slide and return the relationship target (e.g. "../charts/chart1.xml"). */
  internChart(node: SceneChartNode): string;
  internChartEx(node: SceneChartExNode): string;
  lang: string;
}

export interface SlideBuildResult {
  xml: string;
  relsXml: string;
  notesXml?: string;
}

function cropForCover(assetW: number, assetH: number, boxW: number, boxH: number): Crop {
  const a = assetW / assetH;
  const b = boxW / boxH;
  if (a > b) {
    const total = 1 - b / a;
    return { left: total / 2, top: 0, right: total / 2, bottom: 0 };
  }
  const total = 1 - a / b;
  return { left: 0, top: total / 2, right: 0, bottom: total / 2 };
}

function containFrame(frame: { x: number; y: number; width: number; height: number }, assetW: number, assetH: number) {
  const a = assetW / assetH;
  const b = frame.width / frame.height;
  if (a > b) {
    const h = frame.width / a;
    return { x: frame.x, y: frame.y + (frame.height - h) / 2, width: frame.width, height: h };
  }
  const w = frame.height * a;
  return { x: frame.x + (frame.width - w) / 2, y: frame.y, width: w, height: frame.height };
}

function pictureXml(
  id: number,
  name: string,
  alt: string | undefined,
  frame: { x: number; y: number; width: number; height: number },
  blip: string,
  crop: Crop | undefined,
  opacity: number,
  style: { mask?: ImageMaskDef; border?: ResolvedStroke; shadow?: ResolvedShadow } = {},
): string {
  const descr = alt ? ` descr="${escAttr(alt)}"` : "";
  const geometry = imageMaskGeometryXml(style.mask, frame);
  const border = lineXml(style.border, opacity);
  const effect = effectXml(style.shadow, opacity);
  return (
    `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${escAttr(name)}"${descr}/>` +
    `<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill>${blip}${srcRectXml(crop)}<a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr>${xfrmXml(frame)}${geometry}${border}${effect}</p:spPr></p:pic>`
  );
}

const MC_NS = "http://schemas.openxmlformats.org/markup-compatibility/2006";
const A14_NS = "http://schemas.microsoft.com/office/drawing/2010/main";

/** 含行内公式的 Shape/表格：支持 a14 的 Office 使用原生 OMML，Fallback 分支使用 LaTeX 文字。 */
function alternateContentXml(choice: string, fallback: string): string {
  return (
    `<mc:AlternateContent xmlns:mc="${MC_NS}">` +
    `<mc:Choice xmlns:a14="${A14_NS}" Requires="a14">${choice}</mc:Choice>` +
    `<mc:Fallback>${fallback}</mc:Fallback></mc:AlternateContent>`
  );
}

class SlideEmitter {
  private nextShapeId = 2;
  private nextRel = 2;
  /** Scene node id -> native shape id allocated in this slide's p:spTree (for p:timing targets). */
  private readonly nodeShapeIds = new Map<string, number>();
  /** Node ids emitted as p:sp, the only targets allowed in p:bldLst/p:bldP. */
  private readonly buildableShapes = new Set<string>();
  private rels: Array<{ id: string; type: string; target: string }> = [
    { id: "rId1", type: `${NS.r}/slideLayout`, target: "../slideLayouts/slideLayout1.xml" },
  ];
  private imageRelIds = new Map<string, string>();
  private chartRelIds = new Map<string, string>();
  private chartExRelIds = new Map<string, string>();
  private fallbackImageRelId?: string;

  constructor(
    private readonly page: ScenePage,
    private readonly ctx: SlideContext,
  ) {}

  private eid(): number {
    return this.nextShapeId++;
  }

  private eidFor(nodeId: string): number {
    const existing = this.nodeShapeIds.get(nodeId);
    if (existing !== undefined) return existing;
    const id = this.eid();
    this.nodeShapeIds.set(nodeId, id);
    return id;
  }

  private imageRel(assetId: string): string {
    const existing = this.imageRelIds.get(assetId);
    if (existing) return existing;
    const id = `rIdImg${this.nextRel++}`;
    const media = this.ctx.internImage(assetId);
    this.rels.push({ id, type: `${NS.r}/image`, target: media.target });
    this.imageRelIds.set(assetId, id);
    return id;
  }

  shapeXml(node: SceneShapeNode, opacityMultiplier = 1, formulaFallback = false): string {
    const id = this.eidFor(node.id);
    this.buildableShapes.add(node.id);
    const opacity = Math.max(0, Math.min(1, (node.opacity ?? 1) * opacityMultiplier));
    if (node.geometry.kind === "line" || node.geometry.kind === "connector") {
      const geometry = node.geometry;
      const fr = node.frame;
      const rotated = geometry.kind === "connector" && geometry.routing !== "straight" && geometry.axis === "vertical";
      let xfrm: string;
      if (rotated) {
        // bentConnector3 / curvedConnector3 are horizontal-first (h-v-h). Rotating the frame 90° clockwise
        // maps that preset to a vertical-first (v-h-v) route while keeping native geometry and glue.
        const centerX = fr.x + fr.width / 2;
        const centerY = fr.y + fr.height / 2;
        const flipH = geometry.flipV === true;
        const flipV = geometry.flipH !== true;
        const flips = `${flipH ? ' flipH="1"' : ""}${flipV ? ' flipV="1"' : ""}`;
        xfrm =
          `<a:xfrm${flips} rot="5400000"><a:off x="${emuFromPx(centerX - fr.height / 2)}" y="${emuFromPx(centerY - fr.width / 2)}"/>` +
          `<a:ext cx="${emuFromPx(fr.height)}" cy="${emuFromPx(fr.width)}"/></a:xfrm>`;
      } else {
        const flips = `${geometry.flipH ? ' flipH="1"' : ""}${geometry.flipV ? ' flipV="1"' : ""}`;
        xfrm =
          `<a:xfrm${flips}><a:off x="${emuFromPx(fr.x)}" y="${emuFromPx(fr.y)}"/>` +
          `<a:ext cx="${emuFromPx(fr.width)}" cy="${emuFromPx(fr.height)}"/></a:xfrm>`;
      }
      const preset = geometry.kind === "connector"
        ? geometry.routing === "elbow" ? "bentConnector3" : geometry.routing === "curved" ? "curvedConnector3" : "straightConnector1"
        : "straightConnector1";
      const bindXml = (tag: "stCxn" | "endCxn", bind: ConnectorBind | undefined): string =>
        geometry.kind === "connector" && bind ? `<a:${tag} id="${this.eidFor(bind.nodeId)}" idx="${bind.site}"/>` : "";
      const connections = bindXml("stCxn", geometry.kind === "connector" ? geometry.bindFrom : undefined) + bindXml("endCxn", geometry.kind === "connector" ? geometry.bindTo : undefined);
      const nv =
        `<p:nvCxnSpPr><p:cNvPr id="${id}" name="${escAttr(node.name ?? node.id)}"/><p:cNvCxnSpPr>${connections}</p:cNvCxnSpPr><p:nvPr/></p:nvCxnSpPr>`;
      return (
        `<p:cxnSp>${nv}<p:spPr>${xfrm}<a:prstGeom prst="${preset}"><a:avLst/></a:prstGeom>` +
        `${lineXml(node.stroke, opacity)}${effectXml(node.shadow, opacity, node.glow)}</p:spPr></p:cxnSp>`
      );
    }
    const isPlainTextBox = node.geometry.kind === "rect" && !node.fill && !node.stroke && !!node.text;
    const cNvSpPr = isPlainTextBox ? '<p:cNvSpPr txBox="1"/>' : "<p:cNvSpPr/>";
    const nv = `<p:nvSpPr><p:cNvPr id="${id}" name="${escAttr(node.name ?? node.id)}"/>${cNvSpPr}<p:nvPr/></p:nvSpPr>`;
    // Compute body before p:spPr? shapeProps uses no state besides geometry.
    const spPr = shapePropsXml(node.frame, node.geometry, node.fill, node.stroke, node.shadow, opacity, node.glow);
    let tx = "";
    if (node.text) {
      tx = shapeTxBodyXml(node.text, { lang: this.ctx.lang, opacityMultiplier: opacity, formulaFallback });
    }
    return `<p:sp>${nv}${spPr}${tx}</p:sp>`;
  }

  private pictureNodeXml(node: ScenePictureNode, opacityMultiplier = 1): string {
    const rel = this.imageRel(node.asset);
    const opacity = Math.max(0, Math.min(1, (node.opacity ?? 1) * opacityMultiplier));
    const mime = this.ctx.resources.images.get(node.asset)?.mime;
    const blip = imageBlipXml(rel, mime, opacity);
    return pictureXml(this.eidFor(node.id), node.name ?? node.id, node.alt, node.frame, blip, node.crop, opacity, {
      mask: node.mask,
      border: node.border,
      shadow: node.shadow,
    });
  }

  private tableNodeXml(node: SceneTableNode, opacityMultiplier = 1): string {
    if (opacityMultiplier < 0.9995) throw new PptxUnsupportedError(`组合透明度无法应用到原生表格节点 ${node.id}`);
    return tableXml(node, { nextId: () => this.eidFor(node.id), lang: this.ctx.lang });
  }

  private chartNodeXml(node: SceneChartNode, opacityMultiplier = 1): string {
    if (opacityMultiplier < 0.9995) throw new PptxUnsupportedError(`组合透明度无法应用到原生图表节点 ${node.id}`);
    let relId = this.chartRelIds.get(node.id);
    if (!relId) {
      relId = `rIdChart${this.nextRel++}`;
      const target = this.ctx.internChart(node);
      this.rels.push({ id: relId, type: `${NS.r}/chart`, target });
      this.chartRelIds.set(node.id, relId);
    }
    try {
      return chartFrameXml(node, { shapeId: this.eidFor(node.id), relId });
    } catch (error) {
      throw new PptxUnsupportedError((error as Error).message);
    }
  }

  private fallbackImageRel(): string {
    if (this.fallbackImageRelId) return this.fallbackImageRelId;
    const id = `rIdChartExFallback${this.nextRel++}`;
    this.rels.push({ id, type: `${NS.r}/image`, target: `../media/${CHARTEX_FALLBACK_MEDIA_NAME}` });
    this.fallbackImageRelId = id;
    return id;
  }

  private chartExNodeXml(node: SceneChartExNode, opacityMultiplier = 1): string {
    if (opacityMultiplier < 0.9995) throw new PptxUnsupportedError(`组合透明度无法应用到原生 ChartEx 图表节点 ${node.id}`);
    let relId = this.chartExRelIds.get(node.id);
    if (!relId) {
      relId = `rIdChartEx${this.nextRel++}`;
      const target = this.ctx.internChartEx(node);
      this.rels.push({ id: relId, type: "http://schemas.microsoft.com/office/2014/relationships/chartEx", target });
      this.chartExRelIds.set(node.id, relId);
    }
    return chartExFrameXml(node, { shapeId: this.eidFor(node.id), relId, fallbackRelId: this.fallbackImageRel() });
  }

  private equationNodeXml(node: SceneEquationNode, opacityMultiplier = 1): string {
    if (opacityMultiplier < 0.9995) throw new PptxUnsupportedError(`组合透明度无法应用到原生公式节点 ${node.id}`);
    const id = this.eidFor(node.id);
    const align = node.align === "start" ? "left" : node.align === "end" ? "right" : "center";
    const jc = align === "left" ? "left" : align === "right" ? "right" : "center";
    const color = node.color.replace(/^#/, "").toUpperCase();
    const size = centipointsFromPx(node.fontSize);
    let styled: string;
    try {
      styled = styleOmml(mathmlToOmml(node.mathml), { color: node.color, fontSize: node.fontSize });
    } catch (error) {
      throw new PptxUnsupportedError(`公式节点 ${node.id} 无法转换为 OMML：${(error as Error).message}`);
    }
    const mathFont = '<a:latin typeface="Cambria Math"/><a:ea typeface="Cambria Math"/>';
    const spPr = shapePropsXml(node.frame, { kind: "rect" }, undefined, undefined, undefined, Math.max(0, Math.min(1, node.opacity ?? 1)));
    const txBody =
      `<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"/><a:lstStyle/>` +
      `<a:p><a:pPr algn="${align === "left" ? "l" : align === "right" ? "r" : "ctr"}"/>` +
      `<a14:m xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main"><m:oMathPara xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:oMathParaPr><m:jc m:val="${jc}"/></m:oMathParaPr>${styled}</m:oMathPara></a14:m>` +
      `<a:endParaRPr dirty="0">${mathFont}</a:endParaRPr></a:p></p:txBody>`;
    const nv = `<p:nvSpPr><p:cNvPr id="${id}" name="${escAttr(node.name ?? node.id)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>`;
    const formulaShape = `<p:sp>${nv}${spPr}${txBody}</p:sp>`;
    const fallbackTx =
      `<p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"/><a:lstStyle/>` +
      `<a:p><a:pPr algn="${align === "left" ? "l" : align === "right" ? "r" : "ctr"}"/><a:r><a:rPr lang="${escAttr(this.ctx.lang)}" sz="${size}" dirty="0"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:rPr><a:t>${esc(node.latex)}</a:t></a:r>` +
      `<a:endParaRPr lang="${escAttr(this.ctx.lang)}" sz="${size}" dirty="0"/></a:p></p:txBody>`;
    return `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main" Requires="a14">${formulaShape}</mc:Choice><mc:Fallback><p:sp>${nv}${spPr}${fallbackTx}</p:sp></mc:Fallback></mc:AlternateContent>`;
  }

  private groupXml(node: SceneGroupNode, opacityMultiplier = 1): string {
    const id = this.eidFor(node.id);
    const cx = Math.max(1, emuFromPx(node.frame.width));
    const cy = Math.max(1, emuFromPx(node.frame.height));
    const inherited = Math.max(0, Math.min(1, opacityMultiplier * (node.opacity ?? 1)));
    const children = node.children.map((child) => this.nodeXml(child, inherited)).join("");
    return (
      `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${id}" name="${escAttr(node.name ?? node.id)}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
      `<p:grpSpPr><a:xfrm><a:off x="${emuFromPx(node.frame.x)}" y="${emuFromPx(node.frame.y)}"/>` +
      `<a:ext cx="${cx}" cy="${cy}"/><a:chOff x="0" y="0"/><a:chExt cx="${cx}" cy="${cy}"/></a:xfrm></p:grpSpPr>` +
      `${children}</p:grpSp>`
    );
  }

  nodeXml(node: SceneNode, opacityMultiplier = 1): string {
    if (opacityMultiplier < 0.9995 && (node.kind === "chart" || node.kind === "chartex" || node.kind === "equation")) {
      throw new PptxUnsupportedError(`组合透明度无法应用到原生${node.kind === "chart" || node.kind === "chartex" ? "图表" : "公式"}节点 ${node.id}`);
    }
    switch (node.kind) {
      case "shape": {
        if (node.text && textHasFormula(node.text)) {
          return alternateContentXml(this.shapeXml(node, opacityMultiplier, false), this.shapeXml(node, opacityMultiplier, true));
        }
        return this.shapeXml(node, opacityMultiplier);
      }
      case "picture":
        return this.pictureNodeXml(node, opacityMultiplier);
      case "table":
        return this.tableNodeXml(node, opacityMultiplier);
      case "chart":
        return this.chartNodeXml(node, opacityMultiplier);
      case "chartex":
        return this.chartExNodeXml(node, opacityMultiplier);
      case "equation":
        return this.equationNodeXml(node, opacityMultiplier);
      case "group":
        return this.groupXml(node, opacityMultiplier);
    }
  }

  private backgroundImageXml(layer: Extract<ResolvedBackgroundLayer, { kind: "image" }>): string {
    const info = this.ctx.scene.assets.images[layer.asset];
    const asset = this.ctx.resources.images.get(layer.asset);
    if (!info || !asset) throw new PptxUnsupportedError(`背景图片资源缺失：${layer.asset}`);
    const slideBox = { x: 0, y: 0, width: this.ctx.scene.size.width, height: this.ctx.scene.size.height };
    let frame = slideBox;
    let crop: Crop | undefined = layer.crop;
    if (layer.fit === "contain") frame = containFrame(slideBox, info.width, info.height);
    else crop = crop ?? cropForCover(info.width, info.height, slideBox.width, slideBox.height);
    const rel = this.imageRel(layer.asset);
    const blip = imageBlipXml(rel, info.mime, layer.opacity ?? 1);
    return pictureXml(this.eid(), "Background image", undefined, frame, blip, crop, layer.opacity ?? 1);
  }

  /**
   * Canvas background: a single solid/gradient becomes native p:bg. Additional layers, or an
   * image first layer, become bottom-most native shapes/pictures so they stay editable.
   */
  buildBackground(): { bgXml: string; underlayXml: string } {
    const layers = this.page.background ?? [];
    if (!layers.length) return { bgXml: "", underlayXml: "" };
    let bgXml = "";
    let start = 0;
    const first = layers[0]!;
    if (first.kind === "solid" || first.kind === "linearGradient") {
      bgXml = `<p:bg><p:bgPr>${fillXml(first, first.kind === "solid" ? first.opacity ?? 1 : 1)}<a:effectLst/></p:bgPr></p:bg>`;
      start = 1;
    }
    let underlay = "";
    for (let i = start; i < layers.length; i++) {
      const layer = layers[i]!;
      if (layer.kind === "image") {
        underlay += this.backgroundImageXml(layer);
      } else {
        const frame = { x: 0, y: 0, width: this.ctx.scene.size.width, height: this.ctx.scene.size.height };
        const id = this.eid();
        underlay +=
          `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Background layer ${i + 1}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>` +
          shapePropsXml(frame, { kind: "rect" }, layer.kind === "solid" ? { kind: "solid", color: layer.color, opacity: layer.opacity } : layer, undefined, undefined, 1) +
          `</p:sp>`;
      }
    }
    return { bgXml, underlayXml: underlay };
  }

  private notesRel(): void {
    if (this.page.notes && this.page.notes.trim()) {
      this.rels.push({ id: "rIdNotes", type: `${NS.r}/notesSlide`, target: `../notesSlides/notesSlide${this.page.index + 1}.xml` });
    }
  }

  build(): SlideBuildResult {
    this.notesRel();
    const { bgXml, underlayXml } = this.buildBackground();
    let nodesXml = "";
    for (const node of this.page.nodes) nodesXml += this.nodeXml(node);
    const transition = transitionXml(this.page.transition);
    let motionXml = "";
    const animations = this.page.motion?.animations ?? [];
    if (animations.length) {
      const targets = new Map<string, MotionTargetInfo>();
      for (const [nodeId, shapeId] of this.nodeShapeIds) {
        targets.set(nodeId, { shapeId, buildable: this.buildableShapes.has(nodeId) });
      }
      motionXml = timingXml(animations, targets, this.ctx.scene.size);
    }
    const xml =
      xmlHeader() +
      `<p:sld xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"><p:cSld>${bgXml}` +
      `<p:spTree>${groupTreeXml()}${underlayXml}${nodesXml}</p:spTree></p:cSld>` +
      `<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${transition}${motionXml}</p:sld>`;
    let notesXml: string | undefined;
    const notes = this.page.notes?.trim();
    if (notes) {
      const paragraphs = notes.split(/\r?\n/).map((line) =>
        line.trim()
          ? `<a:p><a:r><a:rPr lang="${escAttr(this.ctx.lang)}" altLang="en-US" dirty="0"/><a:t>${esc(line)}</a:t></a:r></a:p>`
          : `<a:p><a:endParaRPr lang="${escAttr(this.ctx.lang)}"/></a:p>`,
      ).join("");
      const sp = (id: number, name: string, ph: string, body: string, locks = "") =>
        `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr>${locks}</p:cNvSpPr><p:nvPr>${ph}</p:nvPr></p:nvSpPr>` +
        `<p:spPr/>` +
        `${body ? `<p:txBody><a:bodyPr/><a:lstStyle/>${body}</p:txBody>` : ""}</p:sp>`;
      notesXml =
        xmlHeader() +
        `<p:notes xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"><p:cSld><p:spTree>` +
        `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
        `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>` +
        sp(2, "幻灯片图像占位符 1", '<p:ph type="sldImg"/>', "", '<a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/>') +
        sp(3, "备注占位符 2", '<p:ph type="body" idx="1"/>', paragraphs) +
        sp(4, "灯片编号占位符 3", '<p:ph type="sldNum" sz="quarter" idx="5"/>', '<a:p><a:fld id="{7C4E9E91-FCE7-4138-8DA2-1A1079A745F4}" type="slidenum"><a:rPr lang="zh-CN" altLang="en-US"/><a:t>‹#›</a:t></a:fld><a:endParaRPr lang="zh-CN" altLang="en-US"/></a:p>') +
        `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`;
    }
    return { xml, relsXml: relsXml(this.rels), ...(notesXml ? { notesXml } : {}) };
  }
}

export function buildSlide(page: ScenePage, ctx: SlideContext): SlideBuildResult {
  return new SlideEmitter(page, ctx).build();
}

export function buildNotesSlideRels(index1Based: number): string {
  return relsXml([
    { id: "rId1", type: `${NS.r}/notesMaster`, target: "../notesMasters/notesMaster1.xml" },
    { id: "rId2", type: `${NS.r}/slide`, target: `../slides/slide${index1Based}.xml` },
  ]);
}
