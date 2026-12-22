import type { ChartDataLabelPosition, ChartYAxisDef, ResolvedChartRole, ResolvedChartRoleStyle, ResolvedChartSeries, ResolvedChartSpec, ResolvedChartStyle, ResolvedChartSurface, ResolvedStroke } from "@faslide/ir";

import { centipointsFromPx } from "@faslide/contracts";
import { contrastRatio } from "@faslide/ir";

import { isChartDataLabelPositionAllowed, ooxmlChartDataLabelPosition, PIE_PALETTE_META, bubbleAreaSizes, extendedColumnLayout, type ChartWithPieMeta } from "@faslide/ir";

import { colLetter, esc, escAttr, NS, parseHexColor, solidFill, XML_DECL } from "../xml";
import { effectXml, fillXml, lineXml } from "../draw";

/**
 * DrawingML Chart 2006（c: / a: / r:）经典图表写出。
 * 元素顺序逐项对照 ECMA-376 dml-chart.xsd，并采用经 PowerPoint 实测的经典图表结构。
 */

const CAT_AXIS_ID = 1;
const VAL_AXIS_ID = 2;

function numText(value: number): string {
  if (Object.is(value, -0)) return "0";
  return String(value);
}

function cpFromPx(value: number): number {
  return centipointsFromPx(value);
}

/** a:rPr / a:defRPr inner fill and font families for one native chart text role. */
function charStyleXml(color: string, fontFamily: string): string {
  const family = escAttr(fontFamily);
  return `${solidFill(color)}<a:latin typeface="${family}"/><a:ea typeface="${family}"/><a:cs typeface="${family}"/>`;
}

function chartLineXml(stroke: ResolvedStroke | undefined, dasharray?: string): string {
  if (!stroke) return "<a:ln><a:noFill/></a:ln>";
  return lineXml(dasharray !== undefined ? { ...stroke, dasharray } : stroke);
}

function surfaceSpPr(surface: ResolvedChartSurface): string {
  if (!surface.fill && !surface.stroke && !surface.shadow) return "";
  return `<c:spPr>${fillXml(surface.fill ?? undefined)}${chartLineXml(surface.stroke ?? undefined)}${effectXml(surface.shadow ?? undefined)}</c:spPr>`;
}

function gridlinesXml(style: ResolvedChartStyle): string {
  if (!style.gridVisible) return "";
  const stroke: ResolvedStroke = { color: style.gridColor, width: style.gridWidth, dash: "solid" };
  return `<c:majorGridlines><c:spPr>${chartLineXml(stroke, style.gridDasharray)}</c:spPr></c:majorGridlines>`;
}

function markerXml(style: ResolvedChartStyle, color: string): string {
  if (style.series.markerSymbol === "none") return '<c:marker><c:symbol val="none"/></c:marker>';
  return `<c:marker><c:symbol val="${style.series.markerSymbol}"/><c:size val="${Math.max(2, Math.round(style.series.markerSize))}"/><c:spPr>${solidFill(color)}<a:ln w="9525" cap="flat">${solidFill("#FFFFFF")}</a:ln></c:spPr></c:marker>`;
}

/** c:txPr：图表内非 rich 文本（图例、坐标轴刻度、数据标签、chartSpace 默认）的字体/字号/颜色。 */
function decorationAttributes(role: ResolvedChartRoleStyle | undefined): string {
  if (!role) return "";
  return `${role.fontWeight >= 600 ? ' b="1"' : ' b="0"'}${role.italic ? ' i="1"' : ' i="0"'} u="${role.underline ? "sng" : "none"}" strike="${role.strike ? "sngStrike" : "noStrike"}"${role.tracking !== 0 ? ` spc="${Math.round(role.tracking * 75)}"` : ""}`;
}

function txPrXml(style: ResolvedChartStyle, sizePx: number, color: string, roleName: ResolvedChartRole): string {
  const sz = cpFromPx(sizePx);
  const role = style.roles[roleName];
  const fontFamily = role?.fontFamily ?? style.fontFamily;
  return (
    `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr>` +
    `<a:defRPr sz="${sz}"${decorationAttributes(role)}>${charStyleXml(color, fontFamily)}</a:defRPr>` +
    `</a:pPr></a:p></c:txPr>`
  );
}

/** c:title 的 rich 文本（图表标题与坐标轴标题共用）。 */
function richTitleXml(text: string, sizePx: number, color: string, fontFamily: string, lang: string, role?: ResolvedChartRoleStyle): string {
  const sz = cpFromPx(sizePx);
  return (
    `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/>` +
    `<a:p><a:pPr/><a:r><a:rPr lang="${escAttr(lang)}" sz="${sz}"${decorationAttributes(role)}>${charStyleXml(color, fontFamily)}</a:rPr>` +
    `<a:t>${esc(text)}</a:t></a:r></a:p>` +
    `</c:rich></c:tx><c:layout/><c:overlay val="0"/></c:title>`
  );
}

/** yAxis.numberFormat → OOXML formatCode；未指定或 number 用 General。 */
function valueFormatOf(yAxis: ChartYAxisDef | undefined): string {
  switch (yAxis?.numberFormat) {
    case "integer":
      return "0";
    case "percent":
      return "0%";
    case "number":
    default:
      return "General";
  }
}

/** Deterministic value-label formatter for custom rich-text labels such as waterfall deltas. */
function formatDataLabel(value: number, format: ChartYAxisDef["numberFormat"]): string {
  if (format === "percent") return `${Number((value * 100).toFixed(1))}%`;
  if (format === "integer") return String(Math.round(value));
  return String(Number(value.toFixed(2)));
}

