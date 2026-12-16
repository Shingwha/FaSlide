interface KatexOptions {
  output?: "html" | "mathml" | "htmlAndMathml";
  throwOnError?: boolean;
  strict?: boolean | string | ((errorCode: string, errorMsg: string, token?: unknown) => string | undefined);
}

declare const katex: {
  readonly version: string;
  renderToString(tex: string, options?: KatexOptions): string;
};

export default katex;
