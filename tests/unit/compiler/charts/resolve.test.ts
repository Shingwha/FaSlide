import { describe, expect, it } from "vitest";
import type { ChartSpecDef, Theme } from "@faslide/core";
import { resolveChartSpec } from "../../../../packages/compiler/src/charts/index";
import { atelierTheme, baseSpec, samplePie, themeClone } from "./helpers/fixtures";

function resolveOk(spec: ChartSpecDef, theme: Theme = atelierTheme, scheme = "paper") {
  const result = resolveChartSpec(spec, theme, scheme);
  expect(result.diagnostics).toEqual([]);
  expect(result.chart).not.toBeNull();
  return result.chart!;
}

describe("resolveChartSpec · 四类合法解析与默认值", () => {
  it.each(["column", "bar", "line"] as const)("%s 解析成功并应用默认值", (type) => {
    const spec = baseSpec({ type });
    const chart = resolveOk(spec);
    expect(chart.type).toBe(type);
    expect(chart.categories).toEqual(spec.categories);
    expect(chart.series).toEqual([
      { name: "Revenue", values: [12.5, 18, 9.25, 22], color: "#2b6b78" },
      { name: "Cost", values: [8, 11.5, 7, 13], color: "#b56a28" },
    ]);
    expect(chart.showLegend).toBe(true);
    expect(chart.showDataLabels).toBe(false);
    expect(chart.legendPosition).toBe("bottom");
    expect(chart.title).toBeUndefined();
    expect(chart.yAxis).toBeUndefined();
    expect("title" in chart).toBe(false);
    expect("yAxis" in chart).toBe(false);
  });

  it("pie 解析成功：单系列取当前 scheme 的 data.categorical[0]", () => {
    const chart = resolveOk(samplePie());
    expect(chart.type).toBe("pie");
    expect(chart.categories).toEqual(["Direct", "Partner", "Online", "Retail"]);
    expect(chart.series).toEqual([{ name: "Share", values: [42, 23, 19, 16], color: "#2b6b78" }]);
    expect(chart.showLegend).toBe(true);
    expect(chart.showDataLabels).toBe(false);
    expect(chart.legendPosition).toBe("bottom");
  });

  it("显式布尔/位置/title/yAxis 透传，不被默认值覆盖", () => {
    const yAxis = { title: "USD (thousands)", min: -10, max: 120, numberFormat: "integer" as const };
    const chart = resolveOk(
      baseSpec({
        title: "Quarterly revenue",
        showLegend: false,
        showDataLabels: true,
        legendPosition: "right",
        yAxis,
      }),
    );
    expect(chart.title).toBe("Quarterly revenue");
    expect(chart.showLegend).toBe(false);
    expect(chart.showDataLabels).toBe(true);
    expect(chart.legendPosition).toBe("right");
    expect(chart.yAxis).toEqual(yAxis);
    expect(chart.yAxis).not.toBe(yAxis);
  });

  it("pie 忽略 yAxis（不校验也不透传）", () => {
    const chart = resolveOk(samplePie({ yAxis: { title: "ignored", min: Number.NaN, max: 5, numberFormat: "bogus" as never } }));
    expect("yAxis" in chart).toBe(false);
    const regular = resolveOk(samplePie({ yAxis: { title: "ignored", min: 0, max: 80 } }));
    expect(regular.yAxis).toBeUndefined();
    expect("yAxis" in regular).toBe(false);
  });

  it("categories/series/values 与输入不共享可变引用", () => {
    const spec = baseSpec();
    const chart = resolveOk(spec);
    expect(chart.categories).not.toBe(spec.categories);
    expect(chart.series).not.toBe(spec.series);
    expect(chart.series[0]).not.toBe(spec.series[0]);
    expect(chart.series[0]!.values).not.toBe(spec.series[0]!.values);
  });
});

