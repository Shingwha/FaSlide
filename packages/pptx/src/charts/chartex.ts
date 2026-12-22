import type { ResolvedChartExSpec, ResolvedChartRoleStyle, ResolvedChartStyle, SceneChartExNode } from "@faslide/ir";

import { emuFromPx } from "@faslide/contracts";
import { contrastRatio } from "@faslide/ir";

import { buildWorkbookBytes, type WorkbookColumn } from "./workbook";
import { buildChartExColorStyleXml, buildChartExStyleXml, type ChartExLabelSlot } from "./chartex-style";
import { colLetter, esc, escAttr, NS, parseHexColor, XML_DECL } from "../xml";

export const CHARTEX_NS = "http://schemas.microsoft.com/office/drawing/2014/chartex";
export const CHARTEX_REL_TYPE = "http://schemas.microsoft.com/office/2014/relationships/chartEx";
export const CHARTEX_CONTENT_TYPE = "application/vnd.ms-office.chartex+xml";
export const CHARTEX_STYLE_CONTENT_TYPE = "application/vnd.ms-office.chartstyle+xml";
export const CHARTEX_COLOR_STYLE_CONTENT_TYPE = "application/vnd.ms-office.chartcolorstyle+xml";
export const CHARTEX_STYLE_REL_TYPE = "http://schemas.microsoft.com/office/2011/relationships/chartStyle";
export const CHARTEX_COLOR_STYLE_REL_TYPE = "http://schemas.microsoft.com/office/2011/relationships/chartColorStyle";
export const CHARTEX_FALLBACK_MEDIA_NAME = "chartex-fallback.png";
export const CHARTEX_FALLBACK_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

export interface ChartExParts {
  chartXml: string;
  relsXml: string;
  styleXml: string;
  colorsXml: string;
  styleName: string;
  colorsName: string;
  workbook: Uint8Array;
  workbookName: string;
  contentType: typeof CHARTEX_CONTENT_TYPE;
  styleContentType: typeof CHARTEX_STYLE_CONTENT_TYPE;
  colorStyleContentType: typeof CHARTEX_COLOR_STYLE_CONTENT_TYPE;
}

function cpFromPx(value: number): number {
  return Math.round(value * 75);
}

function hexValue(color: string): string {
  return parseHexColor(color).rgb.toUpperCase();
}

function stableGuid(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) ^ (h2 >>> 13);
  }
  const a = (h1 >>> 0).toString(16).padStart(8, "0");
  const b = (h2 >>> 0).toString(16).padStart(8, "0");
  return `{${a.slice(0, 8)}-${b.slice(0, 4)}-4${b.slice(5, 8)}-8${a.slice(1, 4)}-${b.slice(4)}${a.slice(0, 8)}}`;
}

function charStyleXml(style: ResolvedChartStyle, color: string, fontFamily = style.fontFamily): string {
  const family = escAttr(fontFamily);
  return `<a:solidFill><a:srgbClr val="${hexValue(color)}"/></a:solidFill><a:latin typeface="${family}"/><a:ea typeface="${family}"/><a:cs typeface="${family}"/>`;
}

function decorationAttributes(role: ResolvedChartRoleStyle | undefined): string {
  if (!role) return "";
  return `${role.fontWeight >= 600 ? ' b="1"' : ' b="0"'}${role.italic ? ' i="1"' : ' i="0"'} u="${role.underline ? "sng" : "none"}" strike="${role.strike ? "sngStrike" : "noStrike"}"${role.tracking !== 0 ? ` spc="${Math.round(role.tracking * 75)}"` : ""}`;
}

function richXml(text: string, style: ResolvedChartStyle, size: number, color: string, lang: string, fontFamily = style.titleFontFamily, role = style.roles.title): string {
  const sz = cpFromPx(size);
  return (
    `<cx:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}"${decorationAttributes(role)}>${charStyleXml(style, color, fontFamily)}</a:defRPr></a:pPr>` +
    `<a:r><a:rPr lang="${escAttr(lang)}" sz="${sz}"${decorationAttributes(role)}>${charStyleXml(style, color, fontFamily)}</a:rPr><a:t>${esc(text)}</a:t></a:r>` +
    `<a:endParaRPr lang="${escAttr(lang)}"/></a:p></cx:rich>`
  );
}

function tableRange(colStart: number, colEnd: number, lastRow: number): string {
  return `Sheet1!$${colLetter(colStart)}$2:$${colLetter(colEnd)}$${lastRow}`;
}