/* ------------------------------ 缓存的公式引用 ------------------------------ */

/** 系列名：Sheet1!$<col>$1 + strRef/strCache（单个点）。 */
function seriesNameXml(series: ResolvedChartSeries, columnIndex: number): string {
  return seriesNameRefXml(series.name, columnIndex);
}

/** 指定列标题单元格 + strRef/strCache（散点/气泡/股价图引用各自通道列的表头）。 */
function seriesNameRefXml(name: string, columnIndex: number): string {
  const col = colLetter(columnIndex);
  return (
    `<c:tx><c:strRef><c:f>Sheet1!$${col}$1</c:f>` +
    `<c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${esc(name)}</c:v></c:pt></c:strCache>` +
    `</c:strRef></c:tx>`
  );
}

/** 分类：Sheet1!$A$2:$A$<n+1> + strRef/strCache。 */
function categoriesXml(categories: readonly string[]): string {
  const lastRow = categories.length + 1;
  const points = categories
    .map((value, index) => `<c:pt idx="${index}"><c:v>${esc(value)}</c:v></c:pt>`)
    .join("");
  return (
    `<c:cat><c:strRef><c:f>Sheet1!$A$2:$A$${lastRow}</c:f>` +
    `<c:strCache><c:ptCount val="${categories.length}"/>${points}</c:strCache></c:strRef></c:cat>`
  );
}

/** 数值：Sheet1!$<col>$2:$<col>$<n+1> + numRef/numCache（formatCode=General）。 */
function valuesXml(values: readonly number[], columnIndex: number): string {
  return `<c:val>${numberRefXml(values, columnIndex)}</c:val>`;
}

/** 数值通道引用（不含 c:val 包装，供 xVal/yVal/bubbleSize/val 共用）。 */
function numberRefXml(values: readonly number[], columnIndex: number, formatCode = "General"): string {
  const col = colLetter(columnIndex);
  const lastRow = values.length + 1;
  const points = values.map((value, index) => `<c:pt idx="${index}"><c:v>${numText(value)}</c:v></c:pt>`).join("");
  return (
    `<c:numRef><c:f>Sheet1!$${col}$2:$${col}$${lastRow}</c:f>` +
    `<c:numCache><c:formatCode>${escAttr(formatCode)}</c:formatCode><c:ptCount val="${values.length}"/>${points}</c:numCache></c:numRef>`
  );
}

/* --------------------------------- 数据标签 -------------------------------- */

/**
 * c:dLbls：显示数值。元素顺序 numFmt → spPr → txPr → dLblPos? → show*。
 * 位置按图表类型校验；非法组合回退到该图表的安全默认位置。
 */
function dataLabelsXml(
  chart: ResolvedChartSpec,
  formatCode: string,
  fallbackPosition?: ChartDataLabelPosition,
  labelType: ResolvedChartSpec["type"] = chart.type,
): string {
  const style = chart.style;
  const labels = style.dataLabels;
  const effectiveFormat = labels.numberFormat ? valueFormatOf({ numberFormat: labels.numberFormat }) : formatCode;
  const requestedPosition = labels.position ?? fallbackPosition;
  let position: ChartDataLabelPosition | undefined;
  if (requestedPosition && isChartDataLabelPositionAllowed({ type: labelType, series: chart.series }, requestedPosition)) {
    position = requestedPosition;
  } else if (fallbackPosition && isChartDataLabelPositionAllowed({ type: labelType, series: chart.series }, fallbackPosition)) {
    position = fallbackPosition;
  }
  const kids: string[] = [
    `<c:numFmt formatCode="${escAttr(effectiveFormat)}" sourceLinked="0"/>`,
    `<c:spPr><a:noFill/></c:spPr>`,
    txPrXml(style, style.labelSize, style.labelColor, "label"),
  ];
  if (position) kids.push(`<c:dLblPos val="${ooxmlChartDataLabelPosition(position)}"/>`);
  kids.push(
    `<c:showLegendKey val="0"/>`,
    `<c:showVal val="${labels.showValue ? 1 : 0}"/>`,
    `<c:showCatName val="${labels.showCategoryName ? 1 : 0}"/>`,
    `<c:showSerName val="${labels.showSeriesName ? 1 : 0}"/>`,
    `<c:showPercent val="${labels.showPercent ? 1 : 0}"/>`,
    `<c:showBubbleSize val="${labels.showBubbleSize ? 1 : 0}"/>`,
  );
  return `<c:dLbls>${kids.join("")}</c:dLbls>`;
}

/** 自定义逐点标签（瀑布图需要带符号增量，不能用可见柱高）。 */
function customLabelXml(index: number, text: string, style: ResolvedChartStyle, lang: string, color: string): string {
  const sz = cpFromPx(style.labelSize);
  return (
    `<c:dLbl><c:idx val="${index}"/><c:tx><c:rich><a:bodyPr/><a:lstStyle/>` +
    `<a:p><a:pPr/><a:r><a:rPr lang="${escAttr(lang)}" sz="${sz}"${decorationAttributes(style.roles.label)}>${charStyleXml(color, style.labelFontFamily)}</a:rPr>` +
    `<a:t>${esc(text)}</a:t></a:r></a:p></c:rich></c:tx>` +
    `<c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/>` +
    `<c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbl>`
  );
}

function customPointLabelsXml(
  style: ResolvedChartStyle,
  formatCode: string,
  texts: readonly string[],
  colors: readonly string[],
  lang: string,
): string {
  return (
    `<c:dLbls>` +
    texts.map((text, index) => customLabelXml(index, text, style, lang, colors[index] ?? style.labelColor)).join("") +
    `<c:numFmt formatCode="${escAttr(formatCode)}" sourceLinked="0"/><c:spPr><a:noFill/></c:spPr>` +
    txPrXml(style, style.labelSize, style.labelColor, "label") +
    `<c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/>` +
    `<c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`
  );
}

