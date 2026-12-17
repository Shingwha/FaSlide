/** Minimal zero-dependency Chrome DevTools helpers for the real-browser smoke (Node 22+). */
import { createServer } from "node:net";

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function pickPort(): Promise<number> {
  return new Promise((done, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => done(port));
    });
  });
}

export class Cdp {
  private nextId = 1;
  private pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();
  private ws: WebSocket;
  exceptions: string[] = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.method === "Runtime.exceptionThrown") {
        const details = message.params?.exceptionDetails;
        this.exceptions.push(details?.exception?.description ?? details?.text ?? "unknown exception");
      }
      if (typeof message.id !== "number") return;
      const waiter = this.pending.get(message.id);
      if (!waiter) return;
      this.pending.delete(message.id);
      if (message.error) waiter.reject(new Error(message.error.message ?? JSON.stringify(message.error)));
      else waiter.resolve(message.result);
    });
  }

  async open(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((done, reject) => {
      this.ws.addEventListener("open", () => done(), { once: true });
      this.ws.addEventListener("error", () => reject(new Error("CDP WebSocket connection failed")), { once: true });
    });
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<any> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate<T = unknown>(expression: string): Promise<T> {
    const response = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    return response.result?.value as T;
  }

  close(): void {
    this.ws.close();
  }
}

export async function waitFor<T>(
  label: string,
  read: () => Promise<T>,
  ready: (value: T) => boolean,
  timeout = 20000,
): Promise<T> {
  const started = Date.now();
  let last: T | undefined;
  while (Date.now() - started < timeout) {
    try {
      last = await read();
      if (ready(last)) return last;
    } catch {
      /* navigation or an in-progress file write */
    }
    await sleep(120);
  }
  throw new Error(`Timed out waiting for ${label} (last value ${JSON.stringify(last)})`);
}
