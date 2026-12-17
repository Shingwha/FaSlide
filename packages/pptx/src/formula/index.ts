import { mathmlToOmml as convertMathmlToOmml } from "./mathml2omml.js";

/** Convert compiler-produced MathML into native OMML for PowerPoint. */
export function mathmlToOmml(mathml: string): string {
  const result = convertMathmlToOmml(mathml);
  if (!result || !result.includes("<m:oMath")) throw new Error("MathML 无法转换为 OMML");
  return result;
}