/* --------------------------------- 系列片段 -------------------------------- */

function barSeriesXml(
  chart: ResolvedChartSpec,
  series: ResolvedChartSeries,
  index: number,
  formatCode: string,
  labelType: "column" | "bar" = chart.type === "bar" ? "bar" : "column",
): string {
  const fill = chart.style.series.fill ?? { kind: "solid" as const, color: series.color };
  const kids: string[] = [
    `<c:idx val="${index}"/>`,
    `<c:order val="${index}"/>`,
    seriesNameXml(series, index + 1),
    `<c:spPr>${fillXml(fill)}${chart.style.series.stroke ? chartLineXml(chart.style.series.stroke) : ""}</c:spPr>`,
  ];
  if (chart.showDataLabels) kids.push(dataLabelsXml(chart, formatCode, undefined, labelType));
  kids.push(categoriesXml(chart.categories), valuesXml(series.values, index + 1));
  return `<c:ser>${kids.join("")}</c:ser>`;
}

function lineSeriesXml(
  chart: ResolvedChartSpec,
  series: ResolvedChartSeries,
  index: number,
  formatCode: string,
  labelPosition?: "t",
): string {
  const stroke = chart.style.series.stroke ?? { color: series.color, width: chart.style.series.lineWidth, dash: "solid" as const };
  const kids: string[] = [
    `<c:idx val="${index}"/>`,
    `<c:order val="${index}"/>`,
    seriesNameXml(series, index + 1),
    `<c:spPr>${chartLineXml(stroke, chart.style.series.dasharray)}</c:spPr>`,
    markerXml(chart.style, series.color),
  ];
  if (chart.showDataLabels) kids.push(dataLabelsXml(chart, formatCode, labelPosition, "line"));
  kids.push(categoriesXml(chart.categories), valuesXml(series.values, index + 1), `<c:smooth val="0"/>`);
  return `<c:ser>${kids.join("")}</c:ser>`;
}

/**
 * 饼图逐点颜色：
 * - resolveChartSpec 产出的饼图带主题分类色板（非枚举元数据），逐扇区按 data.categorical 循环；
 * - 作者显式指定 series[0].color 时整张饼图使用该覆盖色（显式覆盖优先于自动分类色）；
 * - 手工构造/深拷贝丢失元数据时，从 series[0].color 派生确定性色阶，首点严格等于 series[0].color。
 */
function piePointColors(chart: ResolvedChartSpec, count: number): string[] {
  if (count <= 0) return [];
  const base = parseHexColor(chart.series[0]!.color);
  if (Array.isArray(chart.sliceColors) && chart.sliceColors.length > 0) {
    return Array.from({ length: count }, (_, index) => chart.sliceColors![index % chart.sliceColors!.length]!);
  }
  const meta = (chart as ChartWithPieMeta)[PIE_PALETTE_META];
  if (meta) {
    if (meta.explicit) return Array.from({ length: count }, () => chart.series[0]!.color);
    if (meta.palette.length > 0) {
      return Array.from({ length: count }, (_, index) => meta.palette[index % meta.palette.length]!);
    }
  }
  const baseValue = Number.parseInt(base.rgb, 16);
  const r0 = (baseValue >> 16) & 0xff;
  const g0 = (baseValue >> 8) & 0xff;
  const b0 = baseValue & 0xff;
  // 明暗交替的确定色阶；首点保持原系列色。
  const steps = [0, 0.2, -0.16, 0.4, -0.32, 0.6, -0.48, 0.78, -0.64];
  const mix = (channel: number, t: number): number => {
    const target = t >= 0 ? 255 : 0;
    return Math.round(channel + (target - channel) * Math.abs(t));
  };
  const toHex = (value: number): string => value.toString(16).padStart(2, "0");
  return Array.from({ length: count }, (_, index) => {
    const t = steps[index % steps.length]!;
    if (t === 0) return `#${base.rgb.toLowerCase()}`;
    return `#${toHex(mix(r0, t))}${toHex(mix(g0, t))}${toHex(mix(b0, t))}`;
  });
}

function pieSeriesXml(chart: ResolvedChartSpec, formatCode: string): string {
  const series = chart.series[0]!;
  const kids: string[] = [
    `<c:idx val="0"/>`,
    `<c:order val="0"/>`,
    seriesNameXml(series, 1),
    `<c:spPr>${solidFill(series.color)}</c:spPr>`,
  ];
  const pointColors = piePointColors(chart, series.values.length);
  for (let index = 0; index < pointColors.length; index++) {
    kids.push(
      `<c:dPt><c:idx val="${index}"/><c:bubble3D val="0"/><c:spPr>${solidFill(pointColors[index]!)}</c:spPr></c:dPt>`,
    );
  }
  if (chart.showDataLabels) kids.push(dataLabelsXml(chart, formatCode, chart.type === "doughnut" ? undefined : "outEnd", chart.type));
  kids.push(categoriesXml(chart.categories), valuesXml(series.values, 1));
  return `<c:ser>${kids.join("")}</c:ser>`;
}

/* ---------------------------------- 坐标轴 --------------------------------- */

function valueAxisTitleXml(text: string, style: ResolvedChartStyle, lang: string): string {
  return richTitleXml(text, style.axisSize, style.axisColor, style.axisFontFamily, lang, style.roles.axis);
}

function tickMarkXml(ticks: "none" | "outside" | "inside"): string {
  return ticks === "outside" ? "out" : ticks === "inside" ? "in" : "none";
}

