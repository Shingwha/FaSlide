/** 测试专用极简 XML 解析器：只覆盖本包生成的良构 XML，用于断言元素存在、属性与子元素顺序。 */

export interface XmlElement {
  name: string;
  attrs: Record<string, string>;
  children: XmlElement[];
  text: string;
}

function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    if (body.startsWith("#")) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    switch (body) {
      case "amp":
        return "&";
      case "lt":
        return "<";
      case "gt":
        return ">";
      case "quot":
        return '"';
      case "apos":
        return "'";
      default:
        throw new Error(`未知 XML 实体：&${body};`);
    }
  });
}

export function parseXml(xml: string): XmlElement {
  let cursor = 0;
  let root: XmlElement | null = null;
  const stack: XmlElement[] = [];
  const appendText = (text: string): void => {
    const top = stack[stack.length - 1];
    if (top) top.text += decodeEntities(text);
  };

  while (cursor < xml.length) {
    const lt = xml.indexOf("<", cursor);
    if (lt < 0) {
      appendText(xml.slice(cursor));
      break;
    }
    if (lt > cursor) appendText(xml.slice(cursor, lt));
    if (xml.startsWith("<?", lt)) {
      const end = xml.indexOf("?>", lt);
      if (end < 0) throw new Error("未闭合的 XML 声明");
      cursor = end + 2;
      continue;
    }
    if (xml.startsWith("<!--", lt)) {
      const end = xml.indexOf("-->", lt);
      if (end < 0) throw new Error("未闭合的 XML 注释");
      cursor = end + 3;
      continue;
    }
    const gt = xml.indexOf(">", lt);
    if (gt < 0) throw new Error("未闭合的标签");
    const raw = xml.slice(lt + 1, gt);
    cursor = gt + 1;
    if (raw.startsWith("/")) {
      const name = raw.slice(1).trim();
      const open = stack.pop();
      if (!open || open.name !== name) throw new Error(`标签不匹配：期望 </${open?.name ?? "?"}>，收到 </${name}>`);
      continue;
    }
    const selfClosing = raw.endsWith("/");
    const body = selfClosing ? raw.slice(0, -1) : raw;
    const nameMatch = /^([^\s/]+)/.exec(body);
    if (!nameMatch) throw new Error(`非法标签：<${raw}>`);
    const name = nameMatch[1]!;
    const attrs: Record<string, string> = {};
    const rest = body.slice(name.length);
    const attrRe = /([^\s=]+)\s*=\s*"([^"]*)"/g;
    let match: RegExpExecArray | null;
    while ((match = attrRe.exec(rest)) !== null) {
      if (match.index !== rest.indexOf(match[0], match.index)) throw new Error("属性解析异常");
      attrs[match[1]!] = decodeEntities(match[2]!);
    }
    const consumed = rest.replace(attrRe, "").trim();
    if (consumed.length > 0) throw new Error(`无法解析的属性片段：${consumed}`);
    const node: XmlElement = { name, attrs, children: [], text: "" };
    if (stack.length > 0) stack[stack.length - 1]!.children.push(node);
    else if (root === null) root = node;
    else throw new Error("存在多个根元素");
    if (!selfClosing) stack.push(node);
  }
  if (stack.length > 0) throw new Error(`存在未闭合标签：<${stack[stack.length - 1]!.name}>`);
  if (!root) throw new Error("XML 为空");
  return root;
}

export function child(parent: XmlElement, name: string): XmlElement | undefined {
  return parent.children.find((item) => item.name === name);
}

export function childrenNamed(parent: XmlElement, name: string): XmlElement[] {
  return parent.children.filter((item) => item.name === name);
}

/** 必须有且仅有一个指定名称的子元素；测试断言辅助。 */
export function must(parent: XmlElement, name: string): XmlElement {
  const found = childrenNamed(parent, name);
  if (found.length !== 1) throw new Error(`<${parent.name}> 下期望恰好一个 <${name}>，实际 ${found.length} 个（子元素：${childNames(parent).join(", ")}）`);
  return found[0]!;
}

export function opt(parent: XmlElement, name: string): XmlElement | undefined {
  return child(parent, name);
}

export function childNames(parent: XmlElement): string[] {
  return parent.children.map((item) => item.name);
}

export function descendants(root: XmlElement, name: string): XmlElement[] {
  const out: XmlElement[] = [];
  const walk = (node: XmlElement): void => {
    for (const item of node.children) {
      if (item.name === name) out.push(item);
      walk(item);
    }
  };
  walk(root);
  return out;
}

/** 沿 c:/a: 前缀路径取唯一元素。 */
export function path(root: XmlElement, ...names: string[]): XmlElement {
  let current = root;
  for (const name of names) current = must(current, name);
  return current;
}

export function val(node: XmlElement): string | undefined {
  return node.attrs.val;
}