describe("resolveChartSpec · 颜色解析", () => {
  it("缺省色按当前 scheme 的 data.categorical[i % len] 循环，且不使用 status 色", () => {
    const theme = themeClone();
    // 故意把状态色改成醒目值，确认图表默认色仍只来自 data.categorical。
    theme.colors.paper!.status.positive.fg = "#ff00ff";
    theme.colors.paper!.status.critical.bg = "#00ffff";
    const palette = theme.colors.paper!.data.categorical.map((value) => value.toLowerCase());
    expect(palette.length).toBe(6);
    const series = Array.from({ length: 8 }, (_, index) => ({ name: `S${index}`, values: [index, index + 1] }));
    const chart = resolveOk(baseSpec({ categories: ["A", "B"], series }), theme);
    expect(chart.series.map((item) => item.color)).toEqual(
      Array.from({ length: 8 }, (_, index) => palette[index % palette.length]),
    );
    for (const item of chart.series) {
      expect(item.color).not.toBe("#ff00ff");
      expect(item.color).not.toBe("#00ffff");
    }
    expect(chart.series[6]!.color).toBe(palette[0]);
    expect(chart.series[7]!.color).toBe(palette[1]);
  });

  it("series[i].color 按 theme.colors[scheme] 角色解析；显式覆盖不改变其它系列的下标循环", () => {
    const chart = resolveOk(
      baseSpec({
        series: [
          { name: "A", values: [1, 2, 3, 4], color: "accent.base" },
          { name: "B", values: [2, 3, 4, 5] },
          { name: "C", values: [3, 4, 5, 6], color: "ink.primary" },
          { name: "D", values: [4, 5, 6, 7] },
        ],
      }),
      atelierTheme,
      "paper",
    );
    expect(chart.series.map((item) => item.color)).toEqual([
      "#ae4229", // accent.base @ paper
      "#b56a28", // data.categorical[1]
      "#1b2726", // ink.primary @ paper
      "#6b8738", // data.categorical[3]
    ]);
  });

  it("切换 scheme 时角色色、样式色与默认分类色全部取该 scheme", () => {
    const chart = resolveOk(
      baseSpec({
        series: [
          { name: "A", values: [1, 2, 3, 4], color: "accent.base" },
          { name: "B", values: [2, 3, 4, 5] },
        ],
      }),
      atelierTheme,
      "midnight",
    );
    expect(chart.series[0]!.color).toBe("#f08a66");
    expect(chart.series[1]!.color).toBe("#70c1b3");
    expect(chart.style).toMatchObject({
      titleColor: "#f7f0e2",
      labelColor: "#d8d1c3",
      axisColor: "#aab8b2",
      gridColor: "#2b4447",
    });
  });

  it("pie 默认系列色为 categorical[0]；显式 role 覆盖为解析后的 hex", () => {
    const plain = resolveOk(samplePie());
    expect(plain.series[0]!.color).toBe("#2b6b78");
    const overridden = resolveOk(samplePie({ series: [{ name: "Share", values: [1, 2, 3, 4], color: "accent.base" }] }));
    expect(overridden.series[0]!.color).toBe("#ae4229");
  });
});