/**
 * 类别轴（catAx）。EG_AxShared 顺序：
 * axId → scaling → delete → axPos → majorGridlines? → minorGridlines? → title? → numFmt?
 * → majorTickMark? → minorTickMark? → tickLblPos? → spPr? → txPr? → crossAx → crosses
 * 之后才是 catAx 专属 auto → lblAlgn → lblOffset → noMultiLvlLbl。
 */
function categoryAxisXml(style: ResolvedChartStyle, position: "b" | "l"): string {
  const axis = style.axes.category;
  const kids: string[] = [
    `<c:axId val="${CAT_AXIS_ID}"/>`,
    `<c:scaling><c:orientation val="minMax"/></c:scaling>`,
    `<c:delete val="${axis.visible ? 0 : 1}"/>`,
    `<c:axPos val="${position}"/>`,
    `<c:numFmt formatCode="General" sourceLinked="0"/>`,
    `<c:majorTickMark val="${tickMarkXml(axis.ticks)}"/>`,
    `<c:minorTickMark val="${tickMarkXml(axis.ticks)}"/>`,
    `<c:tickLblPos val="${axis.visible ? "nextTo" : "none"}"/>`,
    `<c:spPr>${chartLineXml(axis.line ?? undefined)}</c:spPr>`,
    txPrXml(style, style.axisSize, style.axisColor, "axis"),
    `<c:crossAx val="${VAL_AXIS_ID}"/>`,
    `<c:crosses val="autoZero"/>`,
    `<c:auto val="1"/>`,
    `<c:lblAlgn val="ctr"/>`,
    `<c:lblOffset val="100"/>`,
    `<c:noMultiLvlLbl val="0"/>`,
  ];
  return `<c:catAx>${kids.join("")}</c:catAx>`;
}

/**
 * 值轴（valAx）：主网格线在 title 之前（EG_AxShared），crossBetween 在 crosses 之后。
 * scaling 子序：logBase? → orientation → max → min。
 */
function valueAxisXml(chart: ResolvedChartSpec, position: "l" | "b", formatCode: string, lang: string): string {
  const style = chart.style;
  const yAxis = chart.yAxis;
  const axis = style.axes.value;
  const scaling: string[] = [`<c:orientation val="minMax"/>`];
  if (yAxis?.max !== undefined && Number.isFinite(yAxis.max)) scaling.push(`<c:max val="${numText(yAxis.max)}"/>`);
  if (yAxis?.min !== undefined && Number.isFinite(yAxis.min)) scaling.push(`<c:min val="${numText(yAxis.min)}"/>`);

  const kids: string[] = [
    `<c:axId val="${VAL_AXIS_ID}"/>`,
    `<c:scaling>${scaling.join("")}</c:scaling>`,
    `<c:delete val="${axis.visible ? 0 : 1}"/>`,
    `<c:axPos val="${position}"/>`,
    gridlinesXml(style),
  ];
  if (typeof yAxis?.title === "string" && yAxis.title.length > 0) {
    kids.push(valueAxisTitleXml(yAxis.title, style, lang));
  }
  kids.push(
    `<c:numFmt formatCode="${escAttr(formatCode)}" sourceLinked="0"/>`,
    `<c:majorTickMark val="${tickMarkXml(axis.ticks)}"/>`,
    `<c:minorTickMark val="${tickMarkXml(axis.ticks)}"/>`,
    `<c:tickLblPos val="${axis.visible ? "nextTo" : "none"}"/>`,
    `<c:spPr>${chartLineXml(axis.line ?? undefined)}</c:spPr>`,
    txPrXml(style, style.axisSize, style.axisColor, "axis"),
    `<c:crossAx val="${CAT_AXIS_ID}"/>`,
    `<c:crosses val="autoZero"/>`,
    `<c:crossBetween val="between"/>`,
  );
  return `<c:valAx>${kids.join("")}</c:valAx>`;
}

/** 散点/气泡图的数值 X 轴（id=1，axPos=b，与数值 Y 轴 id=2 配对）。 */
function xValueAxisXml(style: ResolvedChartStyle): string {
  const axis = style.axes.category;
  const kids: string[] = [
    `<c:axId val="${CAT_AXIS_ID}"/>`,
    `<c:scaling><c:orientation val="minMax"/></c:scaling>`,
    `<c:delete val="${axis.visible ? 0 : 1}"/>`,
    `<c:axPos val="b"/>`,
    gridlinesXml(style),
    `<c:numFmt formatCode="General" sourceLinked="0"/>`,
    `<c:majorTickMark val="${tickMarkXml(axis.ticks)}"/>`,
    `<c:minorTickMark val="${tickMarkXml(axis.ticks)}"/>`,
    `<c:tickLblPos val="${axis.visible ? "nextTo" : "none"}"/>`,
    `<c:spPr>${chartLineXml(axis.line ?? undefined)}</c:spPr>`,
    txPrXml(style, style.axisSize, style.axisColor, "axis"),
    `<c:crossAx val="${VAL_AXIS_ID}"/>`,
    `<c:crosses val="autoZero"/>`,
    `<c:crossBetween val="between"/>`,
  ];
  return `<c:valAx>${kids.join("")}</c:valAx>`;
}

/* --------------------------------- 图表分组 -------------------------------- */

function barChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  const barDir = chart.type === "bar" ? "bar" : "col";
  const series = chart.series.map((item, index) => barSeriesXml(chart, item, index, formatCode)).join("");
  return (
    `<c:barChart><c:barDir val="${barDir}"/><c:grouping val="clustered"/><c:varyColors val="0"/>` +
    `${series}<c:gapWidth val="${Math.round(chart.style.series.gapWidth)}"/><c:overlap val="${Math.round(chart.style.series.overlap)}"/><c:axId val="${CAT_AXIS_ID}"/><c:axId val="${VAL_AXIS_ID}"/></c:barChart>`
  );
}

