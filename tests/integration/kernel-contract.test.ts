import { beforeAll, describe, expect, it } from "vitest";
import * as S from "@faslide/sdk";
import { compileDeck } from "@faslide/compiler";
import type { FontRegistry } from "@faslide/fonts";
import { strFromU8, unzipSync } from "@faslide/core/zip";
import { writePptx } from "@faslide/pptx";
import { COLORS, compileOk, createTestFonts, deckOf } from "../support/compiler";

let fonts: FontRegistry;
beforeAll(async () => {
  fonts = await createTestFonts();
});

const theme = S.defineTheme({
  id: "kernel-contract-test",
  colors: { ...COLORS, blue: "#1D4ED8" },
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
});

describe("kernel contract", () => {
  it("builds scatter and bubble charts without categories", async () => {
    const result = await compileOk(theme, [
      S.chart({ id: "scatter", type: "scatter", series: [{ name: "Points", xValues: [1, 2, 3], values: [2, 5, 3] }], frame: [20, 20, 420, 260] }),
      S.chart({ id: "bubble", type: "bubble", series: [{ name: "Bubbles", xValues: [1, 2, 3], values: [2, 5, 3], sizeValues: [10, 20, 15] }], frame: [460, 20, 420, 260] }),
    ], { fonts });
    expect(result.diagnostics.map((item) => item.code)).not.toContain("CHART_INVALID_DATA");
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const zip = unzipSync(bytes);
    const scatter = strFromU8(zip["ppt/charts/chart1.xml"]!);
    const bubble = strFromU8(zip["ppt/charts/chart2.xml"]!);
    expect(scatter).toContain("<c:xVal>");
    expect(scatter).not.toContain("<c:cat>");
    expect(bubble).toContain("<c:bubbleSize>");
  });

  it("exports expanded chart style roles and per-point colors", async () => {
    const result = await compileOk(theme, [
      S.chart({
        id: "styled",
        type: "column",
        categories: ["A", "B"],
        series: [{ name: "Value", values: [3, 5] }],
        showDataLabels: true,
        style: {
          chartArea: { fill: theme.colors.primary },
          plotArea: { stroke: { color: theme.colors.accent, width: 2 } },
          grid: { color: theme.colors.border, width: 2, dasharray: "dash", visible: true },
          axes: { value: { ticks: "outside", line: { color: theme.colors.text, width: 1.5 } } },
          series: { lineWidth: 3, dasharray: "sysDot", gapWidth: 90, overlap: 20, marker: { symbol: "square", size: 8 } },
          dataLabels: { showValue: true, showCategoryName: true, showSeriesName: false, position: "outEnd" },
        },
        frame: [40, 40, 520, 320],
      }),
      S.chart({ id: "line", type: "line", categories: ["A", "B"], series: [{ name: "Trend", values: [3, 5] }], style: { series: { lineWidth: 3, dasharray: "sysDot", marker: { symbol: "square", size: 8 } } }, frame: [580, 40, 360, 320] }),
      S.chart({ id: "pie", type: "pie", categories: ["A", "B", "C"], series: [{ name: "Share", values: [50, 30, 20] }], pointColors: [theme.colors.primary, theme.colors.accent, theme.colors.blue!], frame: [960, 40, 300, 320] }),
    ], { fonts });
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const zip = unzipSync(bytes);
    const styled = strFromU8(zip["ppt/charts/chart1.xml"]!);
    const line = strFromU8(zip["ppt/charts/chart2.xml"]!);
    const pie = strFromU8(zip["ppt/charts/chart3.xml"]!);
    expect(styled).toContain('<a:srgbClr val="1F3A93"/>');
    expect(styled).toContain("<c:majorGridlines>");
    expect(line).toContain('<c:symbol val="square"/><c:size val="8"/>');
    expect(line).toContain('<a:prstDash val="sysDot"/>');
    expect(styled).toContain('<c:showCatName val="1"/>');
    expect(styled).toContain('<c:gapWidth val="90"/><c:overlap val="20"/>');
    expect(pie).toContain('<a:srgbClr val="1F3A93"/>');
    expect(pie).toContain('<a:srgbClr val="8A4B0F"/>');
    expect(pie).toContain('<a:srgbClr val="1D4ED8"/>');
  });

  it("preserves chart stroke caps, joins, and preset or custom dashes", async () => {
    const strokeTheme = S.defineTheme({
  id: "kernel-contract-test-1",
      colors: { ...COLORS, blue: "#1D4ED8" },
      chartStyles: {
        strokes: {
          chartArea: { stroke: { color: "primary", width: 1, dasharray: "8 5", linecap: "round", linejoin: "bevel" } },
          plotArea: { stroke: { color: "accent", width: 1, dasharray: "sysDot", linecap: "square", linejoin: "miter" } },
          series: { stroke: { color: "blue", width: 2, dasharray: "2 6", linecap: "square", linejoin: "miter" }, dasharray: "dashDot" },
          axes: { category: { line: { color: "text", width: 1, dasharray: "none", linecap: "butt", linejoin: "round" } } },
        },
      },
    });
    const result = await compileOk(strokeTheme, [
      S.chart({ id: "stroke-line", type: "line", categories: ["A", "B"], series: [{ name: "Value", values: [1, 2] }], style: strokeTheme.chartStyles.strokes, frame: [20, 20, 520, 320] }),
      S.rect({ id: "stroke-shape", frame: [580, 20, 160, 160], style: { fill: "none", stroke: { color: strokeTheme.colors.accent, width: 2, dasharray: "8 5", linecap: "round", linejoin: "bevel" } } }),
    ], { fonts });
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const zip = unzipSync(bytes);
    const chart = strFromU8(zip["ppt/charts/chart1.xml"]!);
    const slide = strFromU8(zip["ppt/slides/slide1.xml"]!);
    expect(chart).toContain('cap="rnd"');
    expect(chart).toContain('<a:bevel/>');
    expect(chart).toContain('<a:custDash><a:ds d="800000" sp="500000"/></a:custDash>');
    expect(chart).toContain('cap="sq"');
    expect(chart).toContain('<a:miter/>');
    expect(chart).toContain('<a:prstDash val="sysDot"/>');
    expect(chart).toContain('<a:prstDash val="dashDot"/>');
    expect(chart).toContain('<a:prstDash val="solid"/>');
    expect(slide).toContain('cap="rnd"');
    expect(slide).toContain('<a:bevel/>');
    expect(slide).toContain('<a:custDash><a:ds d="400000" sp="250000"/></a:custDash>');
  });

  it("rejects invalid chart dasharrays", async () => {
    const badTheme = S.defineTheme({
  id: "kernel-contract-test-2", colors: { ...COLORS }, chartStyles: { bad: { grid: { dasharray: "8 5 3" } } } });
    const result = await compileDeck(deckOf(badTheme, [
      S.chart({ id: "bad-dash", type: "column", categories: ["A"], series: [{ name: "Value", values: [1] }], style: badTheme.chartStyles.bad, frame: [20, 20, 320, 240] }),
    ]), { fonts });
    expect(result.diagnostics.map((item) => item.code)).toContain("VALUE_INVALID");
  });

  it("converts pixel motion paths to OOXML slide fractions", async () => {
    const result = await compileOk(theme, [
      S.rect({ id: "mover", frame: [100, 100, 80, 80], style: { fill: theme.colors.primary }, animation: { effect: "motionPath", path: { type: "custom", segments: [{ type: "L", x: 320, y: 0 }] }, duration: 800 } }),
    ], { fonts });
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const xml = strFromU8(unzipSync(bytes)["ppt/slides/slide1.xml"]!);
    expect(xml).toContain('path="M 0 0 L 0.25 0 E"');
  });

  it("rejects duration on instant animations and fontFamily on equations", async () => {
    const instant = await compileDeck(deckOf(theme, [
      S.rect({ id: "instant", frame: [0, 0, 50, 50], style: { fill: theme.colors.primary }, animation: { effect: "appear", duration: 500 } as any }),
    ]), { fonts });
    expect(instant.diagnostics.map((item) => item.code)).toContain("MOTION_PARAM_INVALID");

    const equation = await compileDeck(deckOf(theme, [
      S.equation({ id: "eq", frame: [0, 0, 200, 80], latex: "x^2", fontFamily: theme.fonts.body } as any),
    ]), { fonts });
    expect(equation.diagnostics.map((item) => item.code)).toContain("UNKNOWN_OPTION");
  });

  it("returns a font embedding report", async () => {
    const result = await compileOk(theme, [S.text({ id: "text", frame: [40, 40, 600, 80], text: "Kernel contract", textStyle: theme.textStyles.body })], { fonts });
    const written = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    expect(written.fontEmbedding.mode).toBe("subset");
    expect(written.fontEmbedding.faces.some((face) => face.used && face.embedded && (face.bytes ?? 0) > 0)).toBe(true);
  });

  it("writes a schema-correct notes master reference", async () => {
    const result = await compileDeck(S.definePresentation({
      title: "Notes",
      theme,
      sections: [S.defineSection({ id: "s", slides: [S.defineSlide({ id: "p", notes: "Speaker note", children: [S.rect({ id: "r", frame: [0, 0, 50, 50], style: { fill: theme.colors.primary } })] })] })],
    }), { fonts });
    const { bytes } = await writePptx({ scene: result.scene, assets: result.assets, fonts }, { deterministic: true });
    const presentation = strFromU8(unzipSync(bytes)["ppt/presentation.xml"]!);
    expect(presentation).toContain("<p:notesMasterIdLst><p:notesMasterId");
    expect(presentation).not.toContain("<p:notesMaster r:id");
  });
});
