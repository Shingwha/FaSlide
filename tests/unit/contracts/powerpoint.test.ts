import { describe, expect, it } from "vitest";
import {
  applyPresetShade,
  anchorInsets,
  arrowHeadSize,
  arrowShaftTrim,
  customDashToOoxml,
  dashArrayPx,
  linearGradientLine,
  niceChartDomain,
  opticalHorizontalShift,
  powerPointBaseline,
  powerPointKerningEnabled,
  presetGeometryOf,
  presetTextRect,
  quantizePoints,
  radialGradientCircle,
  resampleGradient,
  resolveStrokeDash,
  sampleGradient,
  tableBorderRect,
  layoutTextBlock,
  wrapPowerPointLines,
} from "@faslide/contracts";

describe("PowerPoint text model", () => {
  it("quantizes line heights and paragraph spacing to whole points (half up)", () => {
    expect(quantizePoints(10)).toBeCloseTo(4 / 3 * 8, 6); // 7.5pt → 8pt
    expect(quantizePoints(6)).toBeCloseTo(4 / 3 * 5, 6); // 4.5pt → 5pt
    expect(quantizePoints(3)).toBeCloseTo(4 / 3 * 2, 6); // 2.25pt → 2pt
    expect(quantizePoints(12.5)).toBe(12); // 9.375pt → 9pt
    expect(quantizePoints(4)).toBe(4); // 3pt exact
    expect(quantizePoints(0)).toBe(0);
  });

  it("places the baseline at 0.75 * line height, with the narrow fs..1.2fs band exception", () => {
    expect(powerPointBaseline(48, 32)).toBe(36);
    expect(powerPointBaseline(32, 32)).toBe(24);
    expect(powerPointBaseline(64, 32)).toBe(48);
    expect(powerPointBaseline(19.2, 32)).toBeCloseTo(14.4, 6);
    // fs < L < 1.2 fs: baseline ≈ L - 0.25 fs
    expect(powerPointBaseline(35.333, 32)).toBeCloseTo(27.333, 3);
    expect(powerPointBaseline(49.333, 44)).toBeCloseTo(38.333, 3);
    // L = 1.2 fs is inside the narrow band; above it the 0.75 * L rule returns.
    expect(powerPointBaseline(72, 60)).toBe(57);
    expect(powerPointBaseline(72.72, 60)).toBeCloseTo(0.75 * 72.72, 6);
  });

  it("computes the PowerPoint block height and anchor offsets without clamping", () => {
    const single = layoutTextBlock([{ lineHeights: [48], lineFontSizes: [32], spaceBefore: 0, spaceAfter: 0 }], 220, "middle");
    expect(single.blockHeight).toBe(44); // 0.75*48 + 0.25*32
    expect(single.anchorOffset).toBe(88);
    expect(single.paragraphLineTops).toEqual([[88]]);

    const bottom = layoutTextBlock([{ lineHeights: [48], lineFontSizes: [16], spaceBefore: 0, spaceAfter: 0 }], 220, "bottom");
    expect(bottom.blockHeight).toBe(40); // 0.75*48 + 0.25*16
    expect(bottom.paragraphLineTops).toEqual([[180]]);

    // Mixed runs on the last line use the largest run font size.
    const mixed = layoutTextBlock([{ lineHeights: [72], lineFontSizes: [48], spaceBefore: 0, spaceAfter: 0 }], 220, "middle");
    expect(mixed.blockHeight).toBe(66);
    expect(mixed.anchorOffset).toBe(77);

    // Overflow is not clamped: the oversized block keeps its centred anchor.
    const overflow = layoutTextBlock([{ lineHeights: [48, 48, 48, 48, 48, 48], lineFontSizes: [32, 32, 32, 32, 32, 32], spaceBefore: 0, spaceAfter: 0 }], 220, "middle");
    expect(overflow.blockHeight).toBe(284);
    expect(overflow.anchorOffset).toBe(-32);
    expect(overflow.paragraphLineTops).toEqual([[-32, 16, 64, 112, 160, 208]]);
  });

  it("quantizes each paragraph spacing separately and ignores the first spcBef / last spcAft", () => {
    const two = layoutTextBlock(
      [
        { lineHeights: [48], lineFontSizes: [32], spaceBefore: 40, spaceAfter: 3 },
        { lineHeights: [48], lineFontSizes: [32], spaceBefore: 3, spaceAfter: 50 },
      ],
      220,
      "top",
    );
    expect(two.spaceBefore).toEqual([40, 4 / 3 * 2]);
    expect(two.spaceAfter).toEqual([4 / 3 * 2, 4 / 3 * 38]);
    // block = 48 + 2.667 + 2.667 + 48 - 12 + 8 = 97.333
    expect(two.blockHeight).toBeCloseTo(48 + 4 / 3 * 4 + 44, 6);
    expect(two.paragraphLineTops[0]).toEqual([0]);
    expect(two.paragraphLineTops[1]![0]).toBeCloseTo(48 + 4 / 3 * 4, 6);
  });

  it("computes the optical anchor shift for middle and bottom without moving block tops", () => {
    const metrics = [{ lineHeights: [48], lineFontSizes: [32], spaceBefore: 0, spaceAfter: 0, lineOpticalBounds: [{ ascent: 25.6, descent: 6.4 }] }];
    const middle = layoutTextBlock(metrics, 220, "middle");
    expect(middle.paragraphLineTops).toEqual([[88]]);
    expect(middle.verticalShift).toBeCloseTo(-4.4, 6);
    const bottom = layoutTextBlock(metrics, 220, "bottom");
    expect(bottom.verticalShift).toBeCloseTo(1.6, 6);
    const top = layoutTextBlock(metrics, 220, "top");
    expect(top.verticalShift).toBe(0);
  });

  it("applies PowerPoint kerning thresholds, optical horizontal shift and anchor insets", () => {
    expect(powerPointKerningEnabled(16, true)).toBe(true);
    expect(powerPointKerningEnabled(15.9, true)).toBe(false);
    expect(powerPointKerningEnabled(40, false)).toBe(false);
    expect(opticalHorizontalShift("center", 8)).toBe(4);
    expect(opticalHorizontalShift("right", 8)).toBe(8);
    expect(opticalHorizontalShift("left", 8)).toBe(0);
    const insets = anchorInsets(
      { top: 8, right: 8, bottom: 8, left: 8 },
      { verticalAlign: "middle", verticalShift: 3.2, horizontalShift: 4 },
    );
    expect(insets.top).toBeCloseTo(11.2, 6);
    expect(insets.bottom).toBeCloseTo(4.8, 6);
    expect(insets.left).toBeCloseTo(12, 6);
    expect(insets.right).toBeCloseTo(4, 6);
  });

  it("wraps at the exact PowerPoint width with kinsoku and hanging punctuation", () => {
    type Item = { width: number; kind: "word" | "cjk" | "space" | "punctOpen" | "punctClose" | "break" | "atom" };
    const cjk = (count: number): Item[] => Array.from({ length: count }, () => ({ width: 24, kind: "cjk" }));
    const close: Item = { width: 24, kind: "punctClose" };
    const open: Item = { width: 24, kind: "punctOpen" };
    const space: Item = { width: 8, kind: "space" };
    const word: Item = { width: 16, kind: "word" };
    const brk: Item = { width: 0, kind: "break" };
    const shape = (lines: Item[][]): string[] =>
      lines.map((line) => line.map((item) => ({ cjk: "x", punctClose: "]", punctOpen: "[", space: "_", word: "w", break: "|", atom: "a" })[item.kind]).join(""));
    // Exact fit at 240 lets one closing punctuation hang; 230 moves the last character down.
    expect(shape(wrapPowerPointLines([...cjk(10), close], 240))).toEqual(["xxxxxxxxxx]"]);
    expect(shape(wrapPowerPointLines([...cjk(10), close], 230))).toEqual(["xxxxxxxxx", "x]"]);
    // Two closing punctuation cannot both hang; the preceding character moves down with them.
    expect(shape(wrapPowerPointLines([...cjk(9), close, close, ...cjk(2)], 230))).toEqual(["xxxxxxxx", "x]]xx"]);
    // Opening punctuation moves to the next line instead of ending a line.
    expect(shape(wrapPowerPointLines([...cjk(9), open, ...cjk(2)], 250))).toEqual(["xxxxxxxxx", "[xx"]);
    // Leading spaces stay on paragraph start / after a hard break; trailing spaces never count.
    expect(wrapPowerPointLines([space, space, word], 100)[0]).toHaveLength(3);
    expect(wrapPowerPointLines([word, brk, space, word], 100).map((line) => line.length)).toEqual([1, 2]);
    expect(wrapPowerPointLines([word, space, word], 20).map((line) => line.length)).toEqual([1, 1]);
  });
});