/** 瀑布图原生近似：透明基座系列 + 可见增量系列，stacked column。 */
function waterfallChartXml(chart: ResolvedChartSpec, formatCode: string, lang: string): string {
  const steps = chart.waterfall;
  if (!steps || steps.length !== chart.categories.length) {
    throw new Error("[charts] waterfall 缺少派生步骤数据，无法写出 ChartML");
  }
  const series = chart.series[0]!;
  const baseKids: string[] = [
    `<c:idx val="0"/>`,
    `<c:order val="0"/>`,
    seriesNameRefXml("Base", 1),
    `<c:spPr><a:noFill/></c:spPr>`,
    categoriesXml(chart.categories),
    `<c:val>${numberRefXml(steps.map((step) => step.base), 1)}</c:val>`,
  ];
  const visibleKids: string[] = [
    `<c:idx val="1"/>`,
    `<c:order val="1"/>`,
    seriesNameRefXml(series.name, 2),
    `<c:spPr><a:noFill/></c:spPr>`,
  ];
  steps.forEach((step, index) => {
    visibleKids.push(
      `<c:dPt><c:idx val="${index}"/><c:invertIfNegative val="0"/><c:spPr>${solidFill(step.color)}</c:spPr></c:dPt>`,
    );
  });
  if (chart.showDataLabels) {
    const texts = steps.map((step) => {
      // These are literal rich-text labels: c:numFmt does not transform their characters.
      const text = formatDataLabel(step.delta, chart.yAxis?.numberFormat);
      return step.delta > 0 ? `+${text}` : text;
    });
    const labelColors = steps.map((step) =>
      contrastRatio("#FFFFFF", step.color) >= contrastRatio(chart.style.labelColor, step.color)
        ? "#FFFFFF"
        : chart.style.labelColor,
    );
    visibleKids.push(customPointLabelsXml(chart.style, formatCode, texts, labelColors, lang));
  }
  visibleKids.push(categoriesXml(chart.categories), `<c:val>${numberRefXml(steps.map((step) => step.height), 3)}</c:val>`);
  return (
    `<c:barChart><c:barDir val="col"/><c:grouping val="stacked"/><c:varyColors val="0"/>` +
    `<c:ser>${baseKids.join("")}</c:ser><c:ser>${visibleKids.join("")}</c:ser>` +
    `<c:gapWidth val="55"/><c:overlap val="100"/>` +
    `<c:axId val="${CAT_AXIS_ID}"/><c:axId val="${VAL_AXIS_ID}"/></c:barChart>`
  );
}

/** combo：按 mark 拆成共享同一对坐标轴的多个 chart group（column/line/area）。 */
function comboChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  const marks: Array<"column" | "line" | "area"> = ["column", "line", "area"];
  const groups: string[] = [];
  for (const mark of marks) {
    const indices: number[] = [];
    chart.series.forEach((series, index) => {
      const seriesMark = series.markType ?? (index === 0 ? "column" : "line");
      if (seriesMark === mark) indices.push(index);
    });
    if (indices.length === 0) continue;
    if (mark === "column") {
      const seriesXml = indices.map((index) => barSeriesXml(chart, chart.series[index]!, index, formatCode)).join("");
      groups.push(
        `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>` +
          `${seriesXml}<c:axId val="${CAT_AXIS_ID}"/><c:axId val="${VAL_AXIS_ID}"/></c:barChart>`,
      );
    } else if (mark === "line") {
      const seriesXml = indices.map((index) => lineSeriesXml(chart, chart.series[index]!, index, formatCode, "t")).join("");
      groups.push(
        `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>` +
          `${seriesXml}<c:axId val="${CAT_AXIS_ID}"/><c:axId val="${VAL_AXIS_ID}"/></c:lineChart>`,
      );
    } else {
      const seriesXml = indices.map((index) => areaSeriesXml(chart, chart.series[index]!, index, formatCode)).join("");
      groups.push(
        `<c:areaChart><c:grouping val="standard"/><c:varyColors val="0"/>` +
          `${seriesXml}<c:axId val="${CAT_AXIS_ID}"/><c:axId val="${VAL_AXIS_ID}"/></c:areaChart>`,
      );
    }
  }
  return groups.join("");
}

function lineChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  const series = chart.series.map((item, index) => lineSeriesXml(chart, item, index, formatCode)).join("");
  return (
    `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>` +
    `${series}<c:axId val="${CAT_AXIS_ID}"/><c:axId val="${VAL_AXIS_ID}"/></c:lineChart>`
  );
}

function areaSeriesXml(chart: ResolvedChartSpec, series: ResolvedChartSeries, index: number, formatCode: string): string {
  const fill = chart.style.series.fill ?? { kind: "solid" as const, color: `${series.color}38` };
  const stroke = chart.style.series.stroke ?? { color: series.color, width: chart.style.series.lineWidth, dash: "solid" as const };
  const kids: string[] = [
    `<c:idx val="${index}"/>`,
    `<c:order val="${index}"/>`,
    seriesNameXml(series, index + 1),
    `<c:spPr>${fillXml(fill)}${chartLineXml(stroke, chart.style.series.dasharray)}</c:spPr>`,
  ];
  if (chart.showDataLabels) kids.push(dataLabelsXml(chart, formatCode, undefined, "area"));
  kids.push(categoriesXml(chart.categories), valuesXml(series.values, index + 1));
  return `<c:ser>${kids.join("")}</c:ser>`;
}

