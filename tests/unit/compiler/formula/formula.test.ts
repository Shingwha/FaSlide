import { describe, expect, it } from "vitest";
import { compileInlineFormula, latexToMathml, measureMathml } from "../../../../packages/compiler/src/formula/index";
import { mathmlToOmml } from "@faslide/pptx";

describe("formula conversion", () => {
  it("renders LaTeX to MathML and converts to OMML (fraction, superscript, Greek)", () => {
    const mathml = latexToMathml("E = mc^2 + \\frac{\\alpha}{\\beta}");
    expect(mathml).toContain("<math");
    expect(mathml).toContain("<msup>");
    expect(mathml).toContain("<mfrac>");
    expect(mathml).not.toContain("<span");
    const omml = mathmlToOmml(mathml);
    expect(omml).toContain("<m:oMath");
    expect(omml).toContain("<m:sSup>");
    expect(omml).toContain("<m:f>");
  });
  it("rejects empty or invalid LaTeX", () => {
    expect(() => latexToMathml("   ")).toThrow(/公式内容为空/);
    expect(() => latexToMathml("\\frac{1}{")).toThrow();
  });
  it("in-house parser produces well-formed m:t runs for combined nary/fraction formulas (including =)", () => {
    const omml = mathmlToOmml(latexToMathml("\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}"));
    expect(omml).not.toMatch(/<m:r>[^<]+<\/m:r>/);
    expect(omml).toContain("<m:nary>");
    expect(omml).toContain("<m:f>");
    expect(omml).toMatch(/<m:r><m:t>[^<]*=[^<]*<\/m:t><\/m:r>/);
  });

  it("covers fractions, roots, scripts, nary, matrices and Greek with native OMML", () => {
    const samples: Array<[string, string[]]> = [
      ["\\frac{a+b}{c}", ["<m:f>"]],
      ["\\sqrt{x^2 + 1}", ["<m:rad>", "<m:sSup>"]],
      ["x_i^2 + y_{ij}^3", ["<m:sSubSup>", "<m:sub>", "<m:sup>"]],
      ["a_i + b^2", ["<m:sSub>", "<m:sSup>"]],
      ["\\sum_{i=1}^{n} a_i", ["<m:nary>"]],
      ["\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}", ["<m:m>", "<m:mr>"]],
      ["\\alpha + \\beta = \\gamma", ["α", "β", "γ"]],
    ];
    for (const [latex, expected] of samples) {
      const omml = mathmlToOmml(latexToMathml(latex));
      expect(omml.startsWith("<m:oMath")).toBe(true);
      for (const token of expected) expect(omml, `${latex} 应含 ${token}`).toContain(token);
    }
  });

  it("measures MathML deterministically with structure-aware extents", () => {
    const plain = measureMathml(latexToMathml("x + 1"));
    const fraction = measureMathml(latexToMathml("\\frac{a+b}{c}"));
    const matrix = measureMathml(latexToMathml("\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}"));
    expect(plain.width).toBeGreaterThan(1);
    expect(fraction.height).toBeGreaterThan(plain.height);
    expect(fraction.width).toBeGreaterThan(0.5);
    expect(matrix.height).toBeGreaterThan(plain.height);
    expect(matrix.width).toBeGreaterThan(1.5);
    expect(measureMathml(latexToMathml("\\frac{a+b}{c}"))).toEqual(fraction);
  });

  it("compiles inline formulas to deterministic px metrics and rejects invalid input", () => {
    const first = compileInlineFormula("\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}", 24);
    const again = compileInlineFormula("\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}", 24);
    expect(first).toEqual(again);
    expect(first.mathml).toContain("<mfrac>");
    expect(first.width).toBeGreaterThan(0);
    expect(first.height).toBeCloseTo(first.ascent + first.descent, 4);
    expect(first.ascent).toBeGreaterThan(0);
    expect(first.descent).toBeGreaterThan(0);
    expect(() => compileInlineFormula("\\frac{1}{", 24)).toThrow();
  });
});