describe("PowerPoint paint model", () => {
  it("resolves preset and custom dashes consistently", () => {
    expect(resolveStrokeDash({ dash: "solid" })).toEqual({ kind: "none" });
    expect(resolveStrokeDash({ dash: "dash", dasharray: "lgDash" })).toMatchObject({ kind: "preset", preset: "lgDash" });
    expect(resolveStrokeDash({ dash: "dash", dasharray: "8 5" })).toEqual({ kind: "custom", pattern: [8, 5] });
    expect(resolveStrokeDash({ dash: "dot" })).toMatchObject({ kind: "preset", preset: "dot" });
    expect(dashArrayPx({ kind: "preset", preset: "dash", pattern: [4, 3] }, 2)).toBe("8 6");
    expect(dashArrayPx({ kind: "custom", pattern: [8, 5] }, 2)).toBe("8 5");
    expect(customDashToOoxml([8, 5], 2)).toEqual([{ d: 400000, sp: 250000 }]);
    expect(customDashToOoxml([8, 5], 1)).toEqual([{ d: 800000, sp: 500000 }]);
  });

  it("maps DrawingML linear gradient angles to bounding-box gradient lines", () => {
    expect(linearGradientLine(0, 200, 100)).toEqual({ x1: 0, y1: 50, x2: 200, y2: 50 });
    const diag = linearGradientLine(45, 500, 120);
    expect(diag.x1).toBeCloseTo(0, 6);
    expect(diag.y1).toBeCloseTo(0, 6);
    expect(diag.x2).toBeCloseTo(500, 6);
    expect(diag.y2).toBeCloseTo(120, 6);
    const back = linearGradientLine(135, 500, 120);
    expect(back.x1).toBeCloseTo(500, 6);
    expect(back.y1).toBeCloseTo(0, 6);
    expect(back.x2).toBeCloseTo(0, 6);
    expect(back.y2).toBeCloseTo(120, 6);
  });

  it("sizes medium arrowheads at 3x the line width and trims sharp arrow shafts", () => {
    expect(arrowHeadSize(4)).toBe(12);
    expect(arrowHeadSize(6)).toBe(18);
    expect(arrowHeadSize(0.5)).toBe(3);
    // PowerPoint stops the shaft at the base of triangle/stealth heads; diamond/oval cover the tip.
    expect(arrowShaftTrim("triangle", 4)).toBe(12);
    expect(arrowShaftTrim("stealth", 4)).toBe(12);
    expect(arrowShaftTrim("diamond", 6)).toBe(0);
    expect(arrowShaftTrim("oval", 4)).toBe(0);
    expect(arrowShaftTrim("none", 4)).toBe(0);
    expect(arrowShaftTrim(undefined, 4)).toBe(0);
  });

  it("uses the circumscribed circle for radial gradients", () => {
    expect(radialGradientCircle(undefined, 300, 200)).toEqual({ cx: 150, cy: 100, r: Math.hypot(300, 200) / 2, fx: 150, fy: 100 });
    expect(radialGradientCircle({ x: 0.2, y: 0.3 }, 300, 200)).toMatchObject({ fx: 60, fy: 60 });
  });

  it("interpolates stops in linear RGB with a smoothstepped parameter", () => {
    const stops = [{ position: 0, color: "#d22b2b" }, { position: 1, color: "#2456d6" }];
    const mid = sampleGradient(stops, 0.5);
    expect(mid.color).toBe("#9c449f"); // linear-light midpoint of #d22b2b → #2456d6
    const ramp = resampleGradient(stops, 4);
    expect(ramp).toHaveLength(5);
    expect(ramp[0]!.position).toBe(0);
    expect(ramp[4]!.position).toBe(1);
    expect(ramp[2]!.color).toBe(mid.color);
  });

  it("applies preset shade tokens as HSL luminance modulation", () => {
    expect(applyPresetShade("#d22b2b", null)).toBe("#d22b2b");
    const lighten = applyPresetShade("#d22b2b", "lighten");
    const lightenLess = applyPresetShade("#d22b2b", "lightenLess");
    const darken = applyPresetShade("#d22b2b", "darken");
    const darkenLess = applyPresetShade("#d22b2b", "darkenLess");
    expect(lighten).toBe("#e57e7e"); // measured (228,128,128) ±1
    expect(lightenLess).toBe("#dc5454"); // measured (219,85,85) ±1
    expect(darken).toBe("#7e1a1a"); // measured (126,26,26)
    expect(darkenLess).toBe("#a82222"); // measured (169,35,35) ±1
  });
});