function scatterSeriesXml(
  chart: ResolvedChartSpec,
  series: ResolvedChartSeries,
  index: number,
  formatCode: string,
  xColumn: number,
  yColumn: number,
): string {
  const kids: string[] = [
    `<c:idx val="${index}"/>`,
    `<c:order val="${index}"/>`,
    seriesNameRefXml(series.name, yColumn),
    // 纯散点仅保留标记：scatterStyle=lineMarker 时用系列级 noFill 线关闭连线。
    `<c:spPr>${solidFill(series.color)}<a:ln><a:noFill/></a:ln></c:spPr>`,
    markerXml(chart.style, series.color),
  ];
  if (chart.showDataLabels) kids.push(dataLabelsXml(chart, formatCode, undefined, "scatter"));
  kids.push(
    `<c:xVal>${numberRefXml(series.xValues ?? [], xColumn)}</c:xVal>`,
    `<c:yVal>${numberRefXml(series.values, yColumn)}</c:yVal>`,
  );
  return `<c:ser>${kids.join("")}</c:ser>`;
}

function bubbleSeriesXml(
  chart: ResolvedChartSpec,
  series: ResolvedChartSeries,
  index: number,
  formatCode: string,
  xColumn: number,
  yColumn: number,
  sizeColumn: number,
  areaSizes: readonly number[],
): string {
  const kids: string[] = [
    `<c:idx val="${index}"/>`,
    `<c:order val="${index}"/>`,
    seriesNameRefXml(series.name, yColumn),
    `<c:spPr>${solidFill(series.color)}</c:spPr>`,
  ];
  if (chart.showDataLabels) kids.push(dataLabelsXml(chart, formatCode, undefined, "bubble"));
  kids.push(
    `<c:xVal>${numberRefXml(series.xValues ?? [], xColumn)}</c:xVal>`,
    `<c:yVal>${numberRefXml(series.values, yColumn)}</c:yVal>`,
    `<c:bubbleSize>${numberRefXml(areaSizes, sizeColumn)}</c:bubbleSize>`,
    `<c:bubble3D val="0"/>`,
  );
  return `<c:ser>${kids.join("")}</c:ser>`;
}

function scatterChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  const layout = extendedColumnLayout(chart)!;
  const series = chart.series
    .map((item, index) => scatterSeriesXml(chart, item, index, formatCode, layout[index]!.x!, layout[index]!.y!))
    .join("");
  return (
    `<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>` +
    `${series}<c:axId val="1"/><c:axId val="2"/></c:scatterChart>`
  );
}

function bubbleChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  const layout = extendedColumnLayout(chart)!;
  const areas = bubbleAreaSizes(chart.series.map((series) => series.sizeValues));
  const series = chart.series
    .map((item, index) =>
      bubbleSeriesXml(
        chart,
        item,
        index,
        formatCode,
        layout[index]!.x!,
        layout[index]!.y!,
        layout[index]!.size!,
        areas[index] ?? [],
      ),
    )
    .join("");
  return (
    `<c:bubbleChart><c:varyColors val="0"/>${series}` +
    `<c:bubbleScale val="100"/><c:sizeRepresents val="area"/><c:axId val="1"/><c:axId val="2"/></c:bubbleChart>`
  );
}

function radarSeriesXml(chart: ResolvedChartSpec, series: ResolvedChartSeries, index: number, formatCode: string): string {
  const radarStyle = chart.radarStyle ?? "marker";
  const line = chartLineXml(chart.style.series.stroke ?? { color: series.color, width: chart.style.series.lineWidth, dash: "solid" }, chart.style.series.dasharray);
  const spPr = radarStyle === "filled" ? `${solidFill(`${series.color}38`)}${line}` : `<a:noFill/>${line}`;
  const kids: string[] = [
    `<c:idx val="${index}"/>`,
    `<c:order val="${index}"/>`,
    seriesNameXml(series, index + 1),
    `<c:spPr>${spPr}</c:spPr>`,
  ];
  if (radarStyle !== "standard") kids.push(markerXml(chart.style, series.color));
  if (chart.showDataLabels) kids.push(dataLabelsXml(chart, formatCode, undefined, "radar"));
  kids.push(categoriesXml(chart.categories), valuesXml(series.values, index + 1));
  return `<c:ser>${kids.join("")}</c:ser>`;
}

function radarChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  const radarStyle = chart.radarStyle ?? "marker";
  const series = chart.series.map((item, index) => radarSeriesXml(chart, item, index, formatCode)).join("");
  return (
    `<c:radarChart><c:radarStyle val="${radarStyle}"/><c:varyColors val="0"/>` +
    `${series}<c:axId val="1"/><c:axId val="2"/></c:radarChart>`
  );
}

/** 单条股价通道 c:ser（stockChart 将 OHLC/HLC 展开为 3/4 条折线通道，实际由 hiLowLines/upDownBars 绘制）。 */
function stockChannelSeriesXml(
  chart: ResolvedChartSpec,
  name: string,
  values: readonly number[],
  valueColumn: number,
  idx: number,
  formatCode: string,
): string {
  const kids: string[] = [
    `<c:idx val="${idx}"/>`,
    `<c:order val="${idx}"/>`,
    seriesNameRefXml(name, valueColumn),
    `<c:spPr><a:ln w="38100" cap="rnd"><a:noFill/><a:round/></a:ln></c:spPr>`,
    `<c:marker><c:symbol val="none"/></c:marker>`,
  ];
  if (chart.showDataLabels) kids.push(dataLabelsXml(chart, formatCode, undefined, "line"));
  kids.push(categoriesXml(chart.categories), `<c:val>${numberRefXml(values, valueColumn)}</c:val>`, `<c:smooth val="0"/>`);
  return `<c:ser>${kids.join("")}</c:ser>`;
}

