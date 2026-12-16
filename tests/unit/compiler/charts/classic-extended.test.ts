import { afterEach, describe, expect, it } from "vitest";
import type { ChartSpecDef, ResolvedChartSpec } from "@faslide/core";
import { unzipSync, strFromU8 } from "@faslide/core/zip";
import { chart, defineDeck, defineSlide, section } from "@faslide/sdk";
import { buildChartParts, resolveChartSpec } from "../../../../packages/compiler/src/charts/index";
import { compileDeck, loadThemeFonts } from "../../../../packages/compiler/src/index";
import { writePptx } from "../../../../packages/pptx/src/index";
import { renderChartSvg } from "../../../../packages/scene-web/src/chart";
import { atelierTheme } from "./helpers/fixtures";
import { childrenNamed, must, parseXml } from "./helpers/xml";

const decoder = new TextDecoder("utf-8");

function scatterSpec(overrides: Partial<ChartSpecDef> = {}): ChartSpecDef {
  return {
    type: "scatter",
    categories: ["P1", "P2", "P3", "P4"],
    series: [
      { name: "Alpha", values: [20, 35, 28, 42], xValues: [1, 2, 3, 4] },
      { name: "Beta", values: [12, 18, 25, 30], xValues: [1.5, 2.5, 3.5, 4.5] },
    ],
    ...overrides,
  };
}

function bubbleSpec(overrides: Partial<ChartSpecDef> = {}): ChartSpecDef {
  return {
    type: "bubble",
    categories: ["A", "B", "C", "D"],
    series: [
      { name: "Segment A", values: [10, 24, 18, 32], xValues: [1, 2, 3, 4], sizeValues: [10, 25, 40, 100] },
      { name: "Segment B", values: [15, 20, 26, 22], xValues: [1.5, 2.5, 3.5, 4.5], sizeValues: [20, 50, 5, 80] },
    ],
    ...overrides,
  };
}

function radarSpec(overrides: Partial<ChartSpecDef> = {}): ChartSpecDef {
  return {
    type: "radar",
    categories: ["Speed", "Quality", "Cost", "Service", "Delivery"],
    series: [{ name: "Team A", values: [4, 3, 5, 2, 4] }],
    ...overrides,
  };
}

function candlestickSpec(overrides: Partial<ChartSpecDef> = {}): ChartSpecDef {
  return {
    type: "candlestick",
    categories: ["D1", "D2", "D3", "D4"],
    series: [
      {
        name: "ACME",
        values: [104, 106, 103, 110],
        openValues: [100, 104, 107, 103],
        highValues: [108, 109, 108, 112],
        lowValues: [98, 101, 101, 102],
      },
    ],
    ...overrides,
  };
}

function hlcSpec(): ChartSpecDef {
  return {
    type: "candlestick",
    categories: ["D1", "D2", "D3", "D4"],
    series: [
      {
        name: "ACME",
        values: [104, 106, 103, 110],
        highValues: [108, 109, 108, 112],
        lowValues: [98, 101, 101, 102],
      },
    ],
  };
}

function resolveOk(spec: ChartSpecDef): ResolvedChartSpec {
  const result = resolveChartSpec(spec, atelierTheme, "paper");
  expect(result.diagnostics).toEqual([]);
  expect(result.chart).not.toBeNull();
  return result.chart!;
}

function partsOf(spec: ChartSpecDef, chartId = 1) {
  return buildChartParts(resolveOk(spec), { chartId });
}

function unzipText(parts: ReturnType<typeof buildChartParts>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, bytes] of Object.entries(unzipSync(parts.workbook))) out[name] = decoder.decode(bytes);
  return out;
}

function numericCells(parts: ReturnType<typeof buildChartParts>, rowNumber: number): string[] {
  const sheet = parseXml(unzipText(parts)["xl/worksheets/sheet1.xml"]!);
  const row = childrenNamed(must(sheet, "sheetData"), "row").find((item) => item.attrs.r === String(rowNumber))!;
  return childrenNamed(row, "c")
    .filter((cell) => cell.attrs.t === undefined)
    .map((cell) => must(cell, "v").text);
}