describe("PowerPoint geometry / table / chart helpers", () => {
  it("maps rect, ellipse, roundRect and preset onto native presets with text rects", () => {
    expect(presetGeometryOf({ kind: "rect" }, { width: 100, height: 50 })).toEqual({ name: "rect" });
    expect(presetGeometryOf({ kind: "ellipse" }, { width: 100, height: 50 })).toEqual({ name: "ellipse" });
    expect(presetGeometryOf({ kind: "roundRect", radius: 24 }, { width: 240, height: 120 })).toEqual({ name: "roundRect", adjustments: { adj: 20000 } });
    expect(presetTextRect({ kind: "ellipse" }, { width: 200, height: 100 })).toEqual({ left: 29.29, top: 14.64, right: 170.71, bottom: 85.36 });
    expect(presetTextRect({ kind: "line" }, { width: 200, height: 100 })).toBeNull();
  });

  it("centres table borders on the grid lines", () => {
    const cell = { x: 10, y: 20, width: 100, height: 40 };
    expect(tableBorderRect(cell, "top", 4)).toEqual({ side: "top", x: 8, y: 18, width: 104, height: 4 });
    expect(tableBorderRect(cell, "right", 4)).toEqual({ side: "right", x: 108, y: 18, width: 4, height: 44 });
    expect(tableBorderRect(cell, "bottom", 2)).toEqual({ side: "bottom", x: 9, y: 59, width: 102, height: 2 });
    expect(tableBorderRect(cell, "left", 2)).toEqual({ side: "left", x: 9, y: 19, width: 2, height: 42 });
  });

  it("keeps the chart axis approximation close to PowerPoint's auto scaling", () => {
    const small = niceChartDomain([3, 7, 5], undefined, true);
    expect(small).toMatchObject({ min: 0, max: 8, step: 1 });
    expect(small.ticks).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const many = niceChartDomain([12, 19, 8, 15, 9, 14, 17, 11], undefined, true);
    expect(many).toMatchObject({ min: 0, max: 20, step: 2 });
  });
});