function upDownBarsXml(): string {
  const border = `<a:ln w="12700" cap="flat" cmpd="sng" algn="ctr">${solidFill("#666666")}</a:ln>`;
  return (
    `<c:upDownBars><c:gapWidth val="150"/>` +
    `<c:upBars><c:spPr>${solidFill("#FFFFFF")}${border}</c:spPr></c:upBars>` +
    `<c:downBars><c:spPr>${solidFill("#404040")}${border}</c:spPr></c:downBars>` +
    `</c:upDownBars>`
  );
}

function stockChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  const layout = extendedColumnLayout(chart)!;
  const prefix = chart.series.length > 1;
  const label = (seriesName: string, channel: string) => (prefix ? `${seriesName} ${channel}` : channel);
  const parts: string[] = [];
  let nextIdx = 0;
  chart.series.forEach((series, index) => {
    const columns = layout[index]!;
    if (columns.open !== undefined) {
      parts.push(
        stockChannelSeriesXml(chart, label(series.name, "Open"), series.openValues ?? [], columns.open, nextIdx++, formatCode),
      );
    }
    parts.push(stockChannelSeriesXml(chart, label(series.name, "High"), series.highValues ?? [], columns.high!, nextIdx++, formatCode));
    parts.push(stockChannelSeriesXml(chart, label(series.name, "Low"), series.lowValues ?? [], columns.low!, nextIdx++, formatCode));
    parts.push(stockChannelSeriesXml(chart, label(series.name, "Close"), series.values, columns.close!, nextIdx++, formatCode));
  });
  const hasOpen = chart.series.some((series) => series.openValues !== undefined);
  return (
    `<c:stockChart>${parts.join("")}` +
    `<c:hiLowLines><c:spPr><a:ln w="9525" cap="flat" cmpd="sng" algn="ctr">${solidFill("#808080")}</a:ln></c:spPr></c:hiLowLines>` +
    `${hasOpen ? upDownBarsXml() : ""}<c:axId val="1"/><c:axId val="2"/></c:stockChart>`
  );
}

function areaChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  const series = chart.series.map((item, index) => areaSeriesXml(chart, item, index, formatCode)).join("");
  return (
    `<c:areaChart><c:grouping val="standard"/><c:varyColors val="0"/>` +
    `${series}<c:axId val="${CAT_AXIS_ID}"/><c:axId val="${VAL_AXIS_ID}"/></c:areaChart>`
  );
}

function pieChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  return `<c:pieChart><c:varyColors val="1"/>${pieSeriesXml(chart, formatCode)}</c:pieChart>`;
}

function doughnutChartXml(chart: ResolvedChartSpec, formatCode: string): string {
  return `<c:doughnutChart><c:varyColors val="1"/>${pieSeriesXml(chart, formatCode)}<c:firstSliceAng val="0"/><c:holeSize val="50"/></c:doughnutChart>`;
}

/* --------------------------------- 公共入口 -------------------------------- */

