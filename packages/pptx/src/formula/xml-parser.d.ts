/** Minimal XML node emitted by formula/xml-parser.js（只覆盖公式度量需要的字段）。 */
export interface MathmlXmlNode {
  name: string;
  attrs: Record<string, string>;
  children: MathmlXmlNode[];
  text: string;
  parent: MathmlXmlNode | null;
}

/** Parse an XML/MathML string into a lightweight element tree. */
export function parseXml(input: string): MathmlXmlNode;
