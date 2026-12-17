import { describe, expect, it } from "vitest";
import { compileInlineFormula, latexToMathml } from "@faslide/compiler";
import { mathmlToOmml } from "@faslide/pptx";

describe("formula conversion", () => {
  it("lowers representative LaTeX structures to MathML and native OMML", () => {
    const samples: Array<[string, string[], string[]?]> = [
      ["E = mc^2 + \\frac{\\alpha}{\\beta}", ["<m:sSup>", "<m:f>"], ["<msup>", "<mfrac>", "α", "β"]],
      ["\\sqrt{x^2 + 1}", ["<m:rad>", "<m:sSup>"]],
      ["x_i^2 + y_{ij}^3", ["<m:sSubSup>", "<m:sub>", "<m:sup>"]],
      ["\\sum_{i=1}^{n} a_i", ["<m:nary>"]],
      ["\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}", ["<m:m>", "<m:mr>"]],
      ["\\alpha + \\beta = \\gamma", ["α", "β", "γ"]],
    ];
    for (const [latex, ommlTokens, mathmlTokens = []] of samples) {
      const mathml = latexToMathml(latex);
      expect(mathml, latex).toContain("<math");
      for (const token of mathmlTokens) expect(mathml, latex).toContain(token);
      const omml = mathmlToOmml(mathml);
      expect(omml, latex).toMatch(/^<m:oMath/);
      for (const token of ommlTokens) expect(omml, latex).toContain(token);
    }
    const equation = mathmlToOmml(latexToMathml("\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}"));
    expect(equation).not.toMatch(/<m:r>[^<]+<\/m:r>/);
    expect(equation).toMatch(/<m:r><m:t>[^<]*=[^<]*<\/m:t><\/m:r>/);
  });

  it("measures inline formulas deterministically and rejects invalid LaTeX", () => {
    const plain = compileInlineFormula("x + 1", 24);
    const quadratic = compileInlineFormula("\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}", 24);
    expect(quadratic).toEqual(compileInlineFormula("\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}", 24));
    expect(quadratic.width).toBeGreaterThan(0);
    expect(quadratic.height).toBeGreaterThan(plain.height);
    expect(quadratic.height).toBeCloseTo(quadratic.ascent + quadratic.descent, 4);
    expect(quadratic.mathml).toContain("<mfrac>");

    for (const invalid of ["   ", "\\frac{1}{"]) {
      expect(() => compileInlineFormula(invalid, 24)).toThrow();
    }
  });
});