/** 生成完整 ChartML 文档（ppt/charts/chartN.xml）。调用方保证 chart 为合法 ResolvedChartSpec。 */
export function buildChartXml(chart: ResolvedChartSpec, language: string): string {
  const nativeTypes: ReadonlyArray<ResolvedChartSpec["type"]> = [
    "column",
    "bar",
    "line",
    "area",
    "pie",
    "doughnut",
    "scatter",
    "bubble",
    "radar",
    "candlestick",
    "waterfall",
    "combo",
  ];
  if (!chart || typeof chart !== "object" || !nativeTypes.includes(chart.type)) {
    throw new Error(`[charts] buildChartParts 收到不支持的图表类型：${String((chart as { type?: unknown })?.type)}`);
  }
  const isXY = chart.type === "scatter" || chart.type === "bubble";
  if (!isXY && (!Array.isArray(chart.categories) || chart.categories.length === 0)) {
    throw new Error("[charts] buildChartParts 需要非空 categories");
  }
  if (!Array.isArray(chart.series) || chart.series.length === 0) {
    throw new Error("[charts] buildChartParts 至少需要 1 个系列");
  }
  if ((chart.type === "pie" || chart.type === "doughnut") && chart.series.length !== 1) {
    throw new Error(`[charts] 饼图仅允许单系列，收到 ${chart.series.length} 个系列`);
  }
  const checkNumericChannel = (
    values: readonly number[] | undefined,
    label: string,
    expectedLength: number,
    allowNegative = true,
  ): readonly number[] => {
    if (!Array.isArray(values) || values.length !== expectedLength) {
      throw new Error(`[charts] ${label} 必须是长度 ${expectedLength} 的数值数组`);
    }
    if (!values.every((value) => typeof value === "number" && Number.isFinite(value) && (allowNegative || value >= 0))) {
      throw new Error(`[charts] ${label} 含非法数值`);
    }
    return values;
  };
  for (let i = 0; i < chart.series.length; i++) {
    const series = chart.series[i]!;
    const expectedLength = isXY ? series.xValues?.length ?? 0 : chart.categories.length;
    if (!Array.isArray(series.values) || series.values.length !== expectedLength) {
      throw new Error(`[charts] 系列 ${i} 的数值长度与 ${isXY ? "xValues" : "categories"} 不一致`);
    }
    if (!series.values.every((value) => typeof value === "number" && Number.isFinite(value))) {
      throw new Error(`[charts] 系列 ${i} 含非有限数值，无法写出 ChartML`);
    }
    if (chart.type === "scatter" || chart.type === "bubble") {
      checkNumericChannel(series.xValues, `系列 ${i} 的 xValues`, expectedLength);
      if (chart.type === "bubble") {
        checkNumericChannel(series.sizeValues, `系列 ${i} 的 sizeValues`, expectedLength, false);
      }
    }
    if (chart.type === "candlestick") {
      checkNumericChannel(series.highValues, `系列 ${i} 的 highValues`, chart.categories.length);
      checkNumericChannel(series.lowValues, `系列 ${i} 的 lowValues`, chart.categories.length);
      if (series.openValues !== undefined) {
        checkNumericChannel(series.openValues, `系列 ${i} 的 openValues`, chart.categories.length);
      }
    }
  }
  if (chart.type === "candlestick") {
    const modes = new Set(chart.series.map((series) => series.openValues !== undefined));
    if (modes.size > 1) throw new Error("[charts] candlestick 所有系列必须同为 OHLC 或同为 HLC");
  }
  if (chart.type === "waterfall") {
    if (chart.series.length !== 1) throw new Error(`[charts] waterfall 仅允许单系列，收到 ${chart.series.length} 个系列`);
    if (!Array.isArray(chart.waterfall) || chart.waterfall.length !== chart.categories.length) {
      throw new Error("[charts] waterfall 缺少与 categories 等长的派生步骤");
    }
  }
  if (chart.type === "combo") {
    for (let i = 0; i < chart.series.length; i++) {
      const mark = chart.series[i]!.markType ?? (i === 0 ? "column" : "line");
      if (mark !== "column" && mark !== "line" && mark !== "area") {
        throw new Error(`[charts] combo 系列 ${i} 的 mark 非法：${String(mark)}`);
      }
    }
  }

  const lang = language;
  const style = chart.style;
  const formatCode = valueFormatOf(chart.yAxis);
  const isPie = chart.type === "pie" || chart.type === "doughnut";

  let groupXml: string;
  if (chart.type === "pie") groupXml = pieChartXml(chart, formatCode);
  else if (chart.type === "doughnut") groupXml = doughnutChartXml(chart, formatCode);
  else if (chart.type === "line") groupXml = lineChartXml(chart, formatCode);
  else if (chart.type === "area") groupXml = areaChartXml(chart, formatCode);
  else if (chart.type === "scatter") groupXml = scatterChartXml(chart, formatCode);
  else if (chart.type === "bubble") groupXml = bubbleChartXml(chart, formatCode);
  else if (chart.type === "radar") groupXml = radarChartXml(chart, formatCode);
  else if (chart.type === "candlestick") groupXml = stockChartXml(chart, formatCode);
  else if (chart.type === "waterfall") groupXml = waterfallChartXml(chart, formatCode, lang);
  else if (chart.type === "combo") groupXml = comboChartXml(chart, formatCode);
  else groupXml = barChartXml(chart, formatCode);

  let axesXml = "";
  if (!isPie) {
    const horizontal = chart.type === "bar";
    if (chart.type === "scatter" || chart.type === "bubble") {
      // 先写底部数值 X 轴(id=1)，再写左侧数值 Y 轴(id=2)；与两个 c:axId 顺序对应。
      axesXml = xValueAxisXml(style) + valueAxisXml(chart, "l", formatCode, lang);
    } else {
      axesXml =
        categoryAxisXml(style, horizontal ? "l" : "b") +
        valueAxisXml(chart, horizontal ? "b" : "l", formatCode, lang);
    }
  }

  const hasTitle = typeof chart.title === "string" && chart.title.length > 0;
  const titleXml = hasTitle
    ? `${richTitleXml(chart.title!, style.titleSize, style.titleColor, style.titleFontFamily, lang, style.roles.title)}<c:autoTitleDeleted val="0"/>`
    : `<c:autoTitleDeleted val="1"/>`;

  let legendXml = "";
  if (chart.showLegend) {
    const legendPosition = chart.legendPosition === "top" ? "t" : chart.legendPosition === "right" ? "r" : "b";
    legendXml =
      `<c:legend><c:legendPos val="${legendPosition}"/>` +
      `${chart.type === "waterfall" ? `<c:legendEntry><c:idx val="0"/><c:delete val="1"/></c:legendEntry>` : ""}` +
      `<c:overlay val="0"/>` +
      `${txPrXml(style, style.legendSize, style.legendColor, "legend")}</c:legend>`;
  }
  const chartAreaSpPr = surfaceSpPr(style.chartArea);
  const plotAreaSpPr = surfaceSpPr(style.plotArea);

  return (
    XML_DECL +
    `<c:chartSpace xmlns:c="${NS.c}" xmlns:a="${NS.a}" xmlns:r="${NS.r}">` +
    `<c:date1904 val="0"/><c:lang val="${escAttr(lang)}"/><c:roundedCorners val="0"/>` +
    `<c:chart>` +
    titleXml +
    `<c:plotArea><c:layout/>${groupXml}${axesXml}${plotAreaSpPr}</c:plotArea>` +
    legendXml +
    `<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/>` +
    `</c:chart>${chartAreaSpPr}` +
    // chartSpace 级默认文本属性（位于 chart 之后、externalData 之前）；各文本节点仍带独立 txPr/rPr。
    txPrXml(style, style.labelSize, style.labelColor, "label") +
    `<c:externalData r:id="rId1"><c:autoUpdate val="0"/></c:externalData>` +
    `</c:chartSpace>`
  );
}

/** 供测试/内部复用：yAxis.numberFormat 映射结果。 */
export { valueFormatOf as chartValueFormat };
