export class PptxUnsupportedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PptxUnsupportedError";
  }
}
