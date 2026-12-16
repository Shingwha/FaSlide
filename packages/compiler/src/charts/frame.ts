import type { SceneChartNode } from "@faslide/core";
import { emuFromPx } from "@faslide/core";
import { A_NS, CHART_URI, P_NS, R_NS, C_NS, escAttr } from "./xml";

/** chartFrameXml 的调用方参数：幻灯片内唯一的形状 id 与图表关系 id（slide rels 中指向 chartN.xml）。 */
export interface ChartFrameOptions {
  shapeId: number;
  relId: string;
}

/**
 * 返回插入幻灯片 spTree 的 p:graphicFrame 片段（无 XML 声明）。
 * - 位置/尺寸：node.frame 逻辑 px × 9525 EMU（a:off/a:ext 直接位于 p:xfrm，不能再包 a:xfrm）。
 * - 名称：node.name ?? node.id；命名空间 p/a 声明在根，c/r 按宿主 writer 惯例声明在 c:chart 上，
 *   因此片段既可独立解析，也可直接嵌入已声明 p/a 的 slide XML。
 * - 透明度：Phase 1 不支持图表级 opacity，node.opacity !== 1 时抛错，绝不静默丢弃。
 */
export function chartFrameXml(node: SceneChartNode, opts: ChartFrameOptions): string {
  if (!node || typeof node !== "object") throw new Error("[charts] chartFrameXml 需要 SceneChartNode");
  if (node.kind !== "chart") throw new Error(`[charts] chartFrameXml 只接受 kind="chart" 的节点，收到 ${String(node.kind)}`);
  if (node.opacity !== 1) {
    throw new Error(
      `[charts] 图表节点 ${node.id} 的 opacity=${String(node.opacity)} 不受支持：Phase 1 原生图表仅支持 opacity=1（不支持透明度）`,
    );
  }
  if (!opts || !Number.isInteger(opts.shapeId) || opts.shapeId < 1) {
    throw new RangeError(`[charts] chartFrameXml 需要正整数 shapeId，收到 ${String(opts?.shapeId)}`);
  }
  if (typeof opts.relId !== "string" || opts.relId.length === 0) {
    throw new Error("[charts] chartFrameXml 需要非空 relId");
  }
  const frame = node.frame;
  if (!frame || ![frame.x, frame.y, frame.width, frame.height].every((value) => typeof value === "number" && Number.isFinite(value))) {
    throw new Error(`[charts] 图表节点 ${node.id} 缺少合法的 frame`);
  }
  const name = node.name ?? node.id;
  const off = `<a:off x="${emuFromPx(frame.x)}" y="${emuFromPx(frame.y)}"/>`;
  const ext = `<a:ext cx="${emuFromPx(frame.width)}" cy="${emuFromPx(frame.height)}"/>`;
  return (
    `<p:graphicFrame xmlns:p="${P_NS}" xmlns:a="${A_NS}">` +
    `<p:nvGraphicFramePr>` +
    `<p:cNvPr id="${opts.shapeId}" name="${escAttr(name)}"/>` +
    `<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr>` +
    `<p:nvPr/>` +
    `</p:nvGraphicFramePr>` +
    `<p:xfrm>${off}${ext}</p:xfrm>` +
    `<a:graphic><a:graphicData uri="${CHART_URI}">` +
    `<c:chart xmlns:c="${C_NS}" xmlns:r="${R_NS}" r:id="${escAttr(opts.relId)}"/>` +
    `</a:graphicData></a:graphic>` +
    `</p:graphicFrame>`
  );
}
