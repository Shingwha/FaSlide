import { mathmlToOmml as legacyMathmlToOmml } from "./mathml2omml.js";

/** Convert compiler-produced MathML into native OMML for PowerPoint. */
export function mathmlToOmml(mathml: string): string {
  const result = legacyMathmlToOmml(mathml);
  if (!result || !result.includes("<m:oMath")) throw new Error("MathML 无法转换为 OMML");
  return result;
}