/** strDim levels are deepest→shallowest; the workbook columns are root→leaf. */
function strDimXml(chart: ResolvedChartExSpec): string {
  const lastRow = chart.rows.length + 1;
  const levels: string[] = [];
  for (let level = 0; level < chart.depth; level++) {
    const values = chart.rows.map((row) => row.path[chart.depth - 1 - level] ?? "");
    levels.push(
      `<cx:lvl ptCount="${values.length}">${values.map((value, index) => `<cx:pt idx="${index}">${esc(value)}</cx:pt>`).join("")}</cx:lvl>`,
    );
  }
  return `<cx:strDim type="cat"><cx:f>${tableRange(0, chart.depth - 1, lastRow)}</cx:f>${levels.join("")}</cx:strDim>`;
}

function sizeDimXml(chart: ResolvedChartExSpec): string {
  const col = chart.depth;
  const lastRow = chart.rows.length + 1;
  const pts = chart.rows
    .map((row, index) => `<cx:pt idx="${index}">${Number.isFinite(row.value) ? String(row.value) : "0"}</cx:pt>`)
    .join("");
  return `<cx:numDim type="size"><cx:f>${tableRange(col, col, lastRow)}</cx:f><cx:lvl ptCount="${chart.rows.length}" formatCode="General">${pts}</cx:lvl></cx:numDim>`;
}

function dataPointsXml(chart: ResolvedChartExSpec): string {
  return chart.rows
    .map((row) => `<cx:dataPt idx="${row.index}"><cx:spPr><a:solidFill><a:srgbClr val="${hexValue(row.color)}"/></a:solidFill></cx:spPr></cx:dataPt>`)
    .join("");
}

function legendPositionXml(pos: ResolvedChartExSpec["legendPosition"]): "t" | "b" | "r" {
  return pos === "top" ? "t" : pos === "right" ? "r" : "b";
}

function buildChartExXml(chart: ResolvedChartExSpec, chartId: number, lang: string): string {
  const style = chart.style;
  const valueCol = chart.depth;
  const dataId = stableGuid(`${chartId}:${chart.type}:${chart.name}:${chart.rows.map((row) => `${row.path.join("/")}=${row.value}`).join("|")}`);
  const seriesId = stableGuid(`${chartId}:series:${dataId}`);
  const labelPos = chart.type === "sunburst" ? "ctr" : "inEnd";
  const layoutPr = chart.type === "treemap" ? '<cx:layoutPr><cx:parentLabelLayout val="overlapping"/></cx:layoutPr>' : "";
  const labels = chart.showDataLabels
    ? `<cx:dataLabels pos="${labelPos}"><cx:visibility seriesName="0" categoryName="${chart.labelContent === "category" ? "1" : "0"}" value="${chart.labelContent === "value" ? "1" : "0"}"/></cx:dataLabels>`
    : "";
  const title = chart.title
    ? `<cx:title pos="t" align="ctr" overlay="0"><cx:tx>${richXml(chart.title, style, style.titleSize, style.titleColor, lang)}</cx:tx></cx:title>`
    : "";
  const legend = chart.showLegend
    ? `<cx:legend pos="${legendPositionXml(chart.legendPosition)}" align="ctr" overlay="0"><cx:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${cpFromPx(style.legendSize)}" b="0"${decorationAttributes(style.roles.legend)} strike="noStrike">${charStyleXml(style, style.legendColor, style.legendFontFamily)}</a:defRPr></a:pPr><a:endParaRPr lang="${escAttr(lang)}"/></a:p></cx:txPr></cx:legend>`
    : "";
  return (
    XML_DECL +
    `<cx:chartSpace xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:cx="${CHARTEX_NS}">` +
    `<cx:chartData><cx:externalData r:id="rId1" cx:autoUpdate="0"/><cx:data id="0">${strDimXml(chart)}${sizeDimXml(chart)}</cx:data></cx:chartData>` +
    `<cx:chart>${title}<cx:plotArea><cx:plotAreaRegion>` +
    `<cx:series layoutId="${chart.type}" uniqueId="${seriesId}" formatIdx="0">` +
    `<cx:tx><cx:txData><cx:f>Sheet1!$${colLetter(valueCol)}$1</cx:f><cx:v>${esc(chart.name)}</cx:v></cx:txData></cx:tx>` +
    `${dataPointsXml(chart)}${labels}<cx:dataId val="0"/>${layoutPr}</cx:series>` +
    `</cx:plotAreaRegion></cx:plotArea>${legend}</cx:chart>` +
    `<cx:fmtOvrs><cx:fmtOvr idx="0"><cx:spPr><a:solidFill><a:schemeClr val="accent1"/></a:solidFill></cx:spPr></cx:fmtOvr></cx:fmtOvrs>` +
    `</cx:chartSpace>`
  );
}

function labelSlot(chart: ResolvedChartExSpec): ChartExLabelSlot {
  if (!chart.showDataLabels) return {};
  const firstColor = chart.rows[0]?.color ?? "#2456d6";
  // Neutral baseline labelColor is dark; switch it to white when the root palette is dark and white has more contrast.
  const baseline = "#17272b";
  let colorHex = chart.style.labelColor;
  if (chart.style.labelColor.toLowerCase() === baseline && contrastRatio("#FFFFFF", firstColor) > contrastRatio(baseline, firstColor)) {
    colorHex = "#FFFFFF";
  }
  return { colorHex, fontSizePx: chart.style.labelSize, fontFamily: chart.style.labelFontFamily, chartArea: chart.style.chartArea, plotArea: chart.style.plotArea };
}

