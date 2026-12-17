/** Minimal XML node used by MathML measurement and lowering. */
export interface MathmlXmlNode {
  name: string;
  attrs: Record<string, string>;
  children: MathmlXmlNode[];
  text: string;
  parent: MathmlXmlNode | null;
}

/** Parse an XML/MathML string into a lightweight element tree. */
export function parseXml(input: string): MathmlXmlNode;
