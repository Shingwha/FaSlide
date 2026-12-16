/** 仅供 scene-web 单元测试使用的极简 DOM 桩（无第三方依赖）。 */
export class StubElement {
  readonly tagName: string;
  readonly namespace: string;
  readonly attrs = new Map<string, string>();
  readonly children: StubElement[] = [];
  parent: StubElement | null = null;
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  innerHTML = "";
  title = "";
  textContent = "";
  src = "";
  alt = "";
  className = "";

  constructor(tag: string, namespace: string) {
    this.tagName = tag.toLowerCase();
    this.namespace = namespace;
  }

  get classList() {
    const tokens = () => this.className.split(/\s+/).filter(Boolean);
    return {
      add: (...names: string[]) => {
        const next = new Set(tokens());
        for (const name of names) next.add(name);
        this.className = [...next].join(" ");
      },
      contains: (name: string) => tokens().includes(name),
    };
  }

  setAttribute(name: string, value: string | number): void {
    const text = String(value);
    this.attrs.set(name, text);
    if (name === "class") this.className = text;
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-([a-z])/g, (_m, letter: string) => letter.toUpperCase());
      this.dataset[key] = text;
    }
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  appendChild(child: StubElement): StubElement {
    if (child.parent) child.remove();
    child.parent = this;
    this.children.push(child);
    return child;
  }

  replaceChildren(...nodes: StubElement[]): void {
    for (const child of this.children) child.parent = null;
    this.children.length = 0;
    for (const node of nodes) this.appendChild(node);
  }

  replaceWith(node: StubElement): void {
    if (!this.parent) return;
    const index = this.parent.children.indexOf(this);
    if (index < 0) return;
    node.parent = this.parent;
    this.parent.children[index] = node;
    this.parent = null;
  }

  remove(): void {
    if (!this.parent) return;
    const index = this.parent.children.indexOf(this);
    if (index >= 0) this.parent.children.splice(index, 1);
    this.parent = null;
  }

  queryAll(predicate: (el: StubElement) => boolean): StubElement[] {
    const out: StubElement[] = [];
    const visit = (el: StubElement) => {
      if (predicate(el)) out.push(el);
      for (const child of el.children) visit(child);
    };
    visit(this);
    return out;
  }
}

export class StubDocument {
  createElement(tag: string): StubElement {
    return new StubElement(tag, "http://www.w3.org/1999/xhtml");
  }
  createElementNS(namespace: string, tag: string): StubElement {
    return new StubElement(tag, namespace);
  }
}

export function installDom(): () => void {
  const previous = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = new StubDocument();
  return () => {
    if (previous === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = previous;
  };
}