function workbookColumns(chart: ResolvedChartExSpec): WorkbookColumn[] {
  const columns: WorkbookColumn[] = [];
  for (let level = 0; level < chart.depth; level++) {
    columns.push({
      header: chart.depth === 1 ? "层级" : `级${chart.depth - level}`,
      kind: "string",
      values: chart.rows.map((row) => row.path[level] ?? ""),
    });
  }
  columns.push({ header: chart.name, kind: "number", values: chart.rows.map((row) => row.value) });
  return columns;
}

/**
 * Build native Microsoft ChartEx parts (Office 2016+):
 * chartExN.xml + rels + styleN.xml + colorsN.xml + embedded xlsx.
 */
export function buildChartExParts(chart: ResolvedChartExSpec, options: { chartId: number; language?: string }): ChartExParts {
  if (!options || !Number.isInteger(options.chartId) || options.chartId < 1) throw new RangeError("buildChartExParts requires a positive integer chartId");
  const id = options.chartId;
  const lang = typeof options.language === "string" && options.language.trim() ? options.language : "zh-CN";
  if (!chart.rows.length || chart.depth < 1) throw new Error("[chartex] hierarchy chart has no displayable rows");
  const workbookName = `Microsoft_Excel_Worksheet${id}.xlsx`;
  const chartXml = buildChartExXml(chart, id, lang);
  const relsXml =
    XML_DECL +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/package" Target="../embeddings/${escAttr(workbookName)}"/>` +
    `<Relationship Id="rId2" Type="${CHARTEX_STYLE_REL_TYPE}" Target="style${id}.xml"/>` +
    `<Relationship Id="rId3" Type="${CHARTEX_COLOR_STYLE_REL_TYPE}" Target="colors${id}.xml"/>` +
    `</Relationships>`;
  const slot = labelSlot(chart);
  const workbook = buildWorkbookBytes({ columns: workbookColumns(chart) }, chart.style.fontFamily);
  return {
    chartXml,
    relsXml,
    styleXml: buildChartExStyleXml(slot),
    colorsXml: buildChartExColorStyleXml(),
    styleName: `style${id}.xml`,
    colorsName: `colors${id}.xml`,
    workbook,
    workbookName,
    contentType: CHARTEX_CONTENT_TYPE,
    styleContentType: CHARTEX_STYLE_CONTENT_TYPE,
    colorStyleContentType: CHARTEX_COLOR_STYLE_CONTENT_TYPE,
  };
}

/** mc:AlternateContent frame; modern PowerPoint renders cx:chart, older clients show an inert transparent fallback. */
export function chartExFrameXml(node: SceneChartExNode, opts: { shapeId: number; relId: string; fallbackRelId: string; name?: string }): string {
  if (!node || node.kind !== "chartex") throw new Error("chartExFrameXml expects SceneChartExNode");
  const frame = node.frame;
  if (!frame || !Number.isFinite(frame.x) || !Number.isFinite(frame.y) || !(frame.width > 0) || !(frame.height > 0)) throw new Error(`chartEx node ${node.id} has invalid frame`);
  const x = emuFromPx(frame.x);
  const y = emuFromPx(frame.y);
  const cx = Math.max(1, emuFromPx(frame.width));
  const cy = Math.max(1, emuFromPx(frame.height));
  const name = escAttr(opts.name ?? node.name ?? node.id);
  const xfrm = `<p:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></p:xfrm>`;
  const pictureXfrm = `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`;
  const choice =
    `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${opts.shapeId}" name="${name}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>` +
    `${xfrm}<a:graphic><a:graphicData uri="${CHARTEX_NS}"><cx:chart xmlns:cx="${CHARTEX_NS}" xmlns:r="${NS.r}" r:id="${escAttr(opts.relId)}"/></a:graphicData></a:graphic></p:graphicFrame>`;
  const fallback =
    `<p:pic><p:nvPicPr><p:cNvPr id="${opts.shapeId}" name="${name}"/><p:cNvPicPr><a:picLocks noGrp="1" noRot="1" noChangeAspect="1" noMove="1" noResize="1" noEditPoints="1" noAdjustHandles="1" noChangeShapeType="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="${escAttr(opts.fallbackRelId)}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr>${pictureXfrm}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
  return (
    `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:cx4="http://schemas.microsoft.com/office/drawing/2016/5/10/chartex">` +
    `<mc:Choice Requires="cx4">${choice}</mc:Choice><mc:Fallback>${fallback}</mc:Fallback></mc:AlternateContent>`
  );
}