/* -------------------------------- 场景 SVG 最小 DOM 桩 ------------------------------- */
class FakeElement {
  tagName: string;
  attrs: Record<string, string> = {};
  children: FakeElement[] = [];
  textContent = "";
  constructor(tag: string) {
    this.tagName = tag;
  }
  setAttribute(key: string, value: string): void {
    this.attrs[key] = String(value);
  }
  appendChild(child: FakeElement): FakeElement {
    this.children.push(child);
    return child;
  }
}

const originalDocument = (globalThis as { document?: unknown }).document;
function withFakeDom<T>(run: () => T): T {
  (globalThis as { document?: unknown }).document = {
    createElementNS: (_ns: string, tag: string) => new FakeElement(tag),
  };
  try {
    return run();
  } finally {
    if (originalDocument === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = originalDocument;
  }
}

function allNodes(root: FakeElement): FakeElement[] {
  const out: FakeElement[] = [];
  const walk = (node: FakeElement): void => {
    for (const child of node.children) {
      out.push(child);
      walk(child);
    }
  };
  walk(root);
  return out;
}

function render(chartSpec: ChartSpecDef, width = 640, height = 360): FakeElement {
  const chart = resolveOk(chartSpec);
  return withFakeDom(() => renderChartSvg(chart, width, height)) as unknown as FakeElement;
}

async function buildDeck(chartSpec: ChartSpecDef) {
  const doc = defineDeck(
    { title: "Extended native charts", author: "FaSlide", language: "zh-CN", theme: atelierTheme },
    [
      section("main", { colorScheme: "paper" }, [
        defineSlide({ id: "page-1" }, [chart(chartSpec, { id: "chart-1", box: [64, 80, 960, 560] })]),
      ]),
    ],
  );
  const assets = new Map();
  const fonts = await loadThemeFonts(doc.theme, assets);
  const compiled = await compileDeck(doc, { assets, fonts });
  const errors = compiled.diagnostics.filter((item) => item.severity === "error");
  expect(errors).toEqual([]);
  const bytes = await writePptx(compiled.scene, { fonts, images: assets }, { deterministic: true, embedFonts: false });
  return { compiled, zip: unzipSync(bytes) };
}

afterEach(() => {
  if (originalDocument === undefined) delete (globalThis as { document?: unknown }).document;
  else (globalThis as { document?: unknown }).document = originalDocument;
});

describe("resolveChartSpec · scatter / bubble / radar / candlestick", () => {
  it("scatter 解析双数值通道并克隆输入；bubble 解析 sizeValues", () => {
    const source = scatterSpec();
    const scatter = resolveOk(source);
    expect(scatter.type).toBe("scatter");
    expect(scatter.series[0]).toEqual({
      name: "Alpha",
      values: [20, 35, 28, 42],
      color: "#2b6b78",
      xValues: [1, 2, 3, 4],
    });
    expect(scatter.series[0]!.xValues).not.toBe(source.series[0]!.xValues);
    expect(scatter.series[0]!.values).not.toBe(source.series[0]!.values);

    const bubble = resolveOk(bubbleSpec());
    expect(bubble.type).toBe("bubble");
    expect(bubble.series[0]).toMatchObject({ xValues: [1, 2, 3, 4], sizeValues: [10, 25, 40, 100], color: "#2b6b78" });
    expect(bubble.series[1]).toMatchObject({ color: "#b56a28" });
    expect(JSON.parse(JSON.stringify(bubble))).toEqual(bubble);
  });

  it("radar 默认 marker，支持 standard/filled、多系列及 yAxis 透传", () => {
    const radar = resolveOk(radarSpec());
    expect(radar.type).toBe("radar");
    expect(radar.radarStyle).toBe("marker");
    expect(radar.series).toEqual([{ name: "Team A", values: [4, 3, 5, 2, 4], color: "#2b6b78" }]);
    const filled = resolveOk(
      radarSpec({
        radarStyle: "filled",
        showLegend: false,
        yAxis: { min: 0, max: 5, numberFormat: "integer", title: "Score" },
        series: [
          { name: "Team A", values: [4, 3, 5, 2, 4], color: "accent.base" },
          { name: "Team B", values: [2, 4, 3, 5, 3] },
        ],
      }),
    );
    expect(filled.radarStyle).toBe("filled");
    expect(filled.showLegend).toBe(false);
    expect(filled.yAxis).toEqual({ min: 0, max: 5, numberFormat: "integer", title: "Score" });
    expect(filled.series.map((item) => item.color)).toEqual(["#ae4229", "#b56a28"]);
  });

  it("candlestick：values=close，OHLC 与 HLC 均可解析且克隆各通道", () => {
    const ohlcSource = candlestickSpec();
    const ohlc = resolveOk(ohlcSource);
    expect(ohlc.type).toBe("candlestick");
    expect(ohlc.series[0]).toEqual({
      name: "ACME",
      values: [104, 106, 103, 110],
      color: "#2b6b78",
      openValues: [100, 104, 107, 103],
      highValues: [108, 109, 108, 112],
      lowValues: [98, 101, 101, 102],
    });
    expect(ohlc.series[0]!.openValues).not.toBe(ohlcSource.series[0]!.openValues);
    expect(ohlc.series[0]!.highValues).not.toBe(ohlcSource.series[0]!.highValues);
    const hlc = resolveOk(hlcSpec());
    expect(hlc.series[0]).not.toHaveProperty("openValues");
    expect(hlc.series[0]!.highValues).toEqual([108, 109, 108, 112]);
    expect(hlc.series[0]!.lowValues).toEqual([98, 101, 101, 102]);
  });

  it("非法通道/长度/非有限数/负数 bubble/OHLC 矛盾/非法 radarStyle 均返回 CHART_INVALID_DATA", () => {
    const badSpecs: ChartSpecDef[] = [
      scatterSpec({ series: [{ name: "A", values: [1, 2, 3, 4] }] }),
      scatterSpec({ series: [{ name: "A", values: [1, 2, 3, 4], xValues: [1, 2, 3] }] }),
      scatterSpec({ series: [{ name: "A", values: [1, 2, 3, 4], xValues: [1, 2, Number.NaN, 4] }] }),
      scatterSpec({ series: [{ name: "A", values: [1, 2, 3, 4], xValues: ["1" as never, 2, 3, 4] }] }),
      bubbleSpec({ series: [{ name: "A", values: [1, 2, 3, 4], xValues: [1, 2, 3, 4] }] }),
      bubbleSpec({ series: [{ name: "A", values: [1, 2, 3, 4], xValues: [1, 2, 3, 4], sizeValues: [1, -2, 3, 4] }] }),
      bubbleSpec({ series: [{ name: "A", values: [1, 2, 3, 4], xValues: [1, 2, 3, 4], sizeValues: [1, 2, Number.POSITIVE_INFINITY, 4] }] }),
      bubbleSpec({ series: [{ name: "A", values: [1, 2, 3, 4], xValues: [1, 2, 3, 4], sizeValues: [1, 2, 3] }] }),
      radarSpec({ radarStyle: "spider" as never }),
      candlestickSpec({ series: [{ name: "A", values: [1, 2, 3, 4], lowValues: [0, 1, 2, 3] }] }),
      candlestickSpec({ series: [{ name: "A", values: [1, 2, 3, 4], openValues: [1, 2, 3, 4], highValues: [1, 2, 3, 4], lowValues: [0, 1, 2] }] }),
      candlestickSpec({ series: [{ name: "A", values: [1, 2, 3, 4], openValues: [1, 2, 3, 4], highValues: [2, 1, 4, 5], lowValues: [0, 2, 2, 3] }] }),
      candlestickSpec({ series: [{ name: "A", values: [10, 2, 3, 4], openValues: [1, 2, 3, 4], highValues: [8, 3, 4, 5], lowValues: [0, 1, 2, 3] }] }),
      candlestickSpec({ series: [{ name: "A", values: [1, 2, 3, 4], openValues: [5, 2, 3, 4], highValues: [6, 4, 4, 5], lowValues: [0, 3, 2, 3] }] }),
      candlestickSpec({
        series: [
          { name: "A", values: [1, 2, 3, 4], openValues: [1, 2, 3, 4], highValues: [2, 3, 4, 5], lowValues: [0, 1, 2, 3] },
          { name: "B", values: [1, 2, 3, 4], highValues: [2, 3, 4, 5], lowValues: [0, 1, 2, 3] },
        ],
      }),
    ];
    for (const spec of badSpecs) {
      const result = resolveChartSpec(spec, atelierTheme, "paper");
      expect(result.chart).toBeNull();
      expect(result.diagnostics.length).toBeGreaterThan(0);
      expect(result.diagnostics.every((item) => item.severity === "error")).toBe(true);
      expect(result.diagnostics.some((item) => item.code === "CHART_INVALID_DATA")).toBe(true);
    }
  });

  it.each(["line3D", "funnel", "map"])(
    "未实现类型 %s 明确返回 CHART_UNSUPPORTED_TYPE 诊断（不静默降级）",
    (type) => {
      const result = resolveChartSpec({ ...scatterSpec(), type } as never, atelierTheme, "paper");
      expect(result.chart).toBeNull();
      expect(result.diagnostics).toHaveLength(1);
      expect(result.diagnostics[0]).toMatchObject({ severity: "error", code: "CHART_UNSUPPORTED_TYPE" });
      expect(result.diagnostics[0]!.message).toContain("尚未实现");
      expect(result.diagnostics[0]!.details?.type).toBe(type);
    },
  );
});

describe("ChartML + 内嵌 xlsx · scatter / bubble / radar / candlestick", () => {
  it("scatter：双 valAx，xVal/yVal 引用正确列，标记无连线，工作簿 X/Y 通道与缓存一致", () => {
    const parts = partsOf(scatterSpec(), 1);
    expect(parts.contentType).toBe("application/vnd.openxmlformats-officedocument.drawingml.chart+xml");
    const root = parseXml(parts.chartXml);
    const plot = must(must(root, "c:chart"), "c:plotArea");
    const group = must(plot, "c:scatterChart");
    expect(childrenNamed(group, "c:scatterStyle")[0]!.attrs.val).toBe("lineMarker");
    const axes = childrenNamed(plot, "c:valAx");
    expect(axes).toHaveLength(2);
    expect(childrenNamed(plot, "c:catAx")).toHaveLength(0);
    expect(childrenNamed(group, "c:axId").map((item) => item.attrs.val)).toEqual(["1", "2"]);
    expect(childrenNamed(axes[0]!, "c:axPos")[0]!.attrs.val).toBe("b");
    expect(childrenNamed(axes[1]!, "c:axPos")[0]!.attrs.val).toBe("l");
    const sers = childrenNamed(group, "c:ser");
    expect(sers).toHaveLength(2);
    expect(childrenNamed(sers[0]!, "c:spPr")[0]!.children.map((item) => item.name)).toEqual(["a:solidFill", "a:ln"]);
    expect(must(must(sers[0]!, "c:marker"), "c:symbol").attrs.val).toBe("circle");
    const xRef = must(sers[0]!, "c:xVal");
    const yRef = must(sers[0]!, "c:yVal");
    expect(must(must(xRef, "c:numRef"), "c:f").text).toBe("Sheet1!$B$2:$B$5");
    expect(must(must(yRef, "c:numRef"), "c:f").text).toBe("Sheet1!$C$2:$C$5");
    expect(must(must(sers[1]!, "c:xVal"), "c:numRef").children[0]!.text).toBe("Sheet1!$D$2:$D$5");
    expect(must(must(sers[1]!, "c:yVal"), "c:numRef").children[0]!.text).toBe("Sheet1!$E$2:$E$5");
    // 表头：A=Category, B=Alpha X, C=Alpha, D=Beta X, E=Beta。
    expect(numericCells(parts, 2)).toEqual(["1", "20", "1.5", "12"]);
    expect(numericCells(parts, 5)).toEqual(["4", "42", "4.5", "30"]);
  });

  it("bubble：xVal/yVal/bubbleSize 与归一面积缓存、bubbleScale/sizeRepresents 一致", () => {
    const parts = partsOf(bubbleSpec(), 2);
    const root = parseXml(parts.chartXml);
    const plot = must(must(root, "c:chart"), "c:plotArea");
    const group = must(plot, "c:bubbleChart");
    expect(childrenNamed(group, "c:bubbleScale")[0]!.attrs.val).toBe("100");
    expect(childrenNamed(group, "c:sizeRepresents")[0]!.attrs.val).toBe("area");
    expect(childrenNamed(plot, "c:valAx")).toHaveLength(2);
    const sers = childrenNamed(group, "c:ser");
    expect(sers).toHaveLength(2);
    expect(must(must(sers[0]!, "c:xVal"), "c:numRef").children[0]!.text).toBe("Sheet1!$B$2:$B$5");
    expect(must(must(sers[0]!, "c:yVal"), "c:numRef").children[0]!.text).toBe("Sheet1!$C$2:$C$5");
    const bubbleRef = must(sers[0]!, "c:bubbleSize");
    expect(must(bubbleRef, "c:numRef").children[0]!.text).toBe("Sheet1!$D$2:$D$5");
    const cached = childrenNamed(must(must(bubbleRef, "c:numRef"), "c:numCache"), "c:pt").map((item) => must(item, "c:v").text);
    expect(cached).toEqual(["10", "25", "40", "100"]);
    expect(must(sers[0]!, "c:bubble3D").attrs.val).toBe("0");
    const second = must(must(sers[1]!, "c:bubbleSize"), "c:numRef");
    expect(must(second, "c:f").text).toBe("Sheet1!$G$2:$G$5");
    expect(childrenNamed(must(second, "c:numCache"), "c:pt").map((item) => must(item, "c:v").text)).toEqual(["20", "50", "5", "80"]);
    // A=Category；B/C/D = Segment A(x,y,size)；E/F/G = Segment B(x,y,size)
    expect(numericCells(parts, 2)).toEqual(["1", "10", "10", "1.5", "15", "20"]);
    expect(numericCells(parts, 5)).toEqual(["4", "32", "100", "4.5", "22", "80"]);
  });

  it("radar：radarStyle 默认 marker / filled 半透明填充；catAx(b)+valAx(l) 与系列缓存", () => {
    const markerParts = partsOf(radarSpec({ title: "Radar" }), 1);
    const markerRoot = parseXml(markerParts.chartXml);
    const markerPlot = must(must(markerRoot, "c:chart"), "c:plotArea");
    const markerGroup = must(markerPlot, "c:radarChart");
    expect(must(markerGroup, "c:radarStyle").attrs.val).toBe("marker");
    expect(childrenNamed(markerPlot, "c:catAx")[0]!.children.find((item) => item.name === "c:axPos")!.attrs.val).toBe("b");
    expect(childrenNamed(markerPlot, "c:valAx")[0]!.children.find((item) => item.name === "c:axPos")!.attrs.val).toBe("l");
    const markerSer = must(markerGroup, "c:ser");
    expect(childrenNamed(markerSer, "c:marker")).toHaveLength(1);
    expect(childrenNamed(must(markerSer, "c:spPr"), "a:noFill")).toHaveLength(1);
    expect(must(must(markerSer, "c:cat"), "c:strRef").children[0]!.text).toBe("Sheet1!$A$2:$A$6");
    expect(must(must(markerSer, "c:val"), "c:numRef").children[0]!.text).toBe("Sheet1!$B$2:$B$6");

    const filledParts = partsOf(radarSpec({ radarStyle: "filled", showDataLabels: true }), 1);
    const filledRoot = parseXml(filledParts.chartXml);
    const filledGroup = must(must(must(filledRoot, "c:chart"), "c:plotArea"), "c:radarChart");
    expect(must(filledGroup, "c:radarStyle").attrs.val).toBe("filled");
    const filledSer = must(filledGroup, "c:ser");
    const spPr = must(filledSer, "c:spPr");
    expect(spPr.children.map((item) => item.name)).toEqual(["a:solidFill", "a:ln"]);
    expect(must(must(spPr, "a:solidFill"), "a:srgbClr").attrs.val).toBe("2B6B78");
    expect(must(must(must(spPr, "a:solidFill"), "a:srgbClr"), "a:alpha").attrs.val).toBe(String(Math.round((0x38 / 255) * 100000)));
    expect(childrenNamed(filledSer, "c:dLbls")).toHaveLength(1);
  });

  it("candlestick OHLC：stockChart 展开 open/high/low/close 四通道 + hiLowLines + upDownBars；工作簿列顺序一致", () => {
    const parts = partsOf(candlestickSpec(), 1);
    const root = parseXml(parts.chartXml);
    const plot = must(must(root, "c:chart"), "c:plotArea");
    const group = must(plot, "c:stockChart");
    const sers = childrenNamed(group, "c:ser");
    expect(sers).toHaveLength(4);
    expect(sers.map((ser) => must(ser, "c:idx").attrs.val)).toEqual(["0", "1", "2", "3"]);
    for (let index = 0; index < 4; index++) {
      expect(must(must(sers[index]!, "c:val"), "c:numRef").children[0]!.text).toBe(`Sheet1!$${"BCDE"[index]}$2:$${"BCDE"[index]}$5`);
      expect(must(must(sers[index]!, "c:tx"), "c:strRef").children[0]!.text).toBe(`Sheet1!$${"BCDE"[index]}$1`);
      expect(must(sers[index]!, "c:marker").children[0]!.attrs.val).toBe("none");
    }
    expect(must(group, "c:hiLowLines")).toBeTruthy();
    const bars = must(group, "c:upDownBars");
    expect(must(bars, "c:gapWidth").attrs.val).toBe("150");
    expect(must(must(must(bars, "c:upBars"), "c:spPr"), "a:solidFill").children[0]!.attrs.val).toBe("FFFFFF");
    expect(must(must(must(bars, "c:downBars"), "c:spPr"), "a:solidFill").children[0]!.attrs.val).toBe("404040");
    expect(numericCells(parts, 2)).toEqual(["100", "108", "98", "104"]);
    expect(numericCells(parts, 5)).toEqual(["103", "112", "102", "110"]);
    const sst = parseXml(unzipText(parts)["xl/sharedStrings.xml"]!);
    expect(childrenNamed(sst, "si").map((item) => must(item, "t").text)).toEqual(["Category", "Open", "High", "Low", "Close", "D1", "D2", "D3", "D4"]);
  });

  it("candlestick HLC：仅 high/low/close 三通道，不写 upDownBars", () => {
    const parts = partsOf(hlcSpec(), 1);
    const group = must(must(must(parseXml(parts.chartXml), "c:chart"), "c:plotArea"), "c:stockChart");
    expect(childrenNamed(group, "c:ser")).toHaveLength(3);
    expect(childrenNamed(group, "c:hiLowLines")).toHaveLength(1);
    expect(childrenNamed(group, "c:upDownBars")).toHaveLength(0);
    expect(numericCells(parts, 2)).toEqual(["108", "98", "104"]);
    const sst = parseXml(unzipText(parts)["xl/sharedStrings.xml"]!);
    expect(childrenNamed(sst, "si").map((item) => must(item, "t").text)).toEqual(["Category", "High", "Low", "Close", "D1", "D2", "D3", "D4"]);
  });

  it("非法已解析 spec 写出时抛清晰错误", () => {
    const scatter = resolveOk(scatterSpec());
    expect(() => buildChartParts({ ...scatter, series: [{ ...scatter.series[0]!, xValues: undefined }] }, { chartId: 1 })).toThrow(/xValues/);
    const bubble = resolveOk(bubbleSpec());
    expect(() => buildChartParts({ ...bubble, series: [{ ...bubble.series[0]!, sizeValues: [-1, 2, 3, 4] }] }, { chartId: 1 })).toThrow(/sizeValues/);
    const candle = resolveOk(candlestickSpec());
    expect(() => buildChartParts({ ...candle, series: [{ ...candle.series[0]!, highValues: undefined }] }, { chartId: 1 })).toThrow(/highValues/);
    expect(() => buildChartParts({ ...candle, type: "funnel" as never }, { chartId: 1 })).toThrow(/不支持的图表类型/);
  });
});

describe("Scene Web SVG 投影 · scatter / bubble / radar / candlestick", () => {
  it("scatter：每点一个圆标记、双数值轴刻度与数据标签", () => {
    const root = render(scatterSpec({ title: "Scatter", showDataLabels: true }));
    expect(root.attrs["aria-label"]).toBe("scatter: Scatter");
    const nodes = allNodes(root);
    const circles = nodes.filter((item) => item.tagName === "circle");
    expect(circles).toHaveLength(8);
    expect(circles.map((item) => item.attrs.fill)).toEqual([
      "#2b6b78", "#2b6b78", "#2b6b78", "#2b6b78", "#b56a28", "#b56a28", "#b56a28", "#b56a28",
    ]);
    const texts = nodes.filter((item) => item.tagName === "text").map((item) => item.textContent);
    expect(texts).toEqual(expect.arrayContaining(["Scatter", "Alpha", "Beta", "1", "2", "3", "4", "42", "30"]));
  });

  it("bubble：圆半径随面积原始值单调变化，最大气泡明显大于最小气泡", () => {
    const root = render(bubbleSpec({ title: "Bubbles" }));
    const circles = allNodes(root).filter((item) => item.tagName === "circle");
    expect(circles).toHaveLength(8);
    const radii = circles.map((item) => Number(item.attrs.r));
    expect(radii.every((value) => Number.isFinite(value) && value > 0)).toBe(true);
    expect(Math.max(...radii)).toBeGreaterThan(Math.min(...radii) * 3);
    // 100 是全局最大面积 → maxRadius=32（640×360 的短边绘图区约 250，0.1→25 起按公式计算）。
    expect(Math.max(...radii)).toBeGreaterThanOrEqual(20);
    expect(circles.every((item) => item.attrs["fill-opacity"] === "0.72")).toBe(true);
  });

  it("radar：网格多边形 + 每分类辐条 + filled 系列填充与圆点；standard 无圆点", () => {
    const filled = render(radarSpec({ radarStyle: "filled", showDataLabels: true }));
    const nodes = allNodes(filled);
    const polygons = nodes.filter((item) => item.tagName === "polygon");
    expect(polygons.length).toBeGreaterThan(2);
    const seriesPolygon = polygons.find((item) => item.attrs.fill === "#2b6b78")!;
    expect(seriesPolygon.attrs["fill-opacity"]).toBe("0.22");
    expect(seriesPolygon.attrs["stroke-width"]).toBe("2.2");
    expect(nodes.filter((item) => item.tagName === "circle")).toHaveLength(5);
    const lines = nodes.filter((item) => item.tagName === "line");
    expect(lines.length).toBeGreaterThanOrEqual(5);
    const texts = nodes.filter((item) => item.tagName === "text").map((item) => item.textContent);
    expect(texts).toEqual(expect.arrayContaining(["Speed", "Quality", "Cost", "Service", "Delivery", "Team A", "5"]));

    const standard = render(radarSpec({ radarStyle: "standard", showLegend: false }));
    const standardNodes = allNodes(standard);
    const series = standardNodes.find((item) => item.tagName === "polygon" && item.attrs.stroke === "#2b6b78")!;
    expect(series.attrs.fill).toBe("none");
    // 里面只有网格描边，不应有系列圆点（网格是 polygon，无 circle）。
    expect(standardNodes.filter((item) => item.tagName === "circle")).toHaveLength(0);
  });

  it("candlestick：OHLC 有影线 + 涨白跌深实体；HLC 仅影线 + 收盘短横线", () => {
    const ohlc = render(candlestickSpec({ title: "OHLC", showDataLabels: true }));
    const nodes = allNodes(ohlc);
    const wicks = nodes.filter((item) => item.tagName === "line" && item.attrs.x1 === item.attrs.x2 && item.attrs.stroke === "#666666");
    expect(wicks).toHaveLength(4);
    const bodies = nodes.filter((item) => item.tagName === "rect" && item.attrs.stroke === "#666666");
    expect(bodies).toHaveLength(4);
    expect(bodies.map((item) => item.attrs.fill)).toEqual(["#ffffff", "#ffffff", "#404040", "#ffffff"]);
    expect(bodies.every((item) => item.attrs.stroke === "#666666")).toBe(true);
    const texts = nodes.filter((item) => item.tagName === "text").map((item) => item.textContent);
    expect(texts).toEqual(expect.arrayContaining(["OHLC", "ACME", "D1", "D4", "104", "110"]));

    const hlc = render(hlcSpec());
    const hlcNodes = allNodes(hlc);
    expect(hlcNodes.filter((item) => item.tagName === "rect" && item.attrs.stroke === "#666666")).toHaveLength(0);
    const closeTicks = hlcNodes.filter((item) => item.tagName === "line" && item.attrs.stroke === "#404040" && item.attrs.x1 !== item.attrs.x2);
    expect(closeTicks).toHaveLength(4);
    expect(hlcNodes.filter((item) => item.tagName === "line" && item.attrs.stroke === "#666666")).toHaveLength(4);
  });
});

describe("compileDeck + writePptx · 原生扩展图表全链", () => {
  it.each([
    ["scatter", scatterSpec(), "c:scatterChart"],
    ["bubble", bubbleSpec(), "c:bubbleChart"],
    ["radar", radarSpec({ radarStyle: "filled" }), "c:radarChart"],
    ["candlestick", candlestickSpec(), "c:stockChart"],
  ] as const)("%s：Scene 保留 chart 节点，PPTX 包含 ChartML、rels、内嵌 xlsx 与可编辑 chart 关系", async (type, spec, marker) => {
    const { compiled, zip } = await buildDeck(spec);
    const sceneNode = compiled.scene.pages[0]!.nodes[0]!;
    expect(sceneNode.kind).toBe("chart");
    if (sceneNode.kind === "chart") {
      expect(sceneNode.chart.type).toBe(type);
      expect(sceneNode.chart.representation).toBeUndefined();
    }
    const names = Object.keys(zip);
    expect(names).toContain("ppt/charts/chart1.xml");
    expect(names).toContain("ppt/charts/_rels/chart1.xml.rels");
    expect(names).toContain("ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx");
    const chartXml = decoder.decode(zip["ppt/charts/chart1.xml"]!);
    expect(chartXml).toContain(`<${marker}`);
    expect(chartXml).toContain("<c:externalData");
    const slideXml = strFromU8(zip["ppt/slides/slide1.xml"]!);
    expect(slideXml).toContain("<p:graphicFrame");
    expect(slideXml).toContain("r:id=\"rIdChart");
    const contentTypes = strFromU8(zip["[Content_Types].xml"]!);
    expect(contentTypes).toContain("/ppt/charts/chart1.xml");
    expect(contentTypes).toContain("application/vnd.openxmlformats-officedocument.drawingml.chart+xml");
    const rels = strFromU8(zip["ppt/slides/_rels/slide1.xml.rels"]!);
    expect(rels).toContain("../charts/chart1.xml");
    const chartRels = strFromU8(zip["ppt/charts/_rels/chart1.xml.rels"]!);
    expect(chartRels).toContain("../embeddings/Microsoft_Excel_Worksheet1.xlsx");
  });
});