describe("resolveChartSpec · 样式与字体族", () => {
  it("style 完整解析：字号照抄、颜色角色转小写 hex、fontStack 保留 id、fontFamily 取 latin face 的 family", () => {
    const chart = resolveOk(baseSpec());
    expect(chart.style).toEqual({
      fontStack: "sans",
      fontFamily: "LXGW Neo XiHei",
      titleSize: 20,
      labelSize: 13,
      axisSize: 12,
      legendSize: 13,
      titleColor: "#1b2726",
      labelColor: "#455552",
      axisColor: "#5c6a65",
      gridColor: "#ddd2bf",
    });
  });

  it("theme.data.chart.fontStack 改变时跟随对应栈的 latin face（保留 focus 栈 id 而非 family）", () => {
    const theme = themeClone();
    theme.data.chart.fontStack = "strong";
    theme.data.chart.titleSize = 27.5;
    theme.data.chart.legendSize = 14.25;
    const chart = resolveOk(baseSpec(), theme);
    expect(chart.style.fontStack).toBe("strong");
    expect(chart.style.fontFamily).toBe(theme.fontFaces[theme.fontStacks.strong!.latin]!.family);
    expect(chart.style.fontFamily).toBe("Alimama ShuHeiTi");
    expect(chart.style.titleSize).toBe(27.5);
    expect(chart.style.legendSize).toBe(14.25);
  });

  it("字体栈缺失：报 THEME_UNKNOWN_FONT error，退回任一字体 face，chart 仍返回", () => {
    const theme = themeClone();
    theme.data.chart.fontStack = "does-not-exist";
    const result = resolveChartSpec(baseSpec(), theme, "paper");
    expect(result.chart).not.toBeNull();
    expect(result.chart!.style.fontStack).toBe("does-not-exist");
    const faces = Object.values(theme.fontFaces);
    expect(faces.map((face) => face.family)).toContain(result.chart!.style.fontFamily);
    expect(result.chart!.style.fontFamily).toBe(faces[0]!.family);
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({ severity: "error", code: "THEME_UNKNOWN_FONT" });
    expect(result.diagnostics[0]!.details).toMatchObject({ fontStack: "does-not-exist", faceId: null });
  });

  it("字体栈存在但 latin face 未注册：报 THEME_UNKNOWN_FONT error 并退回可用 face", () => {
    const theme = themeClone();
    theme.fontStacks.sans!.latin = "ghost.face";
    const result = resolveChartSpec(baseSpec(), theme, "paper");
    expect(result.chart).not.toBeNull();
    expect(result.chart!.style.fontFamily).toBe("Source Han Serif CN");
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({ severity: "error", code: "THEME_UNKNOWN_FONT" });
    expect(result.diagnostics[0]!.details).toMatchObject({ fontStack: "sans", faceId: "ghost.face" });
  });

  it("主题没有任何可用字体 face：报 THEME_UNKNOWN_FONT error 且 chart:null", () => {
    const theme = themeClone();
    theme.fontFaces = {};
    const result = resolveChartSpec(baseSpec(), theme, "paper");
    expect(result.chart).toBeNull();
    expect(result.diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(result.diagnostics.every((item) => item.code === "THEME_UNKNOWN_FONT" && item.severity === "error")).toBe(true);
  });

  it("样式颜色角色未知：THEME_UNKNOWN_ROLE error → chart:null（并报告所有缺失角色）", () => {
    const theme = themeClone();
    theme.data.chart.titleColor = "brand.missing";
    theme.data.chart.gridColor = "border.ghost";
    const result = resolveChartSpec(baseSpec(), theme, "paper");
    expect(result.chart).toBeNull();
    expect(result.diagnostics).toHaveLength(2);
    expect(result.diagnostics.every((item) => item.code === "THEME_UNKNOWN_ROLE" && item.severity === "error")).toBe(true);
    expect(result.diagnostics.map((item) => item.details?.source)).toEqual(["data.chart.titleColor", "data.chart.gridColor"]);
  });
});

describe("resolveChartSpec · 错误与纯函数性", () => {
  it("缺失配色方案报 THEME_UNKNOWN_SCHEME error → chart:null", () => {
    for (const scheme of ["nope", "", "paper.inverse"]) {
      const result = resolveChartSpec(baseSpec(), atelierTheme, scheme);
      expect(result.chart).toBeNull();
      expect(result.diagnostics).toHaveLength(1);
      expect(result.diagnostics[0]).toMatchObject({ severity: "error", code: "THEME_UNKNOWN_SCHEME" });
      expect(result.diagnostics[0]!.details?.scheme).toBe(scheme);
    }
  });

  it.each(["line3D", "funnel", ""])("不支持的类型 %j 报 CHART_UNSUPPORTED_TYPE error → chart:null", (type) => {
    const result = resolveChartSpec({ ...baseSpec(), type: type as never }, atelierTheme, "paper");
    expect(result.chart).toBeNull();
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({ severity: "error", code: "CHART_UNSUPPORTED_TYPE" });
    expect(result.diagnostics[0]!.details?.type).toBe(type);
  });

  it.each([
    ["categories 为空数组", () => baseSpec({ categories: [] })],
    ["categories 含空字符串", () => baseSpec({ categories: ["Q1", "", "Q3", "Q4"] })],
    ["categories 仅空白", () => baseSpec({ categories: ["Q1", "   ", "Q3", "Q4"] })],
    ["categories 含非字符串", () => baseSpec({ categories: ["Q1", 2 as never, "Q3", "Q4"] })],
    ["categories 非数组", () => ({ ...baseSpec(), categories: "Q1,Q2" as never })],
    ["series 为空数组", () => baseSpec({ series: [] })],
    ["series 非数组", () => ({ ...baseSpec(), series: undefined as never })],
    ["series 元素为 null", () => ({ ...baseSpec(), series: [null as never] })],
    ["系列名非字符串", () => baseSpec({ series: [{ name: 123 as never, values: [1, 2, 3, 4] }] })],
    ["values 长度短于 categories", () => baseSpec({ series: [{ name: "A", values: [1, 2, 3] }] })],
    ["values 长度长于 categories", () => baseSpec({ series: [{ name: "A", values: [1, 2, 3, 4, 5] }] })],
    ["values 非数组", () => baseSpec({ series: [{ name: "A", values: [1, 2, 3, 4] }, { name: "B", values: "1,2,3,4" as never }] })],
    ["values 含 NaN", () => baseSpec({ series: [{ name: "A", values: [1, Number.NaN, 3, 4] }] })],
    ["values 含 Infinity", () => baseSpec({ series: [{ name: "A", values: [1, Number.POSITIVE_INFINITY, 3, 4] }] })],
    ["values 含 -Infinity", () => baseSpec({ series: [{ name: "A", values: [1, 2, 3, Number.NEGATIVE_INFINITY] }] })],
    ["values 含数字字符串", () => baseSpec({ series: [{ name: "A", values: [1, "2" as never, 3, 4] }] })],
    ["values 含 null", () => baseSpec({ series: [{ name: "A", values: [1, null as never, 3, 4] }] })],
    ["pie 多个系列", () => samplePie({ series: [{ name: "A", values: [1, 2, 3, 4] }, { name: "B", values: [4, 3, 2, 1] }] })],
    ["pie 无系列", () => samplePie({ series: [] })],
  ])("非法数据：%s → CHART_INVALID_DATA error 且 chart:null", (_label, makeSpec) => {
    const result = resolveChartSpec(makeSpec(), atelierTheme, "paper");
    expect(result.chart).toBeNull();
    expect(result.diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(result.diagnostics.every((item) => item.severity === "error")).toBe(true);
    expect(result.diagnostics.some((item) => item.code === "CHART_INVALID_DATA")).toBe(true);
  });

  it("系列显式颜色角色未知：THEME_UNKNOWN_ROLE error → chart:null", () => {
    const result = resolveChartSpec(
      baseSpec({ series: [{ name: "A", values: [1, 2, 3, 4], color: "accent.base" }, { name: "B", values: [1, 2, 3, 4], color: "brand.missing" }] }),
      atelierTheme,
      "paper",
    );
    expect(result.chart).toBeNull();
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({ severity: "error", code: "THEME_UNKNOWN_ROLE" });
    expect(result.diagnostics[0]!.details).toMatchObject({ role: "brand.missing", seriesIndex: 1, scheme: "paper" });
  });

  it("pie 显式颜色角色未知同样报 THEME_UNKNOWN_ROLE → chart:null", () => {
    const result = resolveChartSpec(
      samplePie({ series: [{ name: "Share", values: [1, 2, 3, 4], color: "brand.missing" }] }),
      atelierTheme,
      "paper",
    );
    expect(result.chart).toBeNull();
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({ severity: "error", code: "THEME_UNKNOWN_ROLE" });
  });

  it("主题缺少 data.categorical 时默认颜色报 THEME_UNKNOWN_ROLE → chart:null；全显式角色时不依赖分类色", () => {
    const theme = themeClone();
    theme.colors.paper!.data.categorical = [];
    const failed = resolveChartSpec(baseSpec(), theme, "paper");
    expect(failed.chart).toBeNull();
    expect(failed.diagnostics.every((item) => item.code === "THEME_UNKNOWN_ROLE" && item.severity === "error")).toBe(true);
    const explicit = resolveChartSpec(
      baseSpec({ series: [{ name: "A", values: [1, 2, 3, 4], color: "accent.base" }, { name: "B", values: [4, 3, 2, 1], color: "ink.primary" }] }),
      theme,
      "paper",
    );
    expect(explicit.chart?.series.map((item) => item.color)).toEqual(["#ae4229", "#1b2726"]);
    expect(explicit.diagnostics).toEqual([]);
  });

  it("非法 legendPosition 报 CHART_INVALID_DATA；非法 yAxis min/max/numberFormat 同样拒绝", () => {
    const badLegend = resolveChartSpec(baseSpec({ legendPosition: "left" as never }), atelierTheme, "paper");
    expect(badLegend.chart).toBeNull();
    expect(badLegend.diagnostics[0]).toMatchObject({ severity: "error", code: "CHART_INVALID_DATA" });
    for (const yAxis of [{ min: Number.NaN }, { max: Number.POSITIVE_INFINITY }, { numberFormat: "currency" as never }]) {
      const result = resolveChartSpec(baseSpec({ yAxis }), atelierTheme, "paper");
      expect(result.chart).toBeNull();
      expect(result.diagnostics.some((item) => item.code === "CHART_INVALID_DATA" && item.severity === "error")).toBe(true);
    }
  });

  it("纯函数：相同输入两次解析结果深度相等，diagnostics 数组互不共享，且不修改输入 spec/theme", () => {
    const spec = baseSpec({ title: "Pure", legendPosition: "top" });
    const specSnapshot = JSON.stringify(spec);
    const themeSnapshot = JSON.stringify(atelierTheme);
    const first = resolveChartSpec(spec, atelierTheme, "paper");
    const second = resolveChartSpec(spec, atelierTheme, "paper");
    expect(first.chart).toEqual(second.chart);
    expect(first.diagnostics).toEqual(second.diagnostics);
    expect(first.diagnostics).not.toBe(second.diagnostics);
    expect(first.chart).not.toBe(second.chart);
    expect(JSON.stringify(spec)).toBe(specSnapshot);
    expect(JSON.stringify(atelierTheme)).toBe(themeSnapshot);
    first.diagnostics.push({ code: "X", severity: "error", message: "local mutation" });
    expect(resolveChartSpec(spec, atelierTheme, "paper").diagnostics).toEqual([]);

    const bad = resolveChartSpec({ ...baseSpec(), type: "funnel" as never }, atelierTheme, "paper");
    const badAgain = resolveChartSpec({ ...baseSpec(), type: "funnel" as never }, atelierTheme, "paper");
    expect(bad.diagnostics).not.toBe(badAgain.diagnostics);
    expect(badAgain.diagnostics).toHaveLength(1);
  });

  it("饼图逐扇区色板可序列化，JSON/structuredClone 后仍保持主题分类色", () => {
    const chart = resolveOk(samplePie());
    expect(Object.keys(chart).sort()).toEqual(
      ["categories", "legendPosition", "series", "showDataLabels", "showLegend", "sliceColors", "style", "type"].sort(),
    );
    expect(chart.sliceColors).toEqual(["#2b6b78", "#b56a28", "#6a5b8e", "#6b8738"]);
    expect(Object.getOwnPropertyNames(chart).sort()).toEqual(Object.keys(chart).sort());
    expect(JSON.parse(JSON.stringify(chart))).toEqual(chart);
    expect(structuredClone(chart)).toEqual(chart);
  });
});
